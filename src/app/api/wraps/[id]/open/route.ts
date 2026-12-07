import { SLUG, sponsorWrap } from "@/lib/server/business";
import { openWrap } from "@/lib/server/credits";
import { accountUser } from "@/lib/server/payments";
import { UUID } from "@/lib/server/validation";
import { FINGERPRINT } from "@/lib/wrap/fingerprint";
import { findWrap, stateFor } from "@/lib/server/wraps";

/**
 * Spends a credit on a wrap: every slide shows. Only the wrap's id is needed:
 * its slides stay on the device. `from` names the wrap this one was
 * copied from: the copy of an open wrap is open too, for free. `fingerprint`
 * says which data the credit is for (lib/wrap/fingerprint.ts).
 *
 * `link`: the wrap was made from a business's link. Its pass pays: no credit
 * and no account needed. When the link is closed, the account's own credits
 * are used as usual.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/wraps/[id]/open">) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "Demande invalide" }, { status: 400 });
  const body = (await request.json().catch(() => null)) as { from?: unknown; fingerprint?: unknown; link?: unknown; linkOnly?: unknown } | null;
  const from = typeof body?.from === "string" && UUID.test(body.from) ? body.from : undefined;
  const print = typeof body?.fingerprint === "string" && FINGERPRINT.test(body.fingerprint) ? body.fingerprint : null;
  if (!print) return Response.json({ error: "Demande invalide" }, { status: 400 });
  if (typeof body?.link === "string" && SLUG.test(body.link)) {
    const sponsored = await sponsorWrap(body.link, id, print);
    if (sponsored.kind === "ok") return Response.json(await stateFor(await findWrap(id), id, print));
  }
  // Asked again by the editor for a wrap made from a link: never spends the account's credits.
  if (body?.linkOnly === true) return Response.json({ error: "Ce lien n'est plus ouvert." }, { status: 409 });
  const user = await accountUser();
  if (!user) return Response.json({ error: "Connectez-vous pour utiliser vos crédits." }, { status: 401 });
  const outcome = await openWrap(user, id, print, from);
  if (outcome.kind === "taken") return Response.json({ error: "Accès refusé" }, { status: 403 });
  if (outcome.kind === "no_credits") return Response.json({ error: "Il vous faut un crédit pour ce Wrap.", credits: outcome.credits }, { status: 402 });
  return Response.json(await stateFor(await findWrap(id), id, print));
}
