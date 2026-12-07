import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { BUSINESS_PASS } from "@/lib/pricing";
import { insidePath } from "@/lib/server/magic-link";
import { syncPayment } from "@/lib/server/payments";
import { getSession } from "@/lib/server/session";
import { UUID } from "@/lib/server/validation";

/** Chariow sends the buyer back here. The sale is checked with Chariow; the URL proves nothing. */
export async function GET(request: NextRequest) {
  const paymentId = request.nextUrl.searchParams.get("p");
  if (!paymentId || !UUID.test(paymentId)) redirect("/mes-wraps");
  const waiting = `/paiement/en-attente?p=${encodeURIComponent(paymentId)}`;

  let result: Awaited<ReturnType<typeof syncPayment>>;
  try {
    result = await syncPayment(paymentId);
  } catch (error) {
    console.error("Vérification du paiement impossible", error);
    redirect(waiting);
  }
  if (!result) redirect("/mes-wraps");
  const { wrapId, userId, product } = result.payment;
  if (!result.paid) {
    if (result.status === "failed" || result.status === "abandoned") {
      // Still the way back to where the buyer was, for the next try.
      const again = insidePath((await getSession()).checkoutReturn);
      if (product === BUSINESS_PASS.key) redirect("/paiement?pass=business&erreur=paiement-annule");
      redirect(`/paiement?erreur=paiement-annule&pack=${encodeURIComponent(product)}${wrapId ? `&wrap=${wrapId}` : again ? `&suite=${encodeURIComponent(again)}` : ""}`);
    }
    redirect(waiting);
  }

  // Coming back from Chariow signs no one in: the e-mail typed on the form proves
  // nothing. A browser already signed in to the account goes on; any other opens
  // the link e-mailed to the account.
  const session = await getSession();
  const mine = !!session.userId && session.userId === userId;
  // The create page the buyer left to get credits.
  const back = mine ? insidePath(session.checkoutReturn) : null;
  if (session.checkoutReturn) {
    delete session.checkoutReturn;
    await session.save();
  }
  if (!mine) redirect(`/paiement/recu?p=${encodeURIComponent(paymentId)}`);
  redirect(wrapId ? `/editeur/${wrapId}?paye=1` : (back ?? "/mes-wraps"));
}
