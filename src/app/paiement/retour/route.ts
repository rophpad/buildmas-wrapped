import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { insidePath } from "@/lib/server/magic-link";
import { syncPayment } from "@/lib/server/payments";
import { getSession, signIn } from "@/lib/server/session";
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
      redirect(`/paiement?erreur=paiement-annule&pack=${encodeURIComponent(product)}${wrapId ? `&wrap=${wrapId}` : again ? `&suite=${encodeURIComponent(again)}` : ""}`);
    }
    redirect(waiting);
  }

  // Only the browser that started this payment (or the account itself) is signed in.
  const session = await getSession();
  const candidate = session.checkoutUserId ?? session.userId;
  const mine = !!candidate && candidate === userId;
  // The create page the buyer left to get credits.
  const back = mine ? insidePath(session.checkoutReturn) : null;
  if (session.checkoutReturn) {
    delete session.checkoutReturn;
    await session.save();
  }
  if (mine) await signIn(candidate);
  redirect(wrapId ? `/editeur/${wrapId}?paye=1` : (back ?? "/mes-wraps"));
}
