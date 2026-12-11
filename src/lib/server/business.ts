import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { businessAccounts, businessPasses, creditEvents, customWraps, type CustomRequest, linkAnswers, linkCounts, links, payments, users } from "@/db/schema";
import { BUSINESS_PASS } from "@/lib/pricing";
import { EVENT_WRAPS } from "@/lib/wrap/catalogue";
import { DEVFEST_DEFINITION } from "@/lib/wrap/devfest";
import type { BuilderDraft } from "@/lib/wrap/builder";
import type { QuizDefinition } from "@/lib/wrap/quiz";
import { db } from "./db";
import { devFallback } from "./dev";

/*
 * WrapCraft Pro, on the server: the business behind an account, its pass, its
 * links and what is counted about them. Counting never keeps who made a wrap
 * or what they typed: a link's visits, wraps, exports and shares per month,
 * and how many people picked each option of its quiz.
 */

export type Business = typeof businessAccounts.$inferSelect;
export type LinkRow = typeof links.$inferSelect;
export type CustomWrapRow = typeof customWraps.$inferSelect;

export const SLUG = /^[\w-]{8,24}$/;

export function passActive(business: Pick<Business, "planUntil"> | null | undefined, now = Date.now()) {
  return !!business?.planUntil && business.planUntil.getTime() > now;
}

export async function businessFor(userId: string) {
  const [row] = await db().select().from(businessAccounts).where(eq(businessAccounts.userId, userId)).limit(1);
  return row ?? null;
}

/** A business for this account, made empty the first time. */
export async function ensureBusiness(userId: string) {
  await db().insert(businessAccounts).values({ userId }).onConflictDoNothing();
  return (await businessFor(userId))!;
}

/*
 * The pass is a ledger (business_passes): one stretch per payment or gift,
 * stopped early when Chariow revokes the buyer's access or the team stops it.
 * plan_until is only ever worked out from it, by syncPlan, in one statement.
 */

/** When a stretch really ends: its end, or earlier if it was stopped. */
const effectiveEnd = sql`least(${businessPasses.endsAt}, coalesce(${businessPasses.endedAt}, ${businessPasses.endsAt}))`;

/** Sets plan_until from the ledger: the latest real end of the business's stretches. Returns it. */
export async function syncPlan(userId: string, { resetReminder = false } = {}) {
  const [row] = await db()
    .update(businessAccounts)
    .set({
      planUntil: sql`(select max(least(ends_at, coalesce(ended_at, ends_at))) from business_passes where user_id = ${userId}::uuid)`,
      ...(resetReminder ? { remindedAt: null } : {}),
    })
    .where(eq(businessAccounts.userId, userId))
    .returning({ planUntil: businessAccounts.planUntil });
  return row?.planUntil ?? null;
}

/**
 * Adds `days` of pass, from now or from the end of the stretches still to
 * come. Once per payment: a payment counted twice adds nothing. Returns the
 * pass's new end.
 */
export async function extendPass(userId: string, days: number, paymentId: string | null = null, source: "payment" | "team" = "payment") {
  await ensureBusiness(userId);
  await db().execute(sql`
    insert into business_passes (user_id, payment_id, source, starts_at, ends_at)
    select ${userId}::uuid, ${paymentId}::uuid, ${source}::text, start.at, start.at + make_interval(days => ${days}::int)
    from (select greatest(now(), coalesce(max(least(ends_at, coalesce(ended_at, ends_at))), now())) as at from business_passes where user_id = ${userId}::uuid) as start
    on conflict (payment_id) do nothing`);
  // There is at least the stretch just added (or the one this payment added before).
  return (await syncPlan(userId, { resetReminder: true }))!;
}

/** Stops every stretch of the pass now (the team's "Arrêter le pass"). Links and « À l'affiche » close at once. */
export async function stopPass(userId: string) {
  await db()
    .update(businessPasses)
    .set({ endedAt: new Date(), endReason: "team" })
    .where(and(eq(businessPasses.userId, userId), sql`${effectiveEnd} > now()`));
  return syncPlan(userId);
}

