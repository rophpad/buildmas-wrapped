import { eq } from "drizzle-orm";
import { wraps } from "@/db/schema";
import { db } from "@/lib/server/db";
import { fitsWrap, isSubscribed, unlockedFormats } from "@/lib/server/credits";
import { currentUser } from "@/lib/server/session";
import { canEditWrap, enableShare, findWrap, shareUrl } from "@/lib/server/wraps";
import { fingerprint } from "@/lib/wrap/fingerprint";

/** Turns the share link on, once an export of this wrap has been paid for. The link then stays open. */
export async function POST(_request: Request, ctx: RouteContext<"/api/wraps/[id]/share">) {
  const { id } = await ctx.params;
  const row = await findWrap(id);
  if (!row || !(await canEditWrap(row))) return Response.json({ error: "Introuvable" }, { status: 404 });
  // The link shows the stored slides: they must be the wrap the credits were spent on.
  const print = await fingerprint(row.document);
  if (!(await fitsWrap(id, print))) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const user = await currentUser();
  if (!row.unlocked.length && !isSubscribed(user) && !(await unlockedFormats(user, id, print)).length) return Response.json({ error: "Débloquez d'abord un export de ce Wrap." }, { status: 402 });
  const updated = await enableShare(row);
  return Response.json({ url: shareUrl(updated) });
}

/** Turns the share link off. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/wraps/[id]/share">) {
  const { id } = await ctx.params;
  const row = await findWrap(id);
  if (!row || !(await canEditWrap(row))) return Response.json({ error: "Introuvable" }, { status: 404 });
  await db().update(wraps).set({ shareEnabled: false }).where(eq(wraps.id, id));
  return Response.json({ url: null });
}
