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
  /** Buyer who started a payment in this browser, signed in once it is confirmed. */
  checkoutUserId: string;
};

function sessionPassword() {
  return process.env.SESSION_SECRET ?? (IS_DEV ? DEV_SESSION_SECRET : requireEnv("SESSION_SECRET"));
}

const SIXTY_DAYS_S = 60 * 24 * 60 * 60;

export async function getSession() {
  const cookieStore = await cookies();
  await connection();
  return getIronSession<SessionData>(cookieStore, {
    cookieName: "wrap_session",
    password: sessionPassword(),
    ttl: SIXTY_DAYS_S,
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
  });
}

export async function signIn(userId: string) {
  const session = await getSession();
  session.userId = userId;
  delete session.checkoutUserId;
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

/** When the signed-in account's subscription ends, or null without a running one. */
export async function activeSubscription() {
  const until = (await currentUser())?.subscribedUntil;
  return until && until.getTime() > Date.now() ? until : null;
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
