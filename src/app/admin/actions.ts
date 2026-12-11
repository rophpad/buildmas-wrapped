"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { customWrapById, extendPass, isAdmin, publishCustomWrap, rejectCustomWrap, saveDefinition, setLinkListed, stopPass } from "@/lib/server/business";
import { BUSINESS_PASS } from "@/lib/pricing";
import { userForEmail } from "@/lib/server/session";
import { normalizeEmail, UUID } from "@/lib/server/validation";
import { sendCustomWrapEmail } from "@/lib/server/email";
import { createMagicLink } from "@/lib/server/magic-link";
import { accountUser, syncPayment } from "@/lib/server/payments";
import type { FormState } from "@/lib/server/validation";
import { definitionProblem, type QuizDefinition, type QuizStep, stepProblem } from "@/lib/wrap/quiz";
import { BANK_MAX_CHOICES, newQuestionKey } from "@/lib/wrap/bank";
import { addBankQuestion, bankQuestion, deleteBankQuestion, moveBankQuestion, setBankDefault, updateBankQuestion } from "@/lib/server/bank";
import { changeEmail, createUser, deleteUser, deleteWrap, giveCredits, removeCredits, renameBusiness, setLinkActiveAdmin, setWrapShared, userById } from "@/lib/server/admin";
import { formatPrice } from "@/lib/format";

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

/* ------------------------------------------------------------------ */
/* Accounts                                                             */
/* ------------------------------------------------------------------ */

/** A whole number between 1 and max from a form, or null. */
function count(raw: FormDataEntryValue | null, max: number) {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
}

/** Makes an account for an e-mail, with credits to start with if asked. Opens it once made. */
export async function createUserAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!(await admin())) return { error: "Réservé à l'équipe." };
  const email = normalizeEmail(formData.get("email"));
  if (!email) return { error: "Cet e-mail ne semble pas valide." };
  const user = await createUser(email);
  if (!user) return { error: "Un compte existe déjà avec cet e-mail." };
  const credits = formData.get("credits") ? count(formData.get("credits"), 10_000) : null;
  if (credits) await giveCredits(user.id, credits, Math.max(0, Math.round(Number(formData.get("amount")) || 0)));
  redirect(`/admin/utilisateurs/${user.id}`);
}

export async function changeEmailAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!(await admin())) return { error: "Réservé à l'équipe." };
  const user = await userById(String(formData.get("id") ?? ""));
  if (!user) return { error: "Compte introuvable." };
  const email = normalizeEmail(formData.get("email"));
  if (!email) return { error: "Cet e-mail ne semble pas valide." };
  if (email === user.email) return { success: "Rien n'a changé." };
  if (!(await changeEmail(user.id, email))) return { error: "Un autre compte a déjà cet e-mail." };
  refresh();
  return { success: `E-mail changé : ${email}.` };
}

/** Adds credits (with the money received, if any) or takes some back. Both go in the ledger as "Équipe". */
export async function creditsAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!(await admin())) return { error: "Réservé à l'équipe." };
  const user = await userById(String(formData.get("id") ?? ""));
  if (!user) return { error: "Compte introuvable." };
  const credits = count(formData.get("credits"), 10_000);
  if (!credits) return { error: "Indiquez un nombre de crédits entre 1 et 10 000." };
  if (formData.get("mode") === "remove") {
    const left = await removeCredits(user.id, credits);
    if (left === null) return { error: `Ce compte n'a que ${user.credits} crédit${user.credits > 1 ? "s" : ""}.` };
    refresh();
    return { success: `${credits} retiré${credits > 1 ? "s" : ""}. Solde : ${left}.` };
  }
  const amount = Math.max(0, Math.round(Number(formData.get("amount")) || 0));
  const balance = await giveCredits(user.id, credits, amount);
  refresh();
  return { success: `${credits} ajouté${credits > 1 ? "s" : ""}${amount ? ` (${formatPrice(amount)} reçus)` : ""}. Solde : ${balance}.` };
}

/** Deletes an account for good, with its wraps, payments, credits and Pro pass. Never the admin's own. */
export async function deleteUserAction(formData: FormData) {
  const me = await admin();
  const id = String(formData.get("id") ?? "");
  if (!me || !UUID.test(id) || id === me.id) return;
  await deleteUser(id);
  redirect("/admin/utilisateurs");
}

