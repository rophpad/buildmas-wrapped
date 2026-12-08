"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { CustomRequest } from "@/db/schema";
import { businessFor, createLink, customWrapOf, LINK_KINDS, passActive, requestCustomWrap, saveProfile, setLinkActive, setLinkListed } from "@/lib/server/business";
import { accountUser } from "@/lib/server/payments";
import { type FormState, UUID } from "@/lib/server/validation";
import { isHex } from "@/lib/wrap/quiz";

function text(formData: FormData, name: string, max: number) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** A photo URL from the upload (Cloudinary), or a small picture kept inline when uploads are off. */
function logo(value: string) {
  if (!value) return null;
  if (/^https:\/\/res\.cloudinary\.com\//.test(value)) return value;
  if (/^data:image\/(png|jpeg|webp);base64,/.test(value) && value.length < 400_000) return value;
  return null;
}

export async function saveProfileAction(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await accountUser();
  if (!user) return { error: "Connectez-vous d'abord." };
  const name = text(formData, "name", 40);
  if (!name) return { error: "Indiquez le nom de votre événement ou de votre marque." };
  await saveProfile(user.id, name, logo(text(formData, "logo", 400_000)));
  refresh();
  return { success: "Enregistré." };
}

export async function createLinkAction(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await accountUser();
  if (!user) return { error: "Connectez-vous d'abord." };
  const business = await businessFor(user.id);
  if (!passActive(business)) return { error: "Votre pass n'est pas actif." };
  if (!business?.name.trim()) return { error: "Indiquez d'abord le nom de votre événement, plus haut." };
  const title = text(formData, "title", 60);
  const kind = text(formData, "kind", 60);
  if (!title) return { error: "Donnez un nom à ce lien (par exemple : DevFest Lomé 2026)." };
  const custom = kind.startsWith("custom:") ? await customWrapOf(user.id, kind.slice(7)) : null;
  if (custom ? custom.status !== "published" : !LINK_KINDS.some((k) => k.kind === kind)) return { error: "Choisissez un Wrap." };
  await createLink(user.id, title, kind, formData.get("listed") === "on");
  refresh();
  return { success: "Lien créé." };
}

export async function toggleLinkAction(formData: FormData) {
  const user = await accountUser();
  const id = text(formData, "id", 40);
  if (!user || !UUID.test(id)) return;
  await setLinkActive(user.id, id, text(formData, "active", 5) === "1");
  refresh();
}

/** Puts a link in « À l'affiche », or takes it out. */
export async function listLinkAction(formData: FormData) {
  const user = await accountUser();
  const id = text(formData, "id", 40);
  if (!user || !UUID.test(id)) return;
  await setLinkListed(user.id, id, text(formData, "listed", 5) === "1");
  refresh();
}

/** The request form: up to six questions, each with up to five answers, or open to the user's own words. */
export async function requestCustomAction(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await accountUser();
  if (!user) return { error: "Connectez-vous d'abord." };
  if (!passActive(await businessFor(user.id))) return { error: "Votre pass n'est pas actif." };
  const event = text(formData, "event", 60);
  if (!event) return { error: "Indiquez le nom de l'événement." };
  const questions: CustomRequest["questions"] = [];
  for (let i = 0; i < 6; i++) {
    const title = text(formData, `q${i}`, 90);
    if (!title) continue;
    const answers = text(formData, `a${i}`, 600)
      .split("\n")
      .map((a) => a.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 5);
    const open = formData.get(`o${i}`) === "on";
    if (!answers.length && !open) return { error: `Question ${i + 1} : ajoutez des réponses, ou acceptez une réponse libre.` };
    questions.push({ title, answers, open });
  }
  if (questions.length < 3) return { error: "Ajoutez au moins trois questions." };
  const colors = [0, 1, 2, 3].map((i) => text(formData, `c${i}`, 7)).filter(isHex);
  if (colors.length < 4) return { error: "Choisissez quatre couleurs." };
  await requestCustomWrap(user.id, { event, questions, colors, logoUrl: logo(text(formData, "logo", 400_000)) ?? "", notes: text(formData, "notes", 800) });
  redirect("/pro/tableau?demande=1");
}