/**
 * The stretch bought by this payment stops now (Chariow took the access back,
 * after a refund). Stretches bought after it move back by the days it loses,
 * so other payments keep every day they paid for.
 */
export async function revokePassPayment(paymentId: string) {
  const [stretch] = await db()
    .select({ id: businessPasses.id, userId: businessPasses.userId, startsAt: businessPasses.startsAt, end: sql<Date>`${effectiveEnd}`.mapWith(businessPasses.endsAt) })
    .from(businessPasses)
    .where(and(eq(businessPasses.paymentId, paymentId), sql`${effectiveEnd} > now()`))
    .limit(1);
  if (!stretch) return false;
  const cut = new Date(Math.max(Date.now(), stretch.startsAt.getTime()));
  const lost = stretch.end.getTime() - cut.getTime();
  await db().update(businessPasses).set({ endedAt: cut, endReason: "revoked" }).where(eq(businessPasses.id, stretch.id));
  if (lost > 0) {
    await db()
      .update(businessPasses)
      .set({ startsAt: sql`${businessPasses.startsAt} - make_interval(secs => ${lost / 1000}::double precision)`, endsAt: sql`${businessPasses.endsAt} - make_interval(secs => ${lost / 1000}::double precision)` })
      .where(and(eq(businessPasses.userId, stretch.userId), sql`${businessPasses.startsAt} >= ${stretch.end.toISOString()}::timestamptz`, sql`${effectiveEnd} > now()`));
  }
  await syncPlan(stretch.userId);
  return true;
}

/** A business's stretches of pass, the latest first. */
export async function passHistory(userId: string) {
  return db().select().from(businessPasses).where(eq(businessPasses.userId, userId)).orderBy(desc(businessPasses.startsAt));
}

/** The stretches still running or to come that a Chariow sale paid for: what checkPassSales re-reads. */
export async function paidStretchesToCheck() {
  return db()
    .select({ paymentId: businessPasses.paymentId, saleId: payments.chariowSaleId })
    .from(businessPasses)
    .innerJoin(payments, eq(payments.id, businessPasses.paymentId))
    .where(sql`${effectiveEnd} > now()`);
}

export async function saveProfile(userId: string, name: string, logoUrl: string | null) {
  await ensureBusiness(userId);
  await db().update(businessAccounts).set({ name, logoUrl }).where(eq(businessAccounts.userId, userId));
}

/**
 * Wraps offered by this business in the current month of its pass: each paid
 * month (each stretch of the ledger) comes with BUSINESS_PASS.wraps, counted
 * from its first day. No month running: none.
 */
export async function wrapsUsed(ownerId: string) {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(creditEvents)
    .where(
      and(
        eq(creditEvents.userId, ownerId),
        eq(creditEvents.reason, "link"),
        sql`${creditEvents.createdAt} >= (select max(starts_at) from business_passes where user_id = ${ownerId}::uuid and starts_at <= now() and least(ends_at, coalesce(ended_at, ends_at)) > now())`,
      ),
    );
  return row?.n ?? 0;
}

/* ------------------------------------------------------------------ */
/* Links                                                                */
/* ------------------------------------------------------------------ */

/**
 * The event wraps a link can open, besides the business's own custom wraps.
 * Individual wraps (couple, GitHub…) are not event wraps: they are bought
 * with credits, never offered through a link.
 */
export const LINK_KINDS: { kind: string; title: string }[] = EVENT_WRAPS.map((entry) => ({ kind: entry.type as string, title: entry.title }));

/**
 * The event wraps this account may open a new link to. « Mon DevFest » was
 * made for one organiser: it is offered only to the e-mails in DEVFEST_OWNERS
 * (separated by commas). Links made before keep working for everyone.
 */
