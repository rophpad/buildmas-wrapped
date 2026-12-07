/*
 * Someone who opened a business's link (/l/…) and then went on to a create
 * page: the next wrap made in this tab is that business's. Kept for the tab
 * only (sessionStorage) and for a few hours, and used once.
 */

const KEY = "wrap-link";
const TTL_MS = 3 * 60 * 60 * 1000;

export type PendingLink = { slug: string; business: string; at: number };

export function setPendingLink(slug: string, business: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ slug, business, at: Date.now() } satisfies PendingLink));
  } catch {
    // Private mode without storage: the wrap is made without the link.
  }
}

export function pendingLink(): PendingLink | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const link = JSON.parse(raw) as PendingLink;
    if (typeof link.slug !== "string" || Date.now() - link.at > TTL_MS) return null;
    return link;
  } catch {
    return null;
  }
}

export function clearPendingLink() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing kept.
  }
}

/** Tells the business's counters that a wrap made from its link was exported or shared. Nothing about the wrap is sent. */
export function countLink(slug: string | undefined, what: "exports" | "shares") {
  if (!slug) return;
  fetch(`/api/l/${encodeURIComponent(slug)}/count`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ what }), keepalive: true }).catch(() => {});
}
