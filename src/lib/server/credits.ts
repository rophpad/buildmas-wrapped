import { and, eq, gte, sql } from "drizzle-orm";
import { creditEvents, users, wraps } from "@/db/schema";
import { CREDIT_COSTS, type ExportFormat } from "@/lib/pricing";
import { db } from "./db";
import type { WrapRow } from "./wraps";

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
    /** The free first wrap is still to be made. */
    freeWrap: !!user && !user.freeWrapUsed,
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

export type WrapStart =
  /** `free`: it was the account's free first wrap. `charged`: credits taken just now (0 when it was already counted). */
  | { kind: "ok"; free: boolean; charged: number; credits: number }
  | { kind: "no_credits"; credits: number }
  /** This wrap id was already started by another account. */
  | { kind: "taken" };

/**
 * Counts a new wrap, before the browser builds it: free for the account's
 * first one, a credit after that. Only the wrap's id is recorded; its slides
 * stay on the device. Asking again for the same wrap costs nothing.
 */
export async function startWrap(user: User, wrapId: string): Promise<WrapStart> {
  const [known] = await db()
    .select({ userId: creditEvents.userId })
    .from(creditEvents)
    .where(and(eq(creditEvents.wrapId, wrapId), eq(creditEvents.reason, "wrap")))
    .limit(1);
  if (known) return known.userId === user.id ? { kind: "ok", free: false, charged: 0, credits: user.credits } : { kind: "taken" };
  if (isSubscribed(user)) {
    await db().insert(creditEvents).values({ userId: user.id, delta: 0, reason: "wrap", wrapId }).onConflictDoNothing();
    return { kind: "ok", free: false, charged: 0, credits: user.credits };
  }

  const [claimed] = await db()
    .update(users)
    .set({ freeWrapUsed: true })
    .where(and(eq(users.id, user.id), eq(users.freeWrapUsed, false)))
    .returning({ id: users.id });
  const free = !!claimed;
  const cost = free ? 0 : CREDIT_COSTS.wrap;
  const left = free ? user.credits : await take(user.id, cost);
  if (left === null) return { kind: "no_credits", credits: user.credits };

  const [event] = await db().insert(creditEvents).values({ userId: user.id, delta: -cost, reason: "wrap", wrapId }).onConflictDoNothing().returning({ id: creditEvents.id });
  if (!event) {
    // The same wrap was counted by a request that ran at the same time: undo this one.
    if (free) await db().update(users).set({ freeWrapUsed: false }).where(eq(users.id, user.id));
    else await give(user.id, cost);
    return { kind: "ok", free: false, charged: 0, credits: free ? left : left + cost };
  }
  return { kind: "ok", free, charged: cost, credits: left };
}

export type Unlock = { kind: "ok"; credits: number; unlocked: ExportFormat[] } | { kind: "no_credits"; credits: number; cost: number };

/** Opens one format of the account's wrap for good, for its price in credits. Free when it is already open. */
export async function unlockFormat(user: User, row: WrapRow, format: ExportFormat): Promise<Unlock> {
  if (row.unlocked.includes(format)) return { kind: "ok", credits: user.credits, unlocked: row.unlocked };
  const cost = isSubscribed(user) ? 0 : CREDIT_COSTS[format];
  const left = cost ? await take(user.id, cost) : user.credits;
  if (left === null) return { kind: "no_credits", credits: user.credits, cost };

  // Added only if it is not there yet, so a second request at the same time opens nothing more.
  const added = JSON.stringify([format]);
  const [opened] = await db()
    .update(wraps)
    .set({ unlocked: sql`${wraps.unlocked} || ${added}::jsonb` })
    .where(and(eq(wraps.id, row.id), sql`not (${wraps.unlocked} @> ${added}::jsonb)`))
    .returning({ unlocked: wraps.unlocked });
  if (!opened) {
    if (cost) await give(user.id, cost);
    return { kind: "ok", credits: left + cost, unlocked: [...row.unlocked, format] };
  }
  await db().insert(creditEvents).values({ userId: user.id, delta: -cost, reason: format, wrapId: row.id }).onConflictDoNothing();
  return { kind: "ok", credits: left, unlocked: opened.unlocked };
}
