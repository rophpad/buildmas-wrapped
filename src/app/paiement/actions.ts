"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ChariowError } from "@/lib/server/chariow";
import { BUSINESS_PASS, findProduct } from "@/lib/pricing";
import { PHONE_COUNTRIES } from "@/lib/server/config";
import { insidePath } from "@/lib/server/magic-link";
import { createCheckout } from "@/lib/server/payments";
import { getSession } from "@/lib/server/session";
import { type FormState, normalizeEmail, UUID } from "@/lib/server/validation";
import { canEditWrap, findWrap } from "@/lib/server/wraps";

function text(formData: FormData, name: string, max: number) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function startCheckout(_state: FormState, formData: FormData): Promise<FormState> {
  const wrapId = text(formData, "wrapId", 40);
  const pack = findProduct(text(formData, "pack", 20));
  // A create page to go back to once the credits are there.
  const back = insidePath(text(formData, "suite", 80));
  const email = normalizeEmail(formData.get("email"));
  const firstName = text(formData, "firstName", 50);
  const lastName = text(formData, "lastName", 50);
  const countryCode = text(formData, "country", 2).toUpperCase();
  const phoneNumber = text(formData, "phone", 30).replace(/\D/g, "");
  const discountCode = text(formData, "promoCode", 100).replace(/\s/g, "");

  if (wrapId && !UUID.test(wrapId)) return { error: "Wrap introuvable. Revenez à l'éditeur et réessayez." };
  if (!pack) return { error: "Choisissez un pack de crédits." };
  if (pack.key === BUSINESS_PASS.key && wrapId) return { error: "Demande invalide." };
  if (!firstName || !lastName) return { error: "Indiquez votre prénom et votre nom." };
  if (!email) return { error: "Indiquez une adresse e-mail valide." };
  if (!PHONE_COUNTRIES.some((c) => c.code === countryCode)) return { error: "Choisissez le pays de votre numéro." };
  if (phoneNumber.length < 6 || phoneNumber.length > 15) return { error: "Indiquez un numéro valide, sans l'indicatif du pays." };

  if (wrapId) {
    const wrap = await findWrap(wrapId);
    if (!wrap || !(await canEditWrap(wrap))) return { error: "Ce Wrap n'est pas accessible depuis ce navigateur." };
  }

  const list = await headers();
  const customerIp = list.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;

  let destination: string;
  try {
    const outcome = await createCheckout({ pack, wrapId: wrapId || undefined, email, firstName, lastName, phone: { number: phoneNumber, countryCode }, customerIp, discountCode });
    if (outcome.kind === "missing") return { error: "Wrap introuvable." };
    if (outcome.kind === "other_account") return { error: "Ce Wrap appartient à un autre compte. Connectez-vous avec la bonne adresse." };
    if (outcome.kind === "already_purchased") return { error: "Le paiement n'a pas pu démarrer pour cette adresse. Écrivez-nous pour finaliser votre achat." };
    // The e-mail typed here proves nothing: only a browser already signed in to
    // that account goes on with the credits. Anyone else opens the link e-mailed to it.
    const session = await getSession();
    const mine = session.userId === outcome.userId;
    if (outcome.kind === "paid") {
      destination = !mine ? `/paiement/recu?p=${outcome.paymentId}` : wrapId ? `/editeur/${wrapId}?paye=1` : (back ?? "/mes-wraps");
    } else {
      if (back && !wrapId) session.checkoutReturn = back;
      else delete session.checkoutReturn;
      await session.save();
      destination = outcome.url;
    }
  } catch (error) {
    console.error("Création du paiement impossible", error);
    if (discountCode && error instanceof ChariowError && (error.status === 404 || error.status === 400)) {
      return { error: "Ce code promo n'est pas valable. Vérifiez-le ou retirez-le." };
    }
    if (error instanceof ChariowError && error.status === 422) {
      const fields = Object.keys(error.fieldErrors).join(" ");
      if (fields.includes("phone")) return { error: "Ce numéro de téléphone n'est pas accepté." };
      if (fields.includes("email")) return { error: "Cette adresse e-mail n'est pas acceptée." };
    }
    return { error: "Le paiement n'a pas pu démarrer. Réessayez dans un instant." };
  }
  redirect(destination);
}
