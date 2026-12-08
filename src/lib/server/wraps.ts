import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { cache } from "react";
import { wraps } from "@/db/schema";
import { FINGERPRINT, fingerprint } from "@/lib/wrap/fingerprint";
import type { Gift, Wrap } from "@/lib/wrap/types";
import { appUrl, MAX_DOCUMENT_BYTES } from "./config";
import { accountState, fitsWrap, hasOpened, unlockedFormats } from "./credits";
import { db } from "./db";
import { currentUser, getSession, rememberDraft } from "./session";
import { UUID } from "./validation";

export type WrapRow = typeof wraps.$inferSelect;

export async function findWrap(id: string) {
  if (!UUID.test(id)) return null;
  const [row] = await db().select().from(wraps).where(eq(wraps.id, id)).limit(1);
  return row ?? null;
}

/** The owner, or the browser that saved the draft before signing in. */
export async function canEditWrap(row: WrapRow) {
  const session = await getSession();
  if (row.userId) return row.userId === session.userId;
  return (session.draftIds ?? []).includes(row.id);
}

export function shareUrl(row: Pick<WrapRow, "shareId" | "shareEnabled">) {
  return row.shareId && row.shareEnabled ? appUrl(`/s/${row.shareId}`) : null;
}

/**
 * What the editor needs to know. `full` says the account has spent a credit on
 * this wrap (every slide visible); `unlocked` lists the export formats paid
 * for with credits; `credits` is what the signed-in account has left. `paid`
 * means the account still has a subscription sold before credits: everything
 * is open without spending any.
 *
 * `id`: the wrap asked about. Its slides are normally only on the device: a
 * wrap has a row here once it has a share link. `print`: the fingerprint of the
 * wrap the browser has (lib/wrap/fingerprint.ts). Credits spent on a wrap id
 * count only for the data they were spent on.
 */
export async function stateFor(row: WrapRow | null, id?: string, print?: string) {
  const user = await currentUser();
  const { signedIn, credits, subscribed, subscribedUntil } = accountState(user);
  const wrapId = row?.id ?? id;
  const mark = print && FINGERPRINT.test(print) ? print : row ? await fingerprint(row.document) : undefined;
  const fits = wrapId ? await fitsWrap(wrapId, mark) : true;
  const full = wrapId ? fits && (await hasOpened(user, wrapId, mark)) : subscribed;
  const bought = wrapId && fits ? await unlockedFormats(user, wrapId, mark) : [];
  if (!row) return { exists: false, paid: subscribed, subscribedUntil, signedIn, credits, full, unlocked: bought, canEdit: true, shareUrl: null };
  const canEdit = await canEditWrap(row);
  // Formats opened before they were recorded per account are on the row itself.
  const unlocked = canEdit && fits ? [...new Set([...row.unlocked, ...bought])] : [];
  return { exists: true, paid: canEdit && subscribed, subscribedUntil, signedIn, credits, full: canEdit && full, unlocked, canEdit, shareUrl: canEdit ? shareUrl(row) : null };
}

/** Checks a document sent by the browser before it is stored. */
export function validateDocument(value: unknown, id?: string): Wrap | null {
  if (!value || typeof value !== "object") return null;
  const doc = value as Wrap;
  if (typeof doc.id !== "string" || !UUID.test(doc.id)) return null;
  if (id && doc.id !== id) return null;
  if (typeof doc.type !== "string" || !Array.isArray(doc.slides) || doc.slides.length > 60) return null;
  if (JSON.stringify(doc).length > MAX_DOCUMENT_BYTES) return null;
  return { ...doc, title: String(doc.title ?? "Mon Wrap").slice(0, 80) };
}

/**
 * Creates or updates a wrap. Returns null when this browser may not touch it,
 * or when the wrap id was opened with a credit for other data.
 */
export async function upsertWrap(doc: Wrap) {
  if (!(await fitsWrap(doc.id, await fingerprint(doc)))) return null;
  const session = await getSession();
  const existing = await findWrap(doc.id);
  const now = new Date();
  if (existing) {
    if (!(await canEditWrap(existing))) return null;
    const [row] = await db()
      .update(wraps)
      .set({ document: doc, title: doc.title, type: doc.type, updatedAt: now, userId: existing.userId ?? session.userId ?? null })
      .where(eq(wraps.id, doc.id))
      .returning();
    return row;
  }
  const [row] = await db()
    .insert(wraps)
    .values({ id: doc.id, userId: session.userId ?? null, type: doc.type, title: doc.title, document: doc })
    .returning();
  if (!session.userId) await rememberDraft(doc.id);
  return row;
}

/**
 * Turns the share link on. The link is chosen inside the statement: two
 * requests at once (a double tap) end with the same link, where reading the
 * row first gave each its own and left the first one dead.
 */
export async function enableShare(row: WrapRow) {
  const fresh = randomBytes(12).toString("base64url");
  const [updated] = await db()
    .update(wraps)
    .set({ shareId: sql`coalesce(${wraps.shareId}, ${fresh})`, shareEnabled: true })
    .where(eq(wraps.id, row.id))
    .returning();
  return updated;
}

/**
 * The wrap behind a live share link (/s/…), or null when the link is unknown or
 * cut. Shared by the page, its metadata and its preview image in one request.
 */
export const sharedWrap = cache(async (shareId: string): Promise<Wrap | null> => {
  if (!/^[\w-]{10,40}$/.test(shareId)) return null;
  const [row] = await db()
    .select({ document: wraps.document })
    .from(wraps)
    .where(and(eq(wraps.shareId, shareId), eq(wraps.shareEnabled, true)))
    .limit(1);
  return row?.document ?? null;
});

/** The wrap's gift page, cleaned up, and whether its reveal date is still ahead. */
export function giftFor(saved: Gift | null | undefined): { gift: Gift | null; locked: boolean } {
  if (!saved || typeof saved !== "object") return { gift: null, locked: false };
  const gift: Gift = {
    to: String(saved.to ?? "").slice(0, 30),
    from: String(saved.from ?? "").slice(0, 30),
    message: String(saved.message ?? "").slice(0, 240),
    revealAt: String(saved.revealAt ?? "").slice(0, 40),
  };
  // A gift page left blank is no gift page: the link opens the slides directly.
  if (!gift.to.trim() && !gift.from.trim() && !gift.message.trim() && !gift.revealAt) return { gift: null, locked: false };
  const opensAt = gift.revealAt ? new Date(gift.revealAt).getTime() : NaN;
  return { gift, locked: opensAt > Date.now() };
}
