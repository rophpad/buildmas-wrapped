import { eq } from "drizzle-orm";
import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { users } from "@/db/schema";
import { requireEnv } from "./config";
import { db } from "./db";
import { DEV_SESSION_SECRET, IS_DEV } from "./dev";

type SessionData = {
  userId: string;
  /** Wraps saved from this browser before sign-in: this browser may edit and pay for them. */
  draftIds: string[];
  /** Where that buyer was before paying (a create page, an editor), to send them back there. */
  checkoutReturn: string;
  /** When the cookie was last renewed (ms). */
  renewedAt: number;
  /** A Google sign-in under way: checked when Google sends the person back. */
  google?: { state: string; verifier: string; next: string; at: number };
};

function sessionPassword() {
  return process.env.SESSION_SECRET || (IS_DEV ? DEV_SESSION_SECRET : requireEnv("SESSION_SECRET"));
}

/**
 * A session ends when the person signs out, not after a while: the cookie
 * lasts as long as browsers allow (400 days) and is renewed on every visit.
 */
const SESSION_TTL_S = 400 * 24 * 60 * 60;
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

export async function getSession() {
  const cookieStore = await cookies();
  await connection();
  return getIronSession<SessionData>(cookieStore, {
    cookieName: "wrap_session",
    password: sessionPassword(),
    ttl: SESSION_TTL_S,
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
  });
}

export async function signIn(userId: string) {
  const session = await getSession();
  session.userId = userId;
  session.renewedAt = Date.now();
  await session.save();
}

/**
 * Pushes the end of a signed-in session back to its full length, at most once
 * a day. Only where cookies can be written: route handlers and server actions.
 */
export async function renewSession() {
  const session = await getSession();
  if (!session.userId || Date.now() - (session.renewedAt ?? 0) < RENEW_AFTER_MS) return;
  session.renewedAt = Date.now();
  await session.save();
}

export async function signOut() {
  const session = await getSession();
  session.destroy();
}

export async function currentUser() {
  const session = await getSession();
  if (!session.userId) return null;
  const [user] = await db().select().from(users).where(eq(users.id, session.userId)).limit(1);
  return user ?? null;
}

export async function rememberDraft(wrapId: string) {
  const session = await getSession();
  const ids = new Set(session.draftIds ?? []);
  ids.add(wrapId);
  session.draftIds = [...ids].slice(-20);
  await session.save();
}

/** Finds or creates the user for an email. */
export async function userForEmail(email: string) {
  const [existing] = await db().select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return existing;
  const [created] = await db().insert(users).values({ email }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db().select().from(users).where(eq(users.email, email)).limit(1);
  return again;
}
