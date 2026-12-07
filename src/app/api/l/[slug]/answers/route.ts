import { countAnswers, knownPicks, linkBySlug, linkTarget } from "@/lib/server/business";

/**
 * One person's picks on a link's quiz, added to its totals: which option on
 * each question, never their name, photo or typed words (those count as "own").
 */
export async function POST(request: Request, ctx: RouteContext<"/api/l/[slug]/answers">) {
  const { slug } = await ctx.params;
  const found = await linkBySlug(slug);
  if (!found) return Response.json({ error: "Introuvable" }, { status: 404 });
  const target = await linkTarget(found.link);
  if (target?.kind !== "quiz") return Response.json({ ok: true });
  const body = (await request.json().catch(() => null)) as { answers?: unknown } | null;
  await countAnswers(found.link.id, knownPicks(target.definition, body?.answers));
  return Response.json({ ok: true });
}
