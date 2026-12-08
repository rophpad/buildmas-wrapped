import { computeStats } from "@/lib/stats/compute";
import { parseChat } from "@/lib/whatsapp/parse";
import { generateBasketWrap } from "@/lib/wrap/basket";
import { generateWrap } from "@/lib/wrap/generate";
import { generateManualWrap } from "@/lib/wrap/manual";
import type { Person, Wrap } from "@/lib/wrap/types";
import { generateVibeWrap } from "@/lib/wrap/vibe";
import { type ChatPlan, makeChat } from "./chats";
import { COUPLE_CHAT, GROUP_CHAT, GROUP_NAME } from "./chat-plans";
import { githubAi, githubDuel, githubRepo, githubSolo } from "./github-demos";
import { AI_TIMELINE, BASKET, BUSINESS, COUPLE, CUSTOM, ORGANISATION, SOLO, VIBE } from "./forms";

export type Demo = { id: string; build: (log: (line: string) => void) => Promise<Wrap> };

const id = (name: string) => `demo-${name}`;

/** A made-up export, read by the real parser and counted by the real statistics. */
function fromChat(plan: ChatPlan, input: { id: string; type: "couple" | "group"; title: string; style?: string }, log: (line: string) => void): Wrap {
  const text = makeChat(plan);
  const chat = parseChat(text);
  log(`${input.id}: ${chat.messages.length} messages, ${chat.senders.length} people`);
  const people: Person[] = plan.members.map((m, i) => ({ id: `p${i}`, displayName: m.name }));
  const mapping = chat.senders.map((name) => {
    const index = plan.members.findIndex((m) => m.name === name);
    return index < 0 ? null : `p${index}`;
  });
  const stats = computeStats(chat, { mapping, period: { from: "2026-01-01", to: "2026-12-31" } });
  return generateWrap({ id: input.id, type: input.type, title: input.title, stats, people, style: input.style });
}

export const DEMOS: Demo[] = [
  { id: "github-solo", build: githubSolo },
  { id: "github-ia", build: githubAi },
  { id: "github-duel", build: githubDuel },
  { id: "github-depot", build: githubRepo },
  { id: "couple", build: async (log) => fromChat(COUPLE_CHAT, { id: id("couple"), type: "couple", title: `${COUPLE_CHAT.members[0].name} & ${COUPLE_CHAT.members[1].name}`, style: "whatsapp" }, log) },
  { id: "groupe", build: async (log) => fromChat(GROUP_CHAT, { id: id("group"), type: "group", title: GROUP_NAME }, log) },
  { id: "vibe-coder", build: async () => generateVibeWrap({ id: id("vibe"), values: VIBE }) },
  { id: "basketteur", build: async () => generateBasketWrap({ id: id("basket"), values: BASKET }) },
  { id: "mon-annee", build: async () => generateManualWrap({ id: id("solo"), kind: "solo", values: SOLO }) },
  { id: "sur-mesure", build: async () => generateManualWrap({ id: id("custom"), kind: "custom", values: CUSTOM }) },
  { id: "entreprise", build: async () => generateManualWrap({ id: id("business"), kind: "business", values: BUSINESS }) },
  { id: "notre-annee", build: async () => generateManualWrap({ id: id("couple-manual"), kind: "couple_manual", values: COUPLE }) },
  { id: "organisation", build: async () => generateManualWrap({ id: id("organisation"), kind: "organisation", values: ORGANISATION }) },
  // Marketing, not a type of its own: a "Sur mesure" wrap in the Cyborg style.
  { id: "ia-2019-2027", build: async () => generateManualWrap({ id: id("ia-2019-2027"), kind: "custom", values: AI_TIMELINE, themeId: "cyborg" }) },
];
