"use server";

import { refresh } from "next/cache";
import { customWrapById, extendPass, isAdmin, publishCustomWrap, rejectCustomWrap, saveDefinition, setLinkListed, stopPass } from "@/lib/server/business";
import { BUSINESS_PASS } from "@/lib/pricing";
import { userForEmail } from "@/lib/server/session";
import { normalizeEmail, UUID } from "@/lib/server/validation";
import { sendCustomWrapEmail } from "@/lib/server/email";
import { createMagicLink } from "@/lib/server/magic-link";
import { accountUser } from "@/lib/server/payments";
import type { FormState } from "@/lib/server/validation";
import { definitionProblem, type QuizDefinition } from "@/lib/wrap/quiz";

async function admin() {
  const user = await accountUser();
  return isAdmin(user) ? user : null;
}

function parse(raw: FormDataEntryValue | null): QuizDefinition | string {
  try {
    const value = JSON.parse(typeof raw === "string" ? raw : "");
    return definitionProblem(value) ?? (value as QuizDefinition);
  } catch {
    return "Le JSON n'est pas valide.";
  }
}

/** Saves the quiz being prepared (Enregistrer) or publishes it to the business (Publier). */
export async function saveCustomAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!(await admin())) return { error: "Réservé à l'équipe." };
  const id = String(formData.get("id") ?? "");
  const found = await customWrapById(id);
  if (!found) return { error: "Demande introuvable." };
  const definition = parse(formData.get("definition"));
  if (typeof definition === "string") return { error: definition };
  if (definition.id !== id) return { error: "id doit rester celui de la demande." };
  if (formData.get("intent") !== "publish") {
    await saveDefinition(id, definition);
    refresh();
    return { success: "Enregistré." };
  }
  await publishCustomWrap(id, definition);
  try {
    await sendCustomWrapEmail(found.email, await createMagicLink(found.wrap.ownerId, "/pro/tableau"), definition.title, true);
  } catch (error) {
    console.error("E-mail de Wrap sur mesure non envoyé", error);
  }
  refresh();
  return { success: "Publié : la marque peut créer un lien vers ce Wrap." };
}

export async function rejectCustomAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!(await admin())) return { error: "Réservé à l'équipe." };
  const id = String(formData.get("id") ?? "");
  const found = await customWrapById(id);
  if (!found) return { error: "Demande introuvable." };
  const reply = String(formData.get("reply") ?? "")
    .trim()
    .slice(0, 400);
  await rejectCustomWrap(id, reply);
  try {
    await sendCustomWrapEmail(found.email, await createMagicLink(found.wrap.ownerId, "/pro/tableau"), found.wrap.request.event, false, reply);
  } catch (error) {
    console.error("E-mail de Wrap sur mesure non envoyé", error);
  }
  refresh();
  return { success: "Refusé." };
}

/** Gives an organiser 30 days of pass (paid outside Chariow, or offered). Kept in the ledger as given by the team. */
export async function givePassAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!(await admin())) return { error: "Réservé à l'équipe." };
  const email = normalizeEmail(formData.get("email"));
  if (!email) return { error: "Indiquez l'e-mail de l'organisateur." };
  const user = await userForEmail(email);
  const until = await extendPass(user.id, BUSINESS_PASS.days, null, "team");
  refresh();
  return { success: `${email} : pass actif jusqu'au ${until.toLocaleDateString("fr-FR")}.` };
}

/** Stops an organiser's pass now: its links and its events in « À l'affiche » close at once. */
export async function stopPassAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  await stopPass(id);
  refresh();
}

/** Takes a link out of « À l'affiche » (or puts it back), whoever its organiser. */
export async function listLinkAdminAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  await setLinkListed(null, id, formData.get("listed") === "1");
  refresh();
}
