import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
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

export async function createMagicLink(userId: string, redirectTo = "/mes-wraps") {
  const token = randomBytes(32).toString("base64url");
  await db()
    .insert(loginTokens)
    .values({ tokenHash: hash(token), userId, redirectTo: safeRedirect(redirectTo), expiresAt: new Date(Date.now() + LOGIN_LINK_TTL_MS) });
  return appUrl(`/connexion/verifier?token=${encodeURIComponent(token)}`);
}

export async function findMagicLink(token: string) {
  const [row] = await db().select().from(loginTokens).where(eq(loginTokens.tokenHash, hash(token))).limit(1);
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return null;
  return row;
}

export async function consumeMagicLink(token: string) {
  const link = await findMagicLink(token);
  if (!link) return null;
  await db().update(loginTokens).set({ usedAt: new Date() }).where(eq(loginTokens.tokenHash, link.tokenHash));
  return link;
}
