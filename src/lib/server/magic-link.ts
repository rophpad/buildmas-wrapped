import { createHash, randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, gt, isNotNull, isNull, sql } from "drizzle-orm";
import { loginTokens } from "@/db/schema";
import { appUrl, LOGIN_LINK_TTL_MS } from "./config";
import { db } from "./db";

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

const INSIDE = /^\/(mes-wraps|compte|editeur\/[\w-]+|creer(\/[\w-]+)?|pro(\/[\w-]+)?|admin(\/[\w-]+)*)(\?[\w=&-]*)?$/;

/** A path inside the app (my wraps, the account, an editor, a create page, the Pro and admin pages), or null. */
export function insidePath(path: unknown) {
  return typeof path === "string" && INSIDE.test(path) ? path : null;
}

/** Only paths inside the app are allowed as a destination. */
export function safeRedirect(path: string | null | undefined) {
  return insidePath(path) ?? "/mes-wraps";
}

/** Wrong codes allowed for one sign-in e-mail before its code stops working. */
export const MAX_CODE_ATTEMPTS = 5;
/** Sign-in e-mails one account may ask for in LOGIN_LINK_TTL_MS. */
export const MAX_LOGINS = 5;

const codeHash = (userId: string, code: string) => hash(`${userId}:${code}`);

/**
 * A sign-in for an account: a link, and a 6-digit code to type on the page
 * where sign-in started (the link may open in another browser on a phone).
 * Both are used once, within 30 minutes.
 */
export async function createLogin(userId: string, redirectTo = "/mes-wraps") {
  const token = randomBytes(32).toString("base64url");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  // Only the newest e-mail's code works: earlier codes stop (their links still do).
  await db()
    .update(loginTokens)
    .set({ codeHash: null })
    .where(and(eq(loginTokens.userId, userId), isNull(loginTokens.usedAt), isNotNull(loginTokens.codeHash)));
  await db()
    .insert(loginTokens)
    .values({ tokenHash: hash(token), userId, redirectTo: safeRedirect(redirectTo), codeHash: codeHash(userId, code), expiresAt: new Date(Date.now() + LOGIN_LINK_TTL_MS) });
  return { url: appUrl(`/connexion/verifier?token=${encodeURIComponent(token)}`), code };
}

/** A link alone, for e-mails that bring someone back (payment, pass, custom wrap). */
export async function createMagicLink(userId: string, redirectTo = "/mes-wraps") {
  return (await createLogin(userId, redirectTo)).url;
}

/** Whether this account has asked for too many sign-in e-mails lately. */
export async function tooManyLogins(userId: string) {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(loginTokens)
    .where(and(eq(loginTokens.userId, userId), gt(loginTokens.createdAt, new Date(Date.now() - LOGIN_LINK_TTL_MS))));
  return (row?.n ?? 0) >= MAX_LOGINS;
}

/**
 * Uses the code of the account's latest sign-in e-mail. Only that one counts,
 * and it stops working after MAX_CODE_ATTEMPTS wrong codes.
 */
export async function consumeCode(userId: string, code: string) {
  if (!/^\d{6}$/.test(code)) return null;
  const [latest] = await db()
    .select()
    .from(loginTokens)
    .where(and(eq(loginTokens.userId, userId), isNotNull(loginTokens.codeHash), isNull(loginTokens.usedAt), gt(loginTokens.expiresAt, new Date())))
    .orderBy(desc(loginTokens.createdAt))
    .limit(1);
  if (!latest?.codeHash || latest.attempts >= MAX_CODE_ATTEMPTS) return null;
  if (latest.codeHash !== codeHash(userId, code)) {
    await db().update(loginTokens).set({ attempts: sql`${loginTokens.attempts} + 1` }).where(eq(loginTokens.tokenHash, latest.tokenHash));
    return null;
  }
  // Used once: a second request with the same code finds nothing.
  const [used] = await db()
    .update(loginTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(loginTokens.tokenHash, latest.tokenHash), isNull(loginTokens.usedAt)))
    .returning();
  return used ?? null;
}

export async function findMagicLink(token: string) {
  const [row] = await db().select().from(loginTokens).where(eq(loginTokens.tokenHash, hash(token))).limit(1);
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return null;
  return row;
}

export async function consumeMagicLink(token: string) {
  const link = await findMagicLink(token);
  if (!link) return null;
  const [used] = await db()
    .update(loginTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(loginTokens.tokenHash, link.tokenHash), isNull(loginTokens.usedAt)))
    .returning();
  return used ?? null;
}
