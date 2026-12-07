import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { creditEvents, users } from "@/db/schema";
import { CREDIT_COSTS, type ExportFormat } from "@/lib/pricing";
import { db } from "./db";

export type User = typeof users.$inferSelect;

/** A subscription sold before credits is still running: nothing costs credits. */
export function isSubscribed(user: Pick<User, "subscribedUntil"> | null | undefined) {
  return !!user?.subscribedUntil && user.subscribedUntil.getTime() > Date.now();
}

/** What the screens show about an account's credits. */
export function accountState(user: User | null) {
  return {
    signedIn: !!user,
    email: user?.email ?? null,
    credits: user?.credits ?? 0,
    subscribed: isSubscribed(user),
    subscribedUntil: user?.subscribedUntil?.toISOString() ?? null,
  };
}

/** Takes credits in one statement, so two requests cannot spend the same ones. Null: not enough. */
async function take(userId: string, amount: number) {
  const [row] = await db()
    .update(users)
    .set({ credits: sql`${users.credits} - ${amount}` })
    .where(and(eq(users.id, userId), gte(users.credits, amount)))
    .returning({ credits: users.credits });
  return row ? row.credits : null;
}

async function give(userId: string, amount: number) {
  const [row] = await db()
    .update(users)
    .set({ credits: sql`${users.credits} + ${amount}` })
    .where(eq(users.id, userId))
    .returning({ credits: users.credits });
  return row?.credits ?? 0;
}

/** Adds a pack's credits (or a gift from the admin) to an account. */
export async function addCredits(userId: string, amount: number, reason: "pack" | "manual", paymentId?: string) {
  const credits = await give(userId, amount);
  await db().insert(creditEvents).values({ userId, delta: amount, reason, paymentId: paymentId ?? null });
  return credits;
}

/**
 * What opened a wrap: a credit, by whichever account, or a business's pass
 * (reason "link": a wrap made from its link, open to whoever has it).
 */
async function openingOf(wrapId: string) {
  const [event] = await db()
    .select({ id: creditEvents.id, userId: creditEvents.userId, fingerprint: creditEvents.fingerprint, reason: creditEvents.reason })
    .from(creditEvents)
    .where(and(eq(creditEvents.wrapId, wrapId), inArray(creditEvents.reason, ["wrap", "link"])))
    .limit(1);
  return event ?? null;
}

/**
 * Whether the wrap the browser has (its `fingerprint`) is the one the credit
 * opened. A credit spent before fingerprints were kept takes the first one
 * shown. Without a fingerprint to compare, nothing matches once one is kept.
 */
async function sameWrap(event: { id: string; fingerprint: string | null }, fingerprint: string | undefined) {
  if (event.fingerprint) return event.fingerprint === fingerprint;
  if (fingerprint) await db().update(creditEvents).set({ fingerprint }).where(and(eq(creditEvents.id, event.id), isNull(creditEvents.fingerprint)));
  return true;
}

/**
 * Whether a wrap may carry this data: false when a credit opened that wrap id
 * for other data (someone pasted the id of an open wrap onto another one).
 */
export async function fitsWrap(wrapId: string, fingerprint: string | undefined) {
  const event = await openingOf(wrapId);
  return !event || (await sameWrap(event, fingerprint));
}

/** Whether this account has opened this wrap in full (every slide visible): this id, with this data. */
export async function hasOpened(user: User | null, wrapId: string, fingerprint?: string) {
  const event = await openingOf(wrapId);
  // Paid by a business's pass: open for whoever has this wrap, signed in or not.
  if (event?.reason === "link") return sameWrap(event, fingerprint);
  if (!user) return false;
  if (isSubscribed(user)) return true;
  return !!event && event.userId === user.id && (await sameWrap(event, fingerprint));
}

export type WrapOpen =
  /** `charged`: credits taken just now (0 when it was already open, or copied from an open wrap). */
  | { kind: "ok"; charged: number; credits: number }
  | { kind: "no_credits"; credits: number }
  /** This wrap id was already opened by another account, or for other data. */
  | { kind: "taken" };

