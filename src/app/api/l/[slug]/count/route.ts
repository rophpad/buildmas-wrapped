import { bump, linkBySlug } from "@/lib/server/business";

/** A wrap made from this link was exported or shared: one more in the month's count. */
export async function POST(request: Request, ctx: RouteContext<"/api/l/[slug]/count">) {
  const { slug } = await ctx.params;
  const found = await linkBySlug(slug);
  if (!found) return Response.json({ error: "Introuvable" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { what?: unknown } | null;
  if (body?.what !== "exports" && body?.what !== "shares") return Response.json({ error: "Demande invalide" }, { status: 400 });
  await bump(found.link.id, body.what);
  return Response.json({ ok: true });
}
