import { startWrap } from "@/lib/server/credits";
import { currentUser } from "@/lib/server/session";
import { UUID } from "@/lib/server/validation";

/**
 * Counts a new wrap before the browser builds it: the account's first one is
 * free, the next ones cost a credit. Only the wrap's id is sent.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof body?.id === "string" && UUID.test(body.id) ? body.id : null;
  if (!id) return Response.json({ error: "Demande invalide" }, { status: 400 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connectez-vous pour créer un Wrap." }, { status: 401 });
  const outcome = await startWrap(user, id);
  if (outcome.kind === "taken") return Response.json({ error: "Accès refusé" }, { status: 403 });
  if (outcome.kind === "no_credits") return Response.json({ error: "Il vous faut un crédit pour créer un nouveau Wrap.", credits: outcome.credits }, { status: 402 });
  return Response.json({ free: outcome.free, charged: outcome.charged, credits: outcome.credits });
}
