import { isExportFormat, needsOpening } from "@/lib/pricing";
import { fitsWrap, hasOpened, unlockFormat } from "@/lib/server/credits";
import { accountUser } from "@/lib/server/payments";
import { UUID } from "@/lib/server/validation";
import { FINGERPRINT, fingerprint } from "@/lib/wrap/fingerprint";
import { canEditWrap, findWrap, stateFor } from "@/lib/server/wraps";

/**
 * Spends the account's credits to open one export format of a wrap for good.
 * Only the wrap's id is needed: its slides stay on the device. `slides` is how
 * many it has, `fingerprint` which data it was made from.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/wraps/[id]/unlock">) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "Demande invalide" }, { status: 400 });
  const body = (await request.json().catch(() => null)) as { format?: unknown; slides?: unknown; fingerprint?: unknown } | null;
  if (!isExportFormat(body?.format)) return Response.json({ error: "Format inconnu" }, { status: 400 });
  const row = await findWrap(id);
  if (row && !(await canEditWrap(row))) return Response.json({ error: "Introuvable" }, { status: 404 });
  const user = await accountUser();
  if (!user) return Response.json({ error: "Connectez-vous pour utiliser vos crédits." }, { status: 401 });
  const print = row ? await fingerprint(row.document) : typeof body.fingerprint === "string" && FINGERPRINT.test(body.fingerprint) ? body.fingerprint : undefined;
  if (!(await fitsWrap(id, print))) return Response.json({ error: "Accès refusé" }, { status: 403 });
  // An export has every slide in it: the wrap itself comes first.
  const slides = row?.document.slides.length ?? (typeof body.slides === "number" ? body.slides : Infinity);
  if (needsOpening(slides) && !(await hasOpened(user, id, print))) return Response.json({ error: "Ce Wrap n'est pas encore complet." }, { status: 402 });
  const outcome = await unlockFormat(user, id, body.format, row?.unlocked);
  if (outcome.kind === "taken") return Response.json({ error: "Accès refusé" }, { status: 403 });
  if (outcome.kind === "no_credits") return Response.json({ error: "Pas assez de crédits.", credits: outcome.credits, cost: outcome.cost }, { status: 402 });
  return Response.json(await stateFor(row, id, print));
}
