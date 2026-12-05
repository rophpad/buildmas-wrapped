import { renderSentence, SENTENCES } from "@/content/sentences";
import type { ChatStats, PersonStats } from "@/lib/stats/compute";
import { body } from "./blocks";
import type { Element, Person, TextElement, WrapType } from "./types";

/*
 * What every slide of a WhatsApp wrap is built from, shared by its styles
 * (generate.ts for the WhatsApp look, rendezvous.ts, neon.ts).
 */

export type GenContext = {
  wrapId: string;
  type: WrapType;
  title: string;
  stats: ChatStats;
  people: Person[];
  year: string;
};

export type Built = { elements: Element[]; durationMs?: number } | null;
export type Builder = (ctx: GenContext) => Built;

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Stable "random" variant index for a sentence, seeded by the wrap. */
function seedIndex(ctx: GenContext, key: string) {
  return hash(ctx.wrapId + key) % (SENTENCES[key]?.length ?? 1);
}

export function nameOf(ctx: GenContext, id: string | null | undefined) {
  return ctx.people.find((p) => p.id === id)?.displayName ?? "Quelqu'un";
}

export function byDesc(people: PersonStats[], pick: (p: PersonStats) => number) {
  return [...people].sort((a, b) => pick(b) - pick(a));
}

export const isGroup = (ctx: GenContext) => ctx.type === "group";

export function pair(ctx: GenContext) {
  const [a, b] = ctx.people;
  return { a: a?.displayName ?? "A", b: b?.displayName ?? "B" };
}

/** The sentence at the bottom of a slide; the editor can cycle its variants. */
export function sentence(ctx: GenContext, key: string, vars: Record<string, string | number>, y = 1430, size = 54, fitH = 290): TextElement {
  const index = seedIndex(ctx, key);
  return { ...body(renderSentence(key, index, vars), y, size, fitH), sentence: { key, index, vars } };
}
