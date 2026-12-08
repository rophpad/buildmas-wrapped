import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, inArray, isNull, lt, notInArray, sql } from "drizzle-orm";
import { payments, users, wraps } from "@/db/schema";
import { BUSINESS_PASS, LEGACY_SUBSCRIPTION, type Product } from "@/lib/pricing";
import { extendPass, paidStretchesToCheck, revokePassPayment } from "./business";
import { getSale, initCheckout, isPaidStatus } from "./chariow";
import { appUrl, requireEnv } from "./config";
import { addCredits } from "./credits";
import { db } from "./db";
import { DEV_SALE_PREFIX, devFallback } from "./dev";
import { sendCreditsEmail, sendPassEmail } from "./email";
import { createMagicLink } from "./magic-link";
import { currentUser, userForEmail } from "./session";
import { UUID } from "./validation";
import { findWrap } from "./wraps";

export type CheckoutDetails = {
  /** A credit pack, or the Pro pass. */
  pack: Product;
  /** The wrap being exported, if the payment started from the editor: the buyer is sent back to it. */
  wrapId?: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: { number: string; countryCode: string };
  customerIp?: string;
  discountCode?: string;
};

export type CheckoutOutcome =
  | { kind: "paid"; userId: string; paymentId: string }
  | { kind: "redirect"; userId: string; url: string }
  | { kind: "missing" }
  | { kind: "other_account" }
  | { kind: "already_purchased" };

/** Statuses of a payment that has already been counted. */
const DONE = ["completed", "manual"];

export function returnUrl(paymentId: string) {
  return appUrl(`/paiement/retour?p=${encodeURIComponent(paymentId)}`);
}

/** Counts a payment once: adds its credits, attaches the wrap, e-mails a link back. */
async function complete(paymentId: string) {
  const [payment] = await db()
    .update(payments)
    .set({ status: "completed", updatedAt: new Date() })
    .where(and(eq(payments.id, paymentId), notInArray(payments.status, DONE)))
    .returning();
  if (!payment) return; // Already counted (webhook and return page can both arrive).
  if (payment.wrapId) await db().update(wraps).set({ userId: payment.userId }).where(and(eq(wraps.id, payment.wrapId), isNull(wraps.userId)));
  if (payment.product === LEGACY_SUBSCRIPTION.key) {
    // A subscription payment started before credits existed: it still gets its month.
    await db()
      .update(users)
      .set({ subscribedUntil: sql`greatest(coalesce(${users.subscribedUntil}, now()), now()) + make_interval(days => ${LEGACY_SUBSCRIPTION.days}::int)` })
      .where(eq(users.id, payment.userId));
    return;
  }
  if (payment.product === BUSINESS_PASS.key) {
    // The Pro pass: 30 more days, from today or from the end of the pass still running.
    const until = await extendPass(payment.userId, BUSINESS_PASS.days, payment.id);
    try {
      const [user] = await db().select().from(users).where(eq(users.id, payment.userId)).limit(1);
      if (user) await sendPassEmail(user.email, await createMagicLink(user.id, "/pro/tableau"), until);
    } catch (error) {
      console.error("E-mail du pass non envoyé", error);
    }
    return;
  }
  if (payment.credits <= 0) return console.error("Paiement sans crédits à ajouter", payment.id);
  const balance = await addCredits(payment.userId, payment.credits, "pack", payment.id);
  try {
    // A link back to the editor (paid from another device, closed tab…).
    const [user] = await db().select().from(users).where(eq(users.id, payment.userId)).limit(1);
    if (!user) return;
    const link = await createMagicLink(user.id, payment.wrapId ? `/editeur/${payment.wrapId}?paye=1` : "/mes-wraps");
    await sendCreditsEmail(user.email, link, payment.credits, balance);
  } catch (error) {
    console.error("E-mail de confirmation non envoyé", error);
  }
}

