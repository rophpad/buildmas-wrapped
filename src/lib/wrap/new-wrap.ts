import { needsOpening } from "@/lib/pricing";
import { fingerprint } from "./fingerprint";
import { clearPendingLink, pendingLink } from "./link-pass";
import { saveLocalWrap } from "./local-store";
import type { Wrap } from "./types";

/**
 * Keeps a wrap that has just been made, on this device. When the account
 * signed in on this browser has a credit, it is spent on the wrap now, so
 * every slide shows. Without an account or without credits nothing is spent:
 * the wrap opens with its first slides, and can be completed later.
 *
 * A wrap made from a business's link (`linkSlug`, or the link opened in this
 * tab) is that business's: it opens in full, with every export, and nobody has
 * to sign in.
 */
export async function saveNewWrap(made: Wrap) {
  const pending = made.linkSlug ? null : pendingLink();
  const wrap = pending ? { ...made, linkSlug: pending.slug } : made;
  if (pending) clearPendingLink();
  await saveLocalWrap(wrap);
  if (!wrap.linkSlug && !needsOpening(wrap.slides.length)) return wrap;
  try {
    // Only the wrap's id and the digest of its data are sent (and the link it was made from).
    const body = { fingerprint: await fingerprint(wrap), ...(wrap.linkSlug ? { link: wrap.linkSlug } : {}) };
    await fetch(`/api/wraps/${wrap.id}/open`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    // Offline: the wrap is on the device, the credit can be spent from the editor.
  }
  return wrap;
}
