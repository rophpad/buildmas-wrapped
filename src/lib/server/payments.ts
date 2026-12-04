import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, isNull, notInArray, sql } from "drizzle-orm";
import { payments, users, wraps } from "@/db/schema";
import { SUBSCRIPTION } from "@/lib/pricing";
import { getSale, initCheckout, isPaidStatus } from "./chariow";
import { appUrl, requireEnv } from "./config";
import { db } from "./db";
import { DEV_SALE_PREFIX, devFallback } from "./dev";
import { sendPaidEmail } from "./email";
import { createMagicLink } from "./magic-link";
import { userForEmail } from "./session";
import { UUID } from "./validation";
import { findWrap } from "./wraps";

export type CheckoutDetails = {
  /** The wrap being exported, if the payment started from the editor. */
  wrapId?: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: { number: string; countryCode: string };
  customerIp?: string;
  discountCode?: string;
};

export type CheckoutOutcome =
  | { kind: "paid"; userId: string }
  | { kind: "redirect"; userId: string; url: string }
  | { kind: "missing" }
  | { kind: "other_account" }
  | { kind: "already_purchased" };

/** Statuses of a payment that has already been counted. */
const DONE = ["completed", "manual"];

export function returnUrl(paymentId: string) {
  return appUrl(`/paiement/retour?p=${encodeURIComponent(paymentId)}`);
}

/** Adds one period to the subscription, starting from its current end if it is still running. */
async function extendSubscription(userId: string) {
  const [user] = await db()
    .update(users)
    .set({ subscribedUntil: sql`greatest(coalesce(${users.subscribedUntil}, now()), now()) + make_interval(days => ${SUBSCRIPTION.days}::int)` })
    .where(eq(users.id, userId))
    .returning();
  return user;
}

/** Counts a payment once: extends the subscription, attaches the wrap, e-mails a link back. */
async function complete(paymentId: string) {
  const [payment] = await db()
    .update(payments)
    .set({ status: "completed", updatedAt: new Date() })
    .where(and(eq(payments.id, paymentId), notInArray(payments.status, DONE)))
    .returning();
  if (!payment) return; // Already counted (webhook and return page can both arrive).
  const user = await extendSubscription(payment.userId);
  if (payment.wrapId) await db().update(wraps).set({ userId: payment.userId }).where(and(eq(wraps.id, payment.wrapId), isNull(wraps.userId)));
  if (!user?.subscribedUntil) return;
  try {
    // A link back to the editor (paid from another device, closed tab…).
    const link = await createMagicLink(user.id, payment.wrapId ? `/editeur/${payment.wrapId}` : "/mes-wraps");
    await sendPaidEmail(user.email, link, user.subscribedUntil);
  } catch (error) {
    console.error("E-mail de confirmation non envoyé", error);
  }
}

/** Starts a Chariow sale of the subscription for the buyer's account. */
export async function createCheckout(details: CheckoutDetails): Promise<CheckoutOutcome> {
  const wrap = details.wrapId ? await findWrap(details.wrapId) : null;
  if (details.wrapId && !wrap) return { kind: "missing" };
  const user = await userForEmail(details.email);
  if (wrap?.userId && wrap.userId !== user.id) return { kind: "other_account" };

  const paymentId = randomUUID();
  const row = { id: paymentId, wrapId: wrap?.id ?? null, userId: user.id, product: SUBSCRIPTION.key, amount: SUBSCRIPTION.amount };

  if (devFallback.chariow()) {
    // Development without Chariow: the payment succeeds at once.
    await db()
      .insert(payments)
      .values({ ...row, chariowSaleId: `${DEV_SALE_PREFIX}${randomBytes(6).toString("hex")}` });
    await complete(paymentId);
    return { kind: "paid", userId: user.id };
  }

  const checkout = await initCheckout({
    productId: requireEnv(SUBSCRIPTION.env),
    email: details.email,
    firstName: details.firstName,
    lastName: details.lastName,
    phone: details.phone,
    redirectUrl: returnUrl(paymentId),
    discountCode: details.discountCode,
    customerIp: details.customerIp,
    metadata: { payment_id: paymentId, user_id: user.id },
  });

  // Only happens when the Chariow product does not allow repeat purchases.
  if (checkout.step === "already_purchased") return { kind: "already_purchased" };

  await db()
    .insert(payments)
    .values({ ...row, chariowSaleId: checkout.saleId });

  if (checkout.step === "completed") {
    await complete(paymentId);
    return { kind: "paid", userId: user.id };
  }
  return { kind: "redirect", userId: user.id, url: checkout.checkoutUrl };
}

/** Re-reads a payment's sale from Chariow. Nothing from the browser is trusted. */
export async function syncPayment(paymentId: string) {
  if (!UUID.test(paymentId)) return null;
  const [payment] = await db().select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!payment) return null;
  if (DONE.includes(payment.status)) return { paid: true, status: "completed", payment };
  if (!payment.chariowSaleId || payment.chariowSaleId.startsWith(DEV_SALE_PREFIX)) return { paid: false, status: payment.status, payment };
  const sale = await getSale(payment.chariowSaleId);
  if (isPaidStatus(sale.status)) {
    await complete(payment.id);
    return { paid: true, status: "completed", payment };
  }
  await db().update(payments).set({ status: sale.status, updatedAt: new Date() }).where(eq(payments.id, payment.id));
  return { paid: false, status: sale.status, payment };
}

/** Pulse about a sale: finds the payment by sale id (or the payment id in metadata) and re-reads it. */
export async function handleSale(saleId?: string, paymentId?: string) {
  const [bySale] = saleId ? await db().select({ id: payments.id }).from(payments).where(eq(payments.chariowSaleId, saleId)).limit(1) : [];
  const target = bySale?.id ?? paymentId;
  if (target) await syncPayment(target);
}

/** Admin or direct sale (paid by WhatsApp, cash…): adds one period to an account by hand. */
export async function grantSubscription(email: string) {
  const user = await userForEmail(email);
  await db().insert(payments).values({ userId: user.id, product: SUBSCRIPTION.key, amount: 0, status: "manual" });
  return extendSubscription(user.id);
}
