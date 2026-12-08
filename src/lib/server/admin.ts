import { and, desc, eq, gte, ilike, inArray, isNotNull, lt, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { businessAccounts, creditEvents, customWraps, links, payments, users, wraps } from "@/db/schema";
import { isAdmin } from "./business";
import { db } from "./db";
import { accountUser } from "./payments";
import { UUID } from "./validation";

/*
 * The team's admin pages: counts about the product, every account with its
 * credits, the credit ledger, payments and the wraps stored on the server.
 * A wrap's slides normally stay on the device: only the ones with a share
 * link have a row here.
 */

/** The signed-in admin, or null. */
export async function adminUser() {
  await io(); // The session is read per request.
  const user = await accountUser();
  return isAdmin(user) ? user! : null;
}

/** The signed-in admin, or a 404 for anyone else (the pages don't say they exist). */
export async function requireAdmin() {
  const user = await adminUser();
  if (!user) notFound();
  return user;
}

export const PAGE_SIZE = 50;

/** A page number from the URL: 1 or more. */
export function pageOf(value: string | string[] | undefined) {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** A search typed in the URL, made safe for ILIKE. */
function like(q: string) {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

const int = (expr: SQL) => sql<number>`coalesce((${expr}), 0)::int`;

/* ------------------------------------------------------------------ */
/* Overview                                                             */
/* ------------------------------------------------------------------ */

export type DayPoint = { day: string; value: number };

/** The last `days` days, oldest first, with 0 where nothing happened (Bénin time). */
function fillDays(rows: { day: string; value: number }[], days: number): DayPoint[] {
  const byDay = new Map(rows.map((r) => [r.day, Number(r.value)]));
  const out: DayPoint[] = [];
  const now = Date.now() + 60 * 60 * 1000; // UTC+1
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now - i * 86_400_000).toISOString().slice(0, 10);
    out.push({ day, value: byDay.get(day) ?? 0 });
  }
  return out;
}

const dayOf = (column: SQL | AnyPgColumn) => sql<string>`to_char(${column} + interval '1 hour', 'YYYY-MM-DD')`;

const SPEND_REASONS = ["wrap", "images", "video"];

export async function overview(days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const [u] = await db()
    .select({
      total: sql<number>`count(*)::int`,
      week: sql<number>`(count(*) filter (where ${users.createdAt} > now() - interval '7 days'))::int`,
      month: sql<number>`(count(*) filter (where ${users.createdAt} > now() - interval '30 days'))::int`,
      credits: int(sql`sum(${users.credits})`),
      withCredits: sql<number>`(count(*) filter (where ${users.credits} > 0))::int`,
    })
    .from(users);
  const [p] = await db()
    .select({
      revenue: int(sql`sum(${payments.amount}) filter (where ${payments.status} = 'completed')`),
      revenueMonth: int(sql`sum(${payments.amount}) filter (where ${payments.status} = 'completed' and ${payments.createdAt} > now() - interval '30 days')`),
      paid: sql<number>`(count(*) filter (where ${payments.status} = 'completed'))::int`,
      buyers: sql<number>`(count(distinct ${payments.userId}) filter (where ${payments.status} = 'completed'))::int`,
      waiting: sql<number>`(count(*) filter (where ${payments.status} in ('pending', 'initiated', 'awaiting_payment') and ${payments.createdAt} > now() - interval '3 days'))::int`,
      passRevenue: int(sql`sum(${payments.amount}) filter (where ${payments.status} = 'completed' and ${payments.product} = 'business')`),
    })
    .from(payments);
  const [c] = await db()
    .select({
      sold: int(sql`sum(${creditEvents.delta}) filter (where ${creditEvents.reason} = 'pack')`),
      given: int(sql`sum(${creditEvents.delta}) filter (where ${creditEvents.reason} = 'manual' and ${creditEvents.delta} > 0)`),
      spent: int(sql`-sum(${creditEvents.delta}) filter (where ${creditEvents.delta} < 0 and ${creditEvents.reason} in ('wrap', 'images', 'video'))`),
      spentMonth: int(sql`-sum(${creditEvents.delta}) filter (where ${creditEvents.delta} < 0 and ${creditEvents.reason} in ('wrap', 'images', 'video') and ${creditEvents.createdAt} > now() - interval '30 days')`),
      opened: sql<number>`(count(*) filter (where ${creditEvents.reason} = 'wrap'))::int`,
      images: sql<number>`(count(*) filter (where ${creditEvents.reason} = 'images'))::int`,
      videos: sql<number>`(count(*) filter (where ${creditEvents.reason} = 'video'))::int`,
      linkWraps: sql<number>`(count(*) filter (where ${creditEvents.reason} = 'link'))::int`,
    })
    .from(creditEvents);
  const [pro] = await db()
    .select({
      businesses: sql<number>`count(*)::int`,
      active: sql<number>`(count(*) filter (where ${businessAccounts.planUntil} > now()))::int`,
    })
    .from(businessAccounts);
  const [requests] = await db().select({ n: sql<number>`count(*)::int` }).from(customWraps).where(eq(customWraps.status, "requested"));
  const [listed] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(links)
    .innerJoin(businessAccounts, eq(businessAccounts.userId, links.ownerId))
    .where(and(eq(links.listed, true), eq(links.active, true), sql`${businessAccounts.planUntil} > now()`));
  const [w] = await db()
    .select({ stored: sql<number>`count(*)::int`, shared: sql<number>`(count(*) filter (where ${wraps.shareEnabled}))::int` })
    .from(wraps);

  const signups = await db()
    .select({ day: dayOf(users.createdAt), value: sql<number>`count(*)::int` })
    .from(users)
    .where(gte(users.createdAt, since))
    .groupBy(sql`1`);
  const spending = await db()
    .select({ day: dayOf(creditEvents.createdAt), value: int(sql`-sum(${creditEvents.delta})`) })
    .from(creditEvents)
    .where(and(gte(creditEvents.createdAt, since), lt(creditEvents.delta, 0), inArray(creditEvents.reason, SPEND_REASONS)))
    .groupBy(sql`1`);
  const revenue = await db()
    .select({ day: dayOf(payments.createdAt), value: int(sql`sum(${payments.amount})`) })
    .from(payments)
    .where(and(gte(payments.createdAt, since), eq(payments.status, "completed")))
    .groupBy(sql`1`);

  return {
    users: u,
    payments: p,
    credits: c,
    pro: { ...pro, requests: requests.n, listed: listed.n },
    wraps: w,
    series: { signups: fillDays(signups, days), spending: fillDays(spending, days), revenue: fillDays(revenue, days) },
  };
}

/** The latest things that happened: sign-ups, payments and credits spent, mixed. */
export async function recentActivity(limit = 12) {
  return db()
    .select({ id: creditEvents.id, email: users.email, userId: users.id, delta: creditEvents.delta, reason: creditEvents.reason, createdAt: creditEvents.createdAt })
    .from(creditEvents)
    .innerJoin(users, eq(users.id, creditEvents.userId))
    .orderBy(desc(creditEvents.createdAt))
    .limit(limit);
}

/* ------------------------------------------------------------------ */
/* Users                                                                */
/* ------------------------------------------------------------------ */

export const USER_FILTERS = { all: "Tous", credits: "Avec crédits", buyers: "Clients", pro: "Pass Pro actif", empty: "Sans crédits" } as const;
export const USER_SORTS = { recent: "Plus récents", credits: "Crédits", spent: "Crédits dépensés", paid: "Montant payé" } as const;
export type UserFilter = keyof typeof USER_FILTERS;
export type UserSort = keyof typeof USER_SORTS;

export async function listUsers({ q = "", filter = "all", sort = "recent", page = 1 }: { q?: string; filter?: UserFilter; sort?: UserSort; page?: number }) {
  const paid = sql<number>`(select coalesce(sum(p.amount), 0)::int from payments p where p.user_id = ${users.id} and p.status = 'completed')`;
  const spent = sql<number>`(select coalesce(-sum(e.delta), 0)::int from credit_events e where e.user_id = ${users.id} and e.delta < 0)`;
  const stored = sql<number>`(select count(*)::int from wraps w where w.user_id = ${users.id})`;
  const where = and(
    q.trim() ? ilike(users.email, like(q.trim())) : undefined,
    filter === "credits" ? sql`${users.credits} > 0` : undefined,
    filter === "empty" ? eq(users.credits, 0) : undefined,
    filter === "buyers" ? sql`exists (select 1 from payments p where p.user_id = ${users.id} and p.status = 'completed')` : undefined,
    filter === "pro" ? sql`${businessAccounts.planUntil} > now()` : undefined,
  );
  const order = sort === "credits" ? desc(users.credits) : sort === "spent" ? desc(spent) : sort === "paid" ? desc(paid) : desc(users.createdAt);
  const rows = await db()
    .select({ id: users.id, email: users.email, credits: users.credits, createdAt: users.createdAt, subscribedUntil: users.subscribedUntil, planUntil: businessAccounts.planUntil, business: businessAccounts.name, paid, spent, stored })
    .from(users)
    .leftJoin(businessAccounts, eq(businessAccounts.userId, users.id))
    .where(where)
    .orderBy(order, desc(users.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  const [count] = await db().select({ n: sql<number>`count(*)::int` }).from(users).leftJoin(businessAccounts, eq(businessAccounts.userId, users.id)).where(where);
  return { rows, total: count.n };
}

export async function userDetail(id: string) {
  if (!UUID.test(id)) return null;
  const [user] = await db().select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) return null;
  const [business] = await db().select().from(businessAccounts).where(eq(businessAccounts.userId, id)).limit(1);
  const events = await db().select().from(creditEvents).where(eq(creditEvents.userId, id)).orderBy(desc(creditEvents.createdAt)).limit(100);
  const userPayments = await db().select().from(payments).where(eq(payments.userId, id)).orderBy(desc(payments.createdAt)).limit(100);
  const userWraps = await db()
    .select({ id: wraps.id, title: wraps.title, type: wraps.type, shareId: wraps.shareId, shareEnabled: wraps.shareEnabled, createdAt: wraps.createdAt, updatedAt: wraps.updatedAt })
    .from(wraps)
    .where(eq(wraps.userId, id))
    .orderBy(desc(wraps.updatedAt))
    .limit(100);
  const [totals] = await db()
    .select({
      bought: int(sql`sum(${creditEvents.delta}) filter (where ${creditEvents.reason} = 'pack')`),
      given: int(sql`sum(${creditEvents.delta}) filter (where ${creditEvents.reason} = 'manual')`),
      spent: int(sql`-sum(${creditEvents.delta}) filter (where ${creditEvents.delta} < 0 and ${creditEvents.reason} <> 'manual')`),
    })
    .from(creditEvents)
    .where(eq(creditEvents.userId, id));
  const [money] = await db()
    .select({ paid: int(sql`sum(${payments.amount}) filter (where ${payments.status} in ('completed', 'manual'))`) })
    .from(payments)
    .where(eq(payments.userId, id));
  return { user, business: business ?? null, events, payments: userPayments, wraps: userWraps, totals: { ...totals, paid: money.paid } };
}

export async function userById(id: string) {
  if (!UUID.test(id)) return null;
  const [user] = await db().select().from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

export async function userByEmail(email: string) {
  const [user] = await db().select().from(users).where(eq(users.email, email)).limit(1);
  return user ?? null;
}

export async function createUser(email: string) {
  const [created] = await db().insert(users).values({ email }).onConflictDoNothing().returning();
  return created ?? null;
}

/** False when another account already has this e-mail. */
export async function changeEmail(id: string, email: string) {
  const other = await userByEmail(email);
  if (other && other.id !== id) return false;
  await db().update(users).set({ email }).where(eq(users.id, id));
  return true;
}

/** Deletes an account and everything attached to it: wraps, payments, credits, Pro pass and links. */
export async function deleteUser(id: string) {
  await db().delete(users).where(eq(users.id, id));
}

/**
 * Credits added by the team (a sale paid outside Chariow — WhatsApp, cash — or
 * a gift). Kept as a "manual" payment of `amount` FCFA, so the money received
 * shows in the totals, and in the ledger.
 */
export async function giveCredits(userId: string, credits: number, amount: number) {
  const [payment] = await db().insert(payments).values({ userId, product: "manual", amount, credits, status: "manual" }).returning({ id: payments.id });
  const [row] = await db()
    .update(users)
    .set({ credits: sql`${users.credits} + ${credits}` })
    .where(eq(users.id, userId))
    .returning({ credits: users.credits });
  await db().insert(creditEvents).values({ userId, delta: credits, reason: "manual", paymentId: payment.id });
  return row?.credits ?? 0;
}

/** Takes credits back (a mistake, a refund). Null when the account has fewer than that. */
export async function removeCredits(userId: string, credits: number) {
  const [row] = await db()
    .update(users)
    .set({ credits: sql`${users.credits} - ${credits}` })
    .where(and(eq(users.id, userId), gte(users.credits, credits)))
    .returning({ credits: users.credits });
  if (!row) return null;
  await db().insert(creditEvents).values({ userId, delta: -credits, reason: "manual" });
  return row.credits;
}

/* ------------------------------------------------------------------ */
/* Credit ledger                                                        */
/* ------------------------------------------------------------------ */

export const REASONS: Record<string, string> = {
  pack: "Pack acheté",
  manual: "Équipe",
  wrap: "Wrap ouvert",
  images: "Export images",
  video: "Export vidéo",
  link: "Offert par un pass Pro",
};

export async function creditLedger({ q = "", reason = "", page = 1 }: { q?: string; reason?: string; page?: number }) {
  const where = and(q.trim() ? ilike(users.email, like(q.trim())) : undefined, reason && reason in REASONS ? eq(creditEvents.reason, reason) : undefined);
  const rows = await db()
    .select({ event: creditEvents, email: users.email })
    .from(creditEvents)
    .innerJoin(users, eq(users.id, creditEvents.userId))
    .where(where)
    .orderBy(desc(creditEvents.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  const [count] = await db().select({ n: sql<number>`count(*)::int` }).from(creditEvents).innerJoin(users, eq(users.id, creditEvents.userId)).where(where);
  const byReason = await db()
    .select({
      reason: creditEvents.reason,
      events: sql<number>`count(*)::int`,
      credits: int(sql`sum(${creditEvents.delta})`),
      month: int(sql`sum(${creditEvents.delta}) filter (where ${creditEvents.createdAt} > now() - interval '30 days')`),
    })
    .from(creditEvents)
    .groupBy(creditEvents.reason);
  return { rows, total: count.n, byReason };
}

/* ------------------------------------------------------------------ */
/* Payments                                                             */
/* ------------------------------------------------------------------ */

export const PAYMENT_STATUSES: Record<string, string> = {
  completed: "Payé",
  manual: "Ajout de l'équipe",
  pending: "En attente",
  initiated: "Commencé",
  awaiting_payment: "En attente",
  failed: "Échoué",
  abandoned: "Abandonné",
};

export const PRODUCTS: Record<string, string> = { pack5: "5 crédits", pack15: "15 crédits", business: "Pass Pro", manual: "Ajout manuel", subscription: "Abonnement (ancien)" };

export async function listPayments({ q = "", status = "", product = "", page = 1 }: { q?: string; status?: string; product?: string; page?: number }) {
  const where = and(
    q.trim() ? sql`(${ilike(users.email, like(q.trim()))} or ${payments.chariowSaleId} = ${q.trim()})` : undefined,
    status ? eq(payments.status, status) : undefined,
    product ? eq(payments.product, product) : undefined,
  );
  const rows = await db()
    .select({ payment: payments, email: users.email })
    .from(payments)
    .innerJoin(users, eq(users.id, payments.userId))
    .where(where)
    .orderBy(desc(payments.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  const [count] = await db()
    .select({ n: sql<number>`count(*)::int`, amount: int(sql`sum(${payments.amount}) filter (where ${payments.status} in ('completed', 'manual'))`) })
    .from(payments)
    .innerJoin(users, eq(users.id, payments.userId))
    .where(where);
  return { rows, total: count.n, amount: count.amount };
}

/* ------------------------------------------------------------------ */
/* Wraps stored on the server                                           */
/* ------------------------------------------------------------------ */

export async function listWraps({ q = "", shared = false, page = 1 }: { q?: string; shared?: boolean; page?: number }) {
  const where = and(q.trim() ? sql`(${ilike(wraps.title, like(q.trim()))} or ${ilike(users.email, like(q.trim()))})` : undefined, shared ? eq(wraps.shareEnabled, true) : undefined);
  const rows = await db()
    .select({ id: wraps.id, title: wraps.title, type: wraps.type, shareId: wraps.shareId, shareEnabled: wraps.shareEnabled, createdAt: wraps.createdAt, updatedAt: wraps.updatedAt, userId: wraps.userId, email: users.email })
    .from(wraps)
    .leftJoin(users, eq(users.id, wraps.userId))
    .where(where)
    .orderBy(desc(wraps.updatedAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  const [count] = await db().select({ n: sql<number>`count(*)::int` }).from(wraps).leftJoin(users, eq(users.id, wraps.userId)).where(where);
  const types = await db()
    .select({ type: wraps.type, n: sql<number>`count(*)::int` })
    .from(wraps)
    .groupBy(wraps.type)
    .orderBy(desc(sql`2`));
  return { rows, total: count.n, types };
}

export async function setWrapShared(id: string, enabled: boolean) {
  await db()
    .update(wraps)
    .set({ shareEnabled: enabled, updatedAt: new Date() })
    .where(enabled ? and(eq(wraps.id, id), isNotNull(wraps.shareId)) : eq(wraps.id, id));
}

/** Removes the server copy of a wrap: its share link stops working. The draft on its owner's device stays. */
export async function deleteWrap(id: string) {
  await db().delete(wraps).where(eq(wraps.id, id));
}

/* ------------------------------------------------------------------ */
/* Pro                                                                  */
/* ------------------------------------------------------------------ */

/** Turns any organiser's link on or off. */
export async function setLinkActiveAdmin(id: string, active: boolean) {
  await db().update(links).set({ active }).where(eq(links.id, id));
}

export async function renameBusiness(userId: string, name: string) {
  await db().update(businessAccounts).set({ name }).where(eq(businessAccounts.userId, userId));
}

/** Custom wrap requests waiting for the team: the badge in the sidebar. */
export async function pendingRequests() {
  const [row] = await db().select({ n: sql<number>`count(*)::int` }).from(customWraps).where(eq(customWraps.status, "requested"));
  return row?.n ?? 0;
}
