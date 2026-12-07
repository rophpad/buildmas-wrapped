import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { businessAccounts, creditEvents, customWraps, type CustomRequest, linkAnswers, linkCounts, links, users } from "@/db/schema";
import { BUSINESS_PASS } from "@/lib/pricing";
import { CATALOGUE } from "@/lib/wrap/catalogue";
import { DEVFEST_DEFINITION } from "@/lib/wrap/devfest";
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

/** Wraps a link's pass pays for are counted over this window (the pass's length). */
const WINDOW_MS = BUSINESS_PASS.days * 24 * 60 * 60 * 1000;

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

/** Adds `days` to the pass, from today or from the end of the one still running. Returns its new end. */
export async function extendPass(userId: string, days: number) {
  const [row] = await db()
    .insert(businessAccounts)
    .values({ userId, planUntil: sql`now() + make_interval(days => ${days}::int)` })
    .onConflictDoUpdate({
      target: businessAccounts.userId,
      set: { planUntil: sql`greatest(coalesce(${businessAccounts.planUntil}, now()), now()) + make_interval(days => ${days}::int)`, remindedAt: null },
    })
    .returning({ planUntil: businessAccounts.planUntil });
  return row.planUntil!;
}

export async function saveProfile(userId: string, name: string, logoUrl: string | null) {
  await ensureBusiness(userId);
  await db().update(businessAccounts).set({ name, logoUrl }).where(eq(businessAccounts.userId, userId));
}

/** Wraps paid by this business's pass over the last 30 days. */
export async function wrapsUsed(ownerId: string) {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(creditEvents)
    .where(and(eq(creditEvents.userId, ownerId), eq(creditEvents.reason, "link"), gt(creditEvents.createdAt, new Date(Date.now() - WINDOW_MS))));
  return row?.n ?? 0;
}

/* ------------------------------------------------------------------ */
/* Links                                                                */
/* ------------------------------------------------------------------ */

/** The wraps of the catalogue a link can open, and where each is made. */
export const LINK_KINDS = [...CATALOGUE]
  // Event quizzes first: they are what an organiser comes for.
  .sort((a, b) => Number(b.type === "devfest") - Number(a.type === "devfest"))
  .map((entry) => ({ kind: entry.type as string, title: entry.title, href: entry.href }));

export function newSlug() {
  return randomBytes(8).toString("base64url");
}

export async function createLink(ownerId: string, title: string, kind: string) {
  const [row] = await db().insert(links).values({ ownerId, title, kind, slug: newSlug() }).returning();
  return row;
}

export async function ownerLinks(ownerId: string) {
  return db().select().from(links).where(eq(links.ownerId, ownerId)).orderBy(desc(links.createdAt));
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

/** What a link opens: a wrap of the catalogue, or a custom quiz (published, and the link owner's). */
export async function linkTarget(link: LinkRow): Promise<{ kind: "catalogue"; href: string; title: string } | { kind: "quiz"; definition: QuizDefinition } | null> {
  if (link.kind === "devfest") return { kind: "quiz", definition: DEVFEST_DEFINITION };
  if (link.kind.startsWith("custom:")) {
    const custom = await customWrapOf(link.ownerId, link.kind.slice(7));
    return custom?.status === "published" && custom.definition ? { kind: "quiz", definition: custom.definition } : null;
  }
  const entry = LINK_KINDS.find((k) => k.kind === link.kind);
  return entry ? { kind: "catalogue", href: entry.href, title: entry.title } : null;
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
