"use client";

import { renderSlidePng } from "@/components/slide/export";
import type { Wrap } from "@/lib/wrap/types";
import { chat, endCard, hook, lockScreen, type Pov, reveal } from "./engine";

/** A wrap saved by the demo lab (marketing/demos/<id>/wrap.json). */
async function wrapOf(id: string): Promise<Wrap> {
  const response = await fetch(`/api/demo-lab?path=${id}/wrap.json`);
  if (!response.ok) throw new Error(`Wrap ${id} introuvable : générez-le d'abord dans /demo-lab`);
  return response.json();
}

/** One slide of a wrap, full size: the `nth` one built from this template. */
async function slideOf(wrap: Wrap, templateId: string, nth = 0) {
  const slide = wrap.slides.filter((s) => !s.hidden && s.templateId === templateId)[nth];
  if (!slide) throw new Error(`${wrap.title} : pas de slide ${templateId}`);
  return createImageBitmap(await renderSlidePng(wrap, slide, "credit"));
}

async function endCovers() {
  return Promise.all(
    ["couple", "github-solo", "basketteur"].map(async (id) => {
      const wrap = await wrapOf(id);
      return slideOf(wrap, wrap.slides[0].templateId);
    }),
  );
}

export type PovScript = { id: string; title: string; build: () => Promise<Pov> };

