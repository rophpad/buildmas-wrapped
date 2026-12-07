"use server";

import { redirect } from "next/navigation";
import { devFallback } from "@/lib/server/dev";
import { sendLoginEmail } from "@/lib/server/email";
import { eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { db } from "@/lib/server/db";
import { consumeCode, consumeMagicLink, createLogin, safeRedirect, tooManyLogins } from "@/lib/server/magic-link";
import { signIn, signOut, userForEmail } from "@/lib/server/session";
import { type FormState, normalizeEmail } from "@/lib/server/validation";

/**
 * E-mail sign-in, no password: a 6-digit code (and a link) proves the address
 * belongs to them. The form then asks for the code.
 */
export async function requestLink(_state: FormState, formData: FormData): Promise<FormState> {
  const email = normalizeEmail(formData.get("email"));
  if (!email) return { error: "Indiquez une adresse e-mail valide." };
  const next = formData.get("suite");
  try {
    const user = await userForEmail(email);
    if (await tooManyLogins(user.id)) return { error: "Trop de demandes pour cette adresse. Réessayez dans une demi-heure, ou utilisez le dernier code reçu.", email };
    const { url, code } = await createLogin(user.id, safeRedirect(typeof next === "string" ? next : null));
    await sendLoginEmail(email, url, code);
    const dev = devFallback.email();
    return { success: `Code envoyé à ${email}.`, email, devLink: dev ? url : undefined, devCode: dev ? code : undefined };
  } catch (error) {
    console.error("Connexion impossible", error);
    return { error: "Une erreur est survenue. Réessayez dans un instant." };
  }
}

/** The code from the e-mail, typed on the page where sign-in started. */
export async function verifyCode(state: FormState, formData: FormData): Promise<FormState> {
  const email = normalizeEmail(formData.get("email"));
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");
  if (!email) return { error: "Indiquez une adresse e-mail valide." };
  if (code.length !== 6) return { ...state, error: "Le code a 6 chiffres." };
  const [user] = await db().select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  const login = user ? await consumeCode(user.id, code) : null;
  if (!login) return { ...state, success: undefined, error: "Ce code ne marche pas : vérifiez-le, ou demandez-en un nouveau." };
  await signIn(login.userId);
  redirect(login.redirectTo);
}

/** Uses the link on a button press, so email scanners can't use it up. */
export async function confirmLogin(formData: FormData) {
  const token = formData.get("token");
  const link = typeof token === "string" ? await consumeMagicLink(token) : null;
  if (!link) redirect("/connexion?erreur=lien");
  await signIn(link.userId);
  redirect(link.redirectTo);
}

export async function logout() {
  await signOut();
  redirect("/");
}
