import { eq } from "drizzle-orm";
import { wraps } from "@/db/schema";
import { db } from "@/lib/server/db";
import { canEditWrap, findWrap, stateFor, upsertWrap, validateDocument } from "@/lib/server/wraps";

/** What the server knows of a wrap. `f`: the fingerprint of the wrap the browser has. */
export async function GET(request: Request, ctx: RouteContext<"/api/wraps/[id]">) {
  const { id } = await ctx.params;
  const row = await findWrap(id);
  const state = await stateFor(row, id, new URL(request.url).searchParams.get("f") ?? undefined);
  return Response.json({ ...state, document: row && state.canEdit ? row.document : null });
}

/** Autosave from the editor. */
export async function PUT(request: Request, ctx: RouteContext<"/api/wraps/[id]">) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { document?: unknown } | null;
  const doc = validateDocument(body?.document, id);
  if (!doc) return Response.json({ error: "Document invalide" }, { status: 400 });
  const row = await upsertWrap(doc);
  if (!row) return Response.json({ error: "Accès refusé" }, { status: 403 });
  return Response.json(await stateFor(row));
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/wraps/[id]">) {
  const { id } = await ctx.params;
  const row = await findWrap(id);
  if (!row) return Response.json({ deleted: true });
  if (!(await canEditWrap(row))) return Response.json({ error: "Accès refusé" }, { status: 403 });
  await db().delete(wraps).where(eq(wraps.id, id));
  return Response.json({ deleted: true });
}