/**
 * Opens a wrap in full for a credit: every slide, not only the first ones.
 * Only the wrap's id is recorded; its slides stay on the device. Asking again
 * for the same wrap costs nothing, and neither does the copy of a wrap the
 * account has already opened (`from`).
 */
export async function openWrap(user: User, wrapId: string, fingerprint: string, from?: string): Promise<WrapOpen> {
  const known = await openingOf(wrapId);
  if (known) return known.userId === user.id && (await sameWrap(known, fingerprint)) ? { kind: "ok", charged: 0, credits: user.credits } : { kind: "taken" };

  // A copy is free only when it is made from the same data as the open wrap.
  const original = from && from !== wrapId ? await openingOf(from) : null;
  const copy = !!original && original.userId === user.id && original.fingerprint === fingerprint;
  if (copy || isSubscribed(user)) {
    await db().insert(creditEvents).values({ userId: user.id, delta: 0, reason: "wrap", wrapId, fingerprint }).onConflictDoNothing();
    return { kind: "ok", charged: 0, credits: user.credits };
  }
  // A copy that is not open yet is only made here when asked for on its own, with a credit.
  if (from) return { kind: "no_credits", credits: user.credits };

  const cost = CREDIT_COSTS.wrap;
  const left = await take(user.id, cost);
  if (left === null) return { kind: "no_credits", credits: user.credits };
  const [event] = await db().insert(creditEvents).values({ userId: user.id, delta: -cost, reason: "wrap", wrapId, fingerprint }).onConflictDoNothing().returning({ id: creditEvents.id });
  if (!event) {
    // The same wrap was opened by a request that ran at the same time: undo this one.
    await give(user.id, cost);
    return { kind: "ok", charged: 0, credits: left + cost };
  }
  return { kind: "ok", charged: cost, credits: left };
}

/**
 * Export formats this account has paid for on a wrap. Only the wrap's id is
 * known here. A wrap paid by a business's pass has them all, for whoever has
 * it (`fingerprint`: the digest of the wrap the browser has).
 */
export async function unlockedFormats(user: User | null, wrapId: string, fingerprint?: string): Promise<ExportFormat[]> {
  const event = await openingOf(wrapId);
  if (event?.reason === "link" && fingerprint && (await sameWrap(event, fingerprint))) return ["images", "video"];
  if (!user) return [];
  const rows = await db()
    .select({ reason: creditEvents.reason })
    .from(creditEvents)
    .where(and(eq(creditEvents.wrapId, wrapId), eq(creditEvents.userId, user.id), inArray(creditEvents.reason, ["images", "video"])));
  return rows.map((row) => row.reason as ExportFormat);
}

export type Unlock =
  | { kind: "ok"; credits: number }
  | { kind: "no_credits"; credits: number; cost: number }
  /** This wrap id was already exported by another account. */
  | { kind: "taken" };

/**
 * Opens one export format of a wrap for good, for its price in credits. Only
 * the wrap's id is recorded: its slides stay on the device. Free when the
 * format is already open (`already`: formats opened before this was recorded
 * per account).
 */
export async function unlockFormat(user: User, wrapId: string, format: ExportFormat, already: ExportFormat[] = []): Promise<Unlock> {
  if (already.includes(format)) return { kind: "ok", credits: user.credits };
  const [known] = await db()
    .select({ userId: creditEvents.userId })
    .from(creditEvents)
    .where(and(eq(creditEvents.wrapId, wrapId), eq(creditEvents.reason, format)))
    .limit(1);
  if (known) return known.userId === user.id ? { kind: "ok", credits: user.credits } : { kind: "taken" };

  const cost = isSubscribed(user) ? 0 : CREDIT_COSTS[format];
  const left = cost ? await take(user.id, cost) : user.credits;
  if (left === null) return { kind: "no_credits", credits: user.credits, cost };
  const [event] = await db().insert(creditEvents).values({ userId: user.id, delta: -cost, reason: format, wrapId }).onConflictDoNothing().returning({ id: creditEvents.id });
  if (!event) {
    // The same format was opened by a request that ran at the same time: undo this one.
    if (cost) await give(user.id, cost);
    return { kind: "ok", credits: left + cost };
  }
  return { kind: "ok", credits: left };
}