export function linkKindsFor(email: string) {
  const owners = (process.env.DEVFEST_OWNERS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return LINK_KINDS.filter((k) => k.kind !== "devfest" || owners.includes(email.toLowerCase()));
}

export function newSlug() {
  return randomBytes(8).toString("base64url");
}

export async function createLink(ownerId: string, title: string, kind: string, listed = false) {
  const [row] = await db().insert(links).values({ ownerId, title, kind, listed, slug: newSlug() }).returning();
  return row;
}

/** Puts a link in « À l'affiche », or takes it out. Only its business (ownerId) or the team (ownerId null). */
export async function setLinkListed(ownerId: string | null, linkId: string, listed: boolean) {
  await db()
    .update(links)
    .set({ listed })
    .where(ownerId ? and(eq(links.id, linkId), eq(links.ownerId, ownerId)) : eq(links.id, linkId));
}

export async function ownerLinks(ownerId: string) {
  return db().select().from(links).where(eq(links.ownerId, ownerId)).orderBy(desc(links.createdAt));
}

/**
 * Deletes a business's link, with its counts. The wraps made through it stay
 * with the people who made them, and still count in the month's wraps.
 */
export async function deleteLink(ownerId: string, linkId: string) {
  await db()
    .delete(links)
    .where(and(eq(links.id, linkId), eq(links.ownerId, ownerId)));
}

/** Deletes one of the business's wraps (or cancels its request), and the links that open it. */
export async function deleteCustomWrap(ownerId: string, id: string) {
  await db()
    .delete(links)
    .where(and(eq(links.ownerId, ownerId), eq(links.kind, `custom:${id}`)));
  await db()
    .delete(customWraps)
    .where(and(eq(customWraps.id, id), eq(customWraps.ownerId, ownerId)));
}

export async function setLinkActive(ownerId: string, linkId: string, active: boolean) {
  await db()
    .update(links)
    .set({ active })
    .where(and(eq(links.id, linkId), eq(links.ownerId, ownerId)));
}

export async function linkBySlug(slug: string) {
  if (!SLUG.test(slug)) return null;
  const [row] = await db().select({ link: links, business: businessAccounts }).from(links).innerJoin(businessAccounts, eq(businessAccounts.userId, links.ownerId)).where(eq(links.slug, slug)).limit(1);
  return row ?? null;
}

/** open: wraps can be made · off: turned off by its business · expired: the pass has ended · full: this month's wraps are all used. */
export type LinkState = "open" | "off" | "expired" | "full";

export async function linkState(link: LinkRow, business: Business): Promise<LinkState> {
  if (!link.active) return "off";
  if (!passActive(business)) return "expired";
  if ((await wrapsUsed(business.userId)) >= BUSINESS_PASS.wraps) return "full";
  return "open";
}

/** What a link opens: an event wrap, or a custom one (published, and the link owner's). Anything else: nothing. */
export async function linkTarget(link: LinkRow): Promise<{ kind: "quiz"; definition: QuizDefinition } | null> {
  if (link.kind === "devfest") return { kind: "quiz", definition: (await devfestVersionOf(link.ownerId))?.definition ?? DEVFEST_DEFINITION };
  if (link.kind.startsWith("custom:")) {
    const custom = await customWrapOf(link.ownerId, link.kind.slice(7));
    return custom?.status === "published" && custom.definition ? { kind: "quiz", definition: custom.definition } : null;
  }
  return null;
}

export type LiveEvent = { slug: string; title: string; wrap: string; business: string; logoUrl: string | null };

/**
 * « À l'affiche »: the listed links anyone can make a wrap from right now.
 * Worked out on every request from the same rules as the link itself: link
 * on, pass running at this moment, wraps left this month, wrap still there.
 * A pass that ends or is stopped takes its links off at once.
 */
export async function liveEvents(): Promise<LiveEvent[]> {
  const rows = await db()
    .select({ link: links, business: businessAccounts })
    .from(links)
    .innerJoin(businessAccounts, eq(businessAccounts.userId, links.ownerId))
    .where(and(eq(links.listed, true), eq(links.active, true), gt(businessAccounts.planUntil, sql`now()`)))
    .orderBy(desc(links.createdAt))
    .limit(60);
  if (!rows.length) return [];
  const owners = [...new Set(rows.map((r) => r.business.userId))];
  const used = await Promise.all(owners.map(async (owner) => [owner, await wrapsUsed(owner)] as const));
  const full = new Set(used.filter(([, n]) => n >= BUSINESS_PASS.wraps).map(([owner]) => owner));
  const events = await Promise.all(
    rows
      .filter((r) => passActive(r.business) && !full.has(r.business.userId) && r.business.name.trim())
      .map(async ({ link, business }) => {
        const target = await linkTarget(link);
        if (!target) return null;
        return { slug: link.slug, title: link.title, wrap: target.definition.title, business: business.name.trim(), logoUrl: business.logoUrl };
      }),
  );
  return events.filter((e): e is LiveEvent => !!e);
}

export type Sponsor = { kind: "ok"; counted: boolean } | { kind: "closed"; state: LinkState | "missing" } | { kind: "taken" };

/**
 * A wrap made from a link: its business's pass pays for it. It opens in full
 * and in every format for whoever has this wrap (its id and the digest of its
 * data), with no account. Counted once per wrap.
 */
export async function sponsorWrap(slug: string, wrapId: string, fingerprint: string): Promise<Sponsor> {
  const found = await linkBySlug(slug);
  if (!found) return { kind: "closed", state: "missing" };
  const [known] = await db()
    .select({ reason: creditEvents.reason, fingerprint: creditEvents.fingerprint })
    .from(creditEvents)
    .where(and(eq(creditEvents.wrapId, wrapId), inArray(creditEvents.reason, ["wrap", "link"])))
    .limit(1);
  // Asked again for the same wrap: nothing more to pay or count.
  if (known) return known.reason === "link" && known.fingerprint === fingerprint ? { kind: "ok", counted: false } : { kind: "taken" };
  const state = await linkState(found.link, found.business);
  if (state !== "open") return { kind: "closed", state };
  // Only an event wrap (or the business's published custom wrap) is offered: never an individual one.
  if (!(await linkTarget(found.link))) return { kind: "closed", state: "missing" };
  const [event] = await db()
    .insert(creditEvents)
    .values({ userId: found.business.userId, delta: 0, reason: "link", wrapId, fingerprint, linkId: found.link.id })
    .onConflictDoNothing()
    .returning({ id: creditEvents.id });
  if (!event) return { kind: "ok", counted: false };
  await bump(found.link.id, "created");
  return { kind: "ok", counted: true };
}

/* ------------------------------------------------------------------ */
/* Counts                                                               */
/* ------------------------------------------------------------------ */

export type Counter = "visits" | "created" | "exports" | "shares";

/** "2026-12" */
export function period(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

export async function bump(linkId: string, counter: Counter) {
  const column = linkCounts[counter];
  await db()
    .insert(linkCounts)
    .values({ linkId, period: period(), [counter]: 1 })
    .onConflictDoUpdate({ target: [linkCounts.linkId, linkCounts.period], set: { [counter]: sql`${column} + 1` } });
}

/** Adds one person's picks to a link's totals. Only known question keys and option ids. */
export async function countAnswers(linkId: string, picks: { key: string; option: string }[]) {
  for (const { key, option } of picks.slice(0, 20)) {
    await db()
      .insert(linkAnswers)
      .values({ linkId, questionKey: key, optionId: option, count: 1 })
      .onConflictDoUpdate({ target: [linkAnswers.linkId, linkAnswers.questionKey, linkAnswers.optionId], set: { count: sql`${linkAnswers.count} + 1` } });
  }
}

/** Which question keys and option ids a quiz has: what may be counted. */
export function knownPicks(definition: QuizDefinition, picks: unknown): { key: string; option: string }[] {
  if (!Array.isArray(picks)) return [];
  const options = new Map<string, Set<string>>();
  if (definition.roles.options.length > 1) options.set("role", new Set(definition.roles.options.map((r) => r.id)));
  for (const q of definition.questions) options.set(q.key, new Set([...q.choices.map((c) => c.id), ...(q.open ? ["own"] : [])]));
  const seen = new Set<string>();
  return picks.flatMap((pick) => {
    const key = typeof pick?.key === "string" ? pick.key : "";
    const option = typeof pick?.option === "string" ? pick.option : "";
    if (!options.get(key)?.has(option) || seen.has(key)) return [];
    seen.add(key);
    return [{ key, option }];
  });
}

export type LinkTotals = { visits: number; created: number; exports: number; shares: number };

/** A business's counts per link: in all, and this month. */
export async function linkTotals(ownerId: string) {
  const rows = await db()
    .select({ linkId: linkCounts.linkId, period: linkCounts.period, visits: linkCounts.visits, created: linkCounts.created, exports: linkCounts.exports, shares: linkCounts.shares })
    .from(linkCounts)
    .innerJoin(links, eq(links.id, linkCounts.linkId))
    .where(eq(links.ownerId, ownerId));
  const now = period();
  const all = new Map<string, LinkTotals>();
  const month = new Map<string, LinkTotals>();
  const add = (map: Map<string, LinkTotals>, row: (typeof rows)[number]) => {
    const t = map.get(row.linkId) ?? { visits: 0, created: 0, exports: 0, shares: 0 };
    map.set(row.linkId, { visits: t.visits + row.visits, created: t.created + row.created, exports: t.exports + row.exports, shares: t.shares + row.shares });
  };
  for (const row of rows) {
    add(all, row);
    if (row.period === now) add(month, row);
  }
  return { all, month };
}

export async function answersOf(linkId: string) {
  return db().select({ key: linkAnswers.questionKey, option: linkAnswers.optionId, count: linkAnswers.count }).from(linkAnswers).where(eq(linkAnswers.linkId, linkId)).orderBy(desc(linkAnswers.count));
}

/* ------------------------------------------------------------------ */
/* Custom wraps                                                         */
/* ------------------------------------------------------------------ */

export async function requestCustomWrap(ownerId: string, request: CustomRequest) {
  await ensureBusiness(ownerId);
  const [row] = await db().insert(customWraps).values({ ownerId, request }).returning();
  return row;
}

export async function customWrapsOf(ownerId: string) {
  return db().select().from(customWraps).where(eq(customWraps.ownerId, ownerId)).orderBy(desc(customWraps.createdAt));
}

/** Adds a wrap the business composed in the builder (published at once), or saves it again. Returns its id. */
export async function saveBuilderWrap(ownerId: string, id: string | null, draft: BuilderDraft, definition: (id: string) => QuizDefinition) {
  const request: CustomRequest = {
    event: draft.event,
    questions: draft.questions.map((q) => ({ title: q.title, answers: q.choices.map((c) => c.label), open: !!q.open })),
    colors: [...draft.colors],
    logoUrl: draft.logo,
    notes: "",
  };
  if (id) {
    await db()
      .update(customWraps)
      .set({ draft, request, definition: definition(id) })
      .where(and(eq(customWraps.id, id), eq(customWraps.ownerId, ownerId), eq(customWraps.origin, "builder")));
    return id;
  }
  await ensureBusiness(ownerId);
  const newId = crypto.randomUUID();
  await db().insert(customWraps).values({ id: newId, ownerId, origin: "builder", status: "published", publishedAt: new Date(), draft, request, definition: definition(newId) });
  return newId;
}

/** The business's own version of « Mon DevFest », when it made one: its DevFest links open it. */
export async function devfestVersionOf(ownerId: string) {
  const [row] = await db()
    .select()
    .from(customWraps)
    .where(and(eq(customWraps.ownerId, ownerId), eq(customWraps.origin, "builder"), sql`${customWraps.draft}->>'base' = 'devfest'`))
    .orderBy(asc(customWraps.createdAt))
    .limit(1);
  return row ?? null;
}

/** The kind of link that opens this wrap: "devfest" for the business's DevFest, "custom:{id}" otherwise. */
export function kindOf(wrap: Pick<CustomWrapRow, "id" | "draft">) {
  return wrap.draft?.base === "devfest" ? "devfest" : `custom:${wrap.id}`;
}

/**
 * Whether people already answered this wrap's quiz through one of the
 * business's links (of this kind): its questions then stay as they are, so
 * its counts keep meaning what they say.
 */
export async function wrapAnswered(ownerId: string, kind: string) {
  const [answered] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(linkAnswers)
    .innerJoin(links, eq(links.id, linkAnswers.linkId))
    .where(and(eq(links.ownerId, ownerId), eq(links.kind, kind), gt(linkAnswers.count, 0)));
  const [made] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(linkCounts)
    .innerJoin(links, eq(links.id, linkCounts.linkId))
    .where(and(eq(links.ownerId, ownerId), eq(links.kind, kind), gt(linkCounts.created, 0)));
  return (answered?.n ?? 0) + (made?.n ?? 0) > 0;
}

export async function customWrapOf(ownerId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db()
    .select()
    .from(customWraps)
    .where(and(eq(customWraps.id, id), eq(customWraps.ownerId, ownerId)))
    .limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ */
/* Admin                                                                */
/* ------------------------------------------------------------------ */

/** Accounts allowed on the admin pages: ADMIN_EMAILS, separated by commas. */
export function isAdmin(user: { email: string } | null | undefined) {
  if (!user) return false;
  if (devFallback.admin()) return true;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(user.email.toLowerCase());
}

/** Every request, the ones waiting first, with the business and its e-mail. */
export async function allCustomWraps() {
  return db()
    .select({ wrap: customWraps, name: businessAccounts.name, email: users.email })
    .from(customWraps)
    .innerJoin(businessAccounts, eq(businessAccounts.userId, customWraps.ownerId))
    .innerJoin(users, eq(users.id, customWraps.ownerId))
    .where(eq(customWraps.origin, "request"))
    .orderBy(sql`${customWraps.status} = 'requested' desc`, asc(customWraps.createdAt));
}

export async function customWrapById(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db()
    .select({ wrap: customWraps, name: businessAccounts.name, email: users.email })
    .from(customWraps)
    .innerJoin(businessAccounts, eq(businessAccounts.userId, customWraps.ownerId))
    .innerJoin(users, eq(users.id, customWraps.ownerId))
    .where(eq(customWraps.id, id))
    .limit(1);
  return row ?? null;
}

export async function saveDefinition(id: string, definition: QuizDefinition) {
  await db().update(customWraps).set({ definition }).where(eq(customWraps.id, id));
}

export async function publishCustomWrap(id: string, definition: QuizDefinition) {
  await db().update(customWraps).set({ definition, status: "published", publishedAt: new Date(), reply: null }).where(eq(customWraps.id, id));
}

export async function rejectCustomWrap(id: string, reply: string) {
  await db().update(customWraps).set({ status: "rejected", reply }).where(eq(customWraps.id, id));
}

/** Every business, with its e-mail: the team's list of organisers. */
export async function allBusinesses() {
  return db()
    .select({ business: businessAccounts, email: users.email })
    .from(businessAccounts)
    .innerJoin(users, eq(users.id, businessAccounts.userId))
    .orderBy(sql`${businessAccounts.planUntil} desc nulls last`, desc(businessAccounts.createdAt));
}

/** Passes ending within `days` days whose reminder has not gone yet. */
export async function passesEndingSoon(days: number) {
  return db()
    .select({ userId: businessAccounts.userId, planUntil: businessAccounts.planUntil, email: users.email })
    .from(businessAccounts)
    .innerJoin(users, eq(users.id, businessAccounts.userId))
    .where(and(gt(businessAccounts.planUntil, new Date()), sql`${businessAccounts.planUntil} < now() + make_interval(days => ${days}::int)`, sql`${businessAccounts.remindedAt} is null`));
}

export async function markReminded(userId: string) {
  await db().update(businessAccounts).set({ remindedAt: new Date() }).where(eq(businessAccounts.userId, userId));
}
