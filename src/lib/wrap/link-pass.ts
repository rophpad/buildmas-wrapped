/*
 * Wraps made from a business's link (/l/…) carry its slug (wrap.linkSlug).
 * Exports and shares of those wraps are counted for the business; nothing
 * about the wrap is sent.
 */

/** Tells the business's counters that a wrap made from its link was exported or shared. Nothing about the wrap is sent. */
export function countLink(slug: string | undefined, what: "exports" | "shares") {
  if (!slug) return;
  fetch(`/api/l/${encodeURIComponent(slug)}/count`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ what }), keepalive: true }).catch(() => {});
}