/** 30 days of Pro pass for this account, from its page. */
export async function givePassToUserAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !(await userById(id))) return;
  await extendPass(id, BUSINESS_PASS.days, null, "team");
  refresh();
}

export async function renameBusinessAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!(await admin())) return { error: "Réservé à l'équipe." };
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return { error: "Organisateur introuvable." };
  const name = String(formData.get("name") ?? "")
    .trim()
    .slice(0, 80);
  await renameBusiness(id, name);
  refresh();
  return { success: "Nom enregistré." };
}

/* ------------------------------------------------------------------ */
/* Payments, wraps, links                                               */
/* ------------------------------------------------------------------ */

/** Asks Chariow again about a payment: counted at once if the money arrived. */
export async function syncPaymentAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  try {
    await syncPayment(id);
  } catch (error) {
    console.error("Paiement non vérifié", id, error);
  }
  refresh();
}

/** Turns a wrap's share link off (or back on). */
export async function wrapShareAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  await setWrapShared(id, formData.get("shared") === "1");
  refresh();
}

export async function deleteWrapAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  await deleteWrap(id);
  refresh();
}

/** Turns any organiser's link on or off. */
export async function linkActiveAdminAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  await setLinkActiveAdmin(id, formData.get("active") === "1");
  refresh();
}

/* ------------------------------------------------------------------ */
/* Question bank                                                        */
/* ------------------------------------------------------------------ */

/** A bank question as typed in the editor: trimmed, with empty optional texts left out. */
function cleanStep(raw: FormDataEntryValue | null, key: string): QuizStep | string {
  let value: QuizStep;
  try {
    value = JSON.parse(typeof raw === "string" ? raw : "");
  } catch {
    return "La question n'a pas pu être lue.";
  }
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const step: QuizStep = {
    key,
    title: t(value?.title),
    head: t(value?.head),
    emoji: t(value?.emoji),
    layout: value?.layout,
    ...(t(value?.badge) ? { badge: t(value.badge) } : {}),
    ...(value?.open ? { open: { placeholder: t(value.open.placeholder), line: t(value.open.line) } } : {}),
    choices: (Array.isArray(value?.choices) ? value.choices : []).slice(0, BANK_MAX_CHOICES).map((c) => ({
      id: t(c?.id),
      label: t(c?.label),
      word: t(c?.word) || t(c?.label),
      line: t(c?.line),
      ...(t(c?.emoji) ? { emoji: t(c.emoji) } : {}),
      ...(t(c?.short) ? { short: t(c.short) } : {}),
    })),
  };
  if (!step.title) return "Écrivez la question.";
  if (!step.head) return "Écrivez le titre de la slide.";
  if (!step.emoji) return "Choisissez un emoji.";
  if (step.choices.some((c) => !c.label)) return "Une réponse est vide : remplissez-la ou retirez-la.";
  if (!step.choices.length && !step.open) return "Ajoutez des réponses, ou acceptez une réponse libre.";
  const problem = stepProblem(step);
  return problem ? `${problem} (vérifiez les longueurs : 120 caractères pour la question, 90 pour une réponse)` : step;
}

/** Adds a question to the bank, or saves one (its key, under which answers are counted, never changes). */
export async function saveBankQuestionAction(_state: FormState, formData: FormData): Promise<FormState> {
  if (!(await admin())) return { error: "Réservé à l'équipe." };
  const id = String(formData.get("id") ?? "");
  const existing = id ? await bankQuestion(id) : null;
  if (id && !existing) return { error: "Question introuvable." };
  const step = cleanStep(formData.get("step"), existing?.step.key ?? newQuestionKey());
  if (typeof step === "string") return { error: step };
  const inDefault = formData.get("inDefault") === "on";
  if (existing) await updateBankQuestion(existing.id, step, inDefault);
  else await addBankQuestion(step, inDefault);
  refresh();
  return { success: existing ? "Question enregistrée." : "Question ajoutée à la banque." };
}

export async function bankDefaultAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  await setBankDefault(id, formData.get("inDefault") === "1");
  refresh();
}

export async function bankMoveAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  await moveBankQuestion(id, formData.get("direction") === "up" ? -1 : 1);
  refresh();
}

export async function bankDeleteAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!(await admin()) || !UUID.test(id)) return;
  await deleteBankQuestion(id);
  refresh();
}
