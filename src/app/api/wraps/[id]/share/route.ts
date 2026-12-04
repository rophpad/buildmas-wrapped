import { eq } from "drizzle-orm";
import { wraps } from "@/db/schema";
import { db } from "@/lib/server/db";
import { activeSubscription } from "@/lib/server/session";
import { canEditWrap, enableShare, findWrap, shareUrl } from "@/lib/server/wraps";

/** Turns the share link on (subscribers only). A link stays open after the subscription ends. */
export async function POST(_request: Request, ctx: RouteContext<"/api/wraps/[id]/share">) {
  const { id } = await ctx.params;
  const row = await findWrap(id);
  if (!row || !(await canEditWrap(row))) return Response.json({ error: "Introuvable" }, { status: 404 });
  if (!(await activeSubscription())) return Response.json({ error: "Le lien de partage est inclus dans l'abonnement." }, { status: 402 });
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
