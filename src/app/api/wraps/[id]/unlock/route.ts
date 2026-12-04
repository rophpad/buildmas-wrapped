import { and, eq, isNull } from "drizzle-orm";
import { wraps } from "@/db/schema";
import { isExportFormat } from "@/lib/pricing";
import { unlockFormat } from "@/lib/server/credits";
import { db } from "@/lib/server/db";
import { currentUser } from "@/lib/server/session";
import { canEditWrap, findWrap, stateFor } from "@/lib/server/wraps";

/** Spends the account's credits to open one export format of this wrap for good. */
export async function POST(request: Request, ctx: RouteContext<"/api/wraps/[id]/unlock">) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { format?: unknown } | null;
  if (!isExportFormat(body?.format)) return Response.json({ error: "Format inconnu" }, { status: 400 });
  const row = await findWrap(id);
  if (!row || !(await canEditWrap(row))) return Response.json({ error: "Introuvable" }, { status: 404 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour utiliser vos crédits." }, { status: 401 });
  // A draft saved by this browser before signing in now belongs to the account that pays for it.
  if (!row.userId) await db().update(wraps).set({ userId: user.id }).where(and(eq(wraps.id, id), isNull(wraps.userId)));
  const outcome = await unlockFormat(user, row, body.format);
  if (outcome.kind === "no_credits") return Response.json({ error: "Pas assez de crédits.", credits: outcome.credits, cost: outcome.cost }, { status: 402 });
  return Response.json(await stateFor(await findWrap(id)));
}