/** Starts a Chariow sale of one credit pack for the buyer's account. */
export async function createCheckout(details: CheckoutDetails): Promise<CheckoutOutcome> {
  const wrap = details.wrapId ? await findWrap(details.wrapId) : null;
  if (details.wrapId && !wrap) return { kind: "missing" };
  const { pack } = details;
  const user = await userForEmail(details.email);
  if (wrap?.userId && wrap.userId !== user.id) return { kind: "other_account" };

  const paymentId = randomUUID();
  const row = { id: paymentId, wrapId: wrap?.id ?? null, userId: user.id, product: pack.key, amount: pack.amount, credits: pack.credits };

  if (devFallback.chariow()) {
    // Development without Chariow: the payment succeeds at once.
    await db()
      .insert(payments)
      .values({ ...row, chariowSaleId: `${DEV_SALE_PREFIX}${randomBytes(6).toString("hex")}` });
    await complete(paymentId);
    return { kind: "paid", userId: user.id, paymentId };
  }

  const checkout = await initCheckout({
    productId: requireEnv(pack.env),
    email: details.email,
    firstName: details.firstName,
    lastName: details.lastName,
    phone: details.phone,
    redirectUrl: returnUrl(paymentId),
    discountCode: details.discountCode,
    customerIp: details.customerIp,
    metadata: { payment_id: paymentId, user_id: user.id, pack: pack.key },
  });

  // Only happens when the Chariow product does not allow repeat purchases.
  if (checkout.step === "already_purchased") return { kind: "already_purchased" };

  await db()
    .insert(payments)
    .values({ ...row, chariowSaleId: checkout.saleId });

  if (checkout.step === "completed") {
    await complete(paymentId);
    return { kind: "paid", userId: user.id, paymentId };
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

/** Statuses of a sale that may still be paid: Chariow reopens a failed or abandoned one when the money arrives late. */
const OPEN = ["pending", "initiated", "awaiting_payment", "failed", "abandoned"];
/** How long after it starts a payment is still looked for. */
const SETTLE_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
/** At most one look at Chariow per payment in this time. */
const SETTLE_EVERY_MS = 20 * 1000;

/**
 * Counts this account's payments that Chariow received but nobody told us
 * about: the buyer was not sent back to the site and no Pulse arrived. One
 * small query when there is none. True if credits were added.
 */
export async function settlePending(userId: string) {
  const now = Date.now();
  const open = await db()
    .select({ id: payments.id })
    .from(payments)
    .where(
      and(
        eq(payments.userId, userId),
        inArray(payments.status, OPEN),
        gt(payments.createdAt, new Date(now - SETTLE_WINDOW_MS)),
        lt(payments.updatedAt, new Date(now - SETTLE_EVERY_MS)),
      ),
    )
    .limit(5);
  let added = false;
  for (const { id } of open) {
    try {
      const result = await syncPayment(id);
      if (result?.paid) added = true;
      // A sale Chariow still has as before: wait before asking again.
      else await db().update(payments).set({ updatedAt: new Date() }).where(eq(payments.id, id));
    } catch (error) {
      console.error("Vérification du paiement impossible", id, error);
    }
  }
  return added;
}

/** The signed-in account, with any payment Chariow received since counted. */
export async function accountUser() {
  const user = await currentUser();
  if (!user || !(await settlePending(user.id))) return user;
  return currentUser();
}

/** Pulse about a sale: finds the payment by sale id (or the payment id in metadata) and re-reads it. */
export async function handleSale(saleId?: string, paymentId?: string) {
  const [bySale] = saleId ? await db().select({ id: payments.id }).from(payments).where(eq(payments.chariowSaleId, saleId)).limit(1) : [];
  const target = bySale?.id ?? paymentId;
  if (target) await syncPayment(target);
}

/** Admin or direct sale (paid by WhatsApp, cash…): adds credits to an account by hand. */
export async function grantCredits(email: string, credits: number) {
  const user = await userForEmail(email);
  const [payment] = await db().insert(payments).values({ userId: user.id, product: "manual", amount: 0, credits, status: "manual" }).returning({ id: payments.id });
  return addCredits(user.id, credits, "manual", payment.id);
}

/**
 * Re-reads, on Chariow, every sale that paid for a stretch of Pro pass still
 * running or to come. A sale whose access the store took back (after a
 * refund, for example) stops its stretch: the business's links and its place
 * in « À l'affiche » close. Chariow sends no Pulse for that, so the daily cron
 * asks. Returns how many stretches stopped.
 */
export async function checkPassSales() {
  let stopped = 0;
  for (const { paymentId, saleId } of await paidStretchesToCheck()) {
    if (!paymentId || !saleId || saleId.startsWith(DEV_SALE_PREFIX)) continue;
    try {
      const sale = await getSale(saleId);
      if (sale.is_access_revoked === true && (await revokePassPayment(paymentId))) stopped++;
    } catch (error) {
      console.error("Vente du pass non vérifiée", saleId, error);
    }
  }
  return stopped;
}