export const POVS: PovScript[] = [
  {
    id: "pov-groupe",
    title: "POV : tu envoies le Wrap dans le groupe",
    build: async () => {
      const group = await wrapOf("groupe");
      const [backdrop, ranking, awards, covers] = await Promise.all([slideOf(group, "cover/photo"), slideOf(group, "ranking/list"), slideOf(group, "awards/cards"), endCovers()]);
      const header = { title: "Les Builders du 229 🇧🇯", subtitle: "Anicet, Dossou, Fifamè, Kossi, Prisca, Toi…", avatar: "B", avatarColor: "#1FA855", clock: "23:47" };
      return {
        duration: 13.4,
        music: "fete",
        coverAt: 1.9,
        scenes: [
          { from: 0, to: 2.4, draw: hook("tu envoies le Wrap 2026 dans le groupe", backdrop) },
          {
            from: 2.4,
            to: 5.0,
            draw: chat({
              ...header,
              messages: [
                { at: 0.2, side: "out", text: "Le Wrap 2026 du groupe est tombé 👀", time: "23:47" },
                { at: 1.1, side: "in", name: "Kossi", nameColor: "#E5372B", text: "ENVOIE 🔥🔥🔥", time: "23:47", typing: 0.5 },
                { at: 1.9, side: "in", name: "Fifamè", nameColor: "#8E44AD", text: "Oh non… on va voir les chiffres 😭", time: "23:48", typing: 0.5 },
              ],
            }),
          },
          { from: 5.0, to: 7.2, draw: reveal(ranking, { sticker: "Le classement 👀" }) },
          { from: 7.2, to: 9.4, draw: reveal(awards, { sticker: "Les Wrap Awards 🏆", stickerColor: "#FFD43B", stickerInk: "#151334" }) },
          {
            from: 9.4,
            to: 11.6,
            draw: chat({
              ...header,
              clock: "23:49",
              messages: [
                { at: 0.2, side: "in", name: "Kossi", nameColor: "#E5372B", text: "C'EST FAUX 💀 7 052 c'est pas moi", time: "23:49" },
                { at: 0.9, side: "in", name: "Dossou", nameColor: "#0E7490", text: "451 messages ?? Je lis tout pourtant 👀", time: "23:49", typing: 0.4 },
                { at: 1.6, side: "in", name: "Anicet", nameColor: "#B45309", voice: "0:42", time: "23:50", typing: 0.4 },
              ],
            }),
          },
          { from: 11.6, to: 13.4, draw: endCard(covers) },
        ],
      };
    },
  },
  {
    id: "pov-couple",
    title: "POV : elle dit que tu réponds jamais vite",
    build: async () => {
      const couple = await wrapOf("couple");
      const [backdrop, speed, love, covers] = await Promise.all([slideOf(couple, "cover/photo"), slideOf(couple, "reply_speed/cards"), slideOf(couple, "love/big"), endCovers()]);
      const header = { title: "Nadège ❤️", subtitle: "en ligne", avatar: "N", avatarColor: "#E86A92", clock: "22:14" };
      return {
        duration: 13.6,
        music: "elan",
        coverAt: 1.9,
        scenes: [
          { from: 0, to: 2.4, draw: hook("elle dit que c'est toi qui réponds jamais vite", backdrop) },
          {
            from: 2.4,
            to: 4.8,
            draw: chat({
              ...header,
              messages: [
                { at: 0.2, side: "in", text: "Tu réponds JAMAIS vite 🙄", time: "22:14" },
                { at: 1.1, side: "out", text: "Moi ? On vérifie dans le Wrap 😌", time: "22:14" },
              ],
            }),
          },
          { from: 4.8, to: 7.2, draw: reveal(speed, { sticker: "Le Wrap ne ment pas 📊" }) },
          {
            from: 7.2,
            to: 9.6,
            draw: chat({
              ...header,
              clock: "22:16",
              messages: [
                { at: 0.9, side: "in", text: "On supprime ce Wrap.", time: "22:16", typing: 0.8 },
                { at: 1.6, side: "out", text: "Attends, regarde la suite ❤️", time: "22:16" },
              ],
            }),
          },
          { from: 9.6, to: 11.8, draw: reveal(love, { sticker: "12 488 mots doux 🥹", stickerColor: "#E86A92" }) },
          { from: 11.8, to: 13.6, draw: endCard(covers) },
        ],
      };
    },
  },
  {
    id: "pov-vibe-coding",
    title: "POV : 2 h du matin, le bilan de tes side projects",
    build: async () => {
      const vibe = await wrapOf("vibe-coder");
      const [backdrop, graveyard, profile, receipt, covers] = await Promise.all([
        slideOf(vibe, "vibe/cover"),
        slideOf(vibe, "vibe/graveyard"),
        slideOf(vibe, "vibe/profile"),
        slideOf(vibe, "vibe/receipt"),
        endCovers(),
      ]);
      return {
        duration: 13.8,
        music: "lofi",
        coverAt: 2.1,
        scenes: [
          { from: 0, to: 2.6, draw: hook("2 h du matin, tu fais le bilan de tes side projects", backdrop, "@rophpad") },
          {
            from: 2.6,
            to: 5.6,
            draw: lockScreen("02:47", "samedi 6 décembre", [
              { at: 0.15, icon: "🔥", iconColor: "#E5372B", app: "Prod", title: "Erreur 500", text: "Ta prod est tombée. Encore." },
              { at: 0.75, icon: "🌐", iconColor: "#3B82F6", app: "Domaines", title: "Ton domaine expire dans 3 jours", text: "Le projet, lui, n'a jamais existé." },
              { at: 1.35, icon: "🧾", iconColor: "#F59E0B", app: "Facture", title: "Ta facture d'IA est arrivée", text: "Plus chère que ton loyer." },
              { at: 1.95, icon: "💡", iconColor: "#8B5CF6", app: "Cerveau", title: "Nouvelle idée de projet !", text: "Tu n'as pas fini les autres." },
            ]),
          },
          { from: 5.6, to: 7.8, draw: reveal(graveyard, { sticker: "Le cimetière 🪦" }) },
          { from: 7.8, to: 10.0, draw: reveal(profile, { sticker: "Le diagnostic 🩺", stickerColor: "#5B4BFF" }) },
          { from: 10.0, to: 12.0, draw: reveal(receipt, { sticker: "L'addition 🧾", stickerColor: "#FFD43B", stickerInk: "#151334" }) },
          { from: 12.0, to: 13.8, draw: endCard(covers) },
        ],
      };
    },
  },
];
