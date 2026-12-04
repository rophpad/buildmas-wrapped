"use server";

import { redirect } from "next/navigation";
import { devFallback } from "@/lib/server/dev";
import { sendLoginEmail } from "@/lib/server/email";
import { consumeMagicLink, createMagicLink, safeRedirect } from "@/lib/server/magic-link";
import { signIn, signOut, userForEmail } from "@/lib/server/session";
import { type FormState, normalizeEmail } from "@/lib/server/validation";

/** Email-only sign-in: the link proves the address belongs to them. */
export async function requestLink(_state: FormState, formData: FormData): Promise<FormState> {
  const email = normalizeEmail(formData.get("email"));
  if (!email) return { error: "Indiquez une adresse e-mail valide." };
  const next = formData.get("suite");
  try {
    const user = await userForEmail(email);
    const url = await createMagicLink(user.id, safeRedirect(typeof next === "string" ? next : null));
    await sendLoginEmail(email, url);
    return { success: `C'est envoyé ! Ouvrez le lien reçu à ${email}.`, devLink: devFallback.email() ? url : undefined };
  } catch (error) {
    console.error("Connexion impossible", error);
    return { error: "Une erreur est survenue. Réessayez dans un instant." };
  }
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
