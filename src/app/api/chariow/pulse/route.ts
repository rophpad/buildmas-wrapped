import { verifyPulseSignature } from "@/lib/server/chariow";
import { handleSale } from "@/lib/server/payments";

type PulsePayload = { event?: string; sale?: { id?: string; custom_metadata?: Record<string, string> | null } };

/**
 * Chariow Pulse (webhook). Payloads are only signals: the sale is always
 * re-read from the Chariow API. Register successful.sale, failed.sale and
 * abandoned.sale in Chariow (Automations > Pulses).
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!verifyPulseSignature(rawBody, request.headers.get("x-chariow-signature"))) {
    return Response.json({ error: "Signature invalide" }, { status: 401 });
  }
  let payload: PulsePayload;
  try {
    payload = JSON.parse(rawBody) as PulsePayload;
  } catch {
    return Response.json({ error: "Corps invalide" }, { status: 400 });
  }
  const event = payload.event ?? request.headers.get("x-pulse-event") ?? "";
  const saleId = payload.sale?.id;
  const paymentId = payload.sale?.custom_metadata?.payment_id;
  const isTest = saleId?.startsWith("test_") ?? false;
  try {
    const known = event === "successful.sale" || event === "failed.sale" || event === "abandoned.sale";
    if (known && !isTest && (saleId || paymentId)) await handleSale(saleId, paymentId);
  } catch (error) {
    console.error(`Pulse Chariow ${event} : traitement impossible`, error);
    return Response.json({ error: "Traitement impossible" }, { status: 500 });
  }
  return Response.json({ received: true });
}
