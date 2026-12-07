import type { ChatStats, Counted } from "@/lib/stats/compute";
import type { Theme } from "./themes";

export const CANVAS_W = 1080;
export const CANVAS_H = 1920;

export type WrapType = "couple" | "group" | "couple_manual" | "business" | "organisation" | "solo" | "custom" | "github" | "basket" | "vibe" | "devfest" | "quiz";

export type FontKey = "outfit" | "unbounded" | "fredoka" | "anton" | "bricolage" | "caveat" | "playfair" | "archivo" | "inter" | "mono" | "antonio" | "bowlby" | "onest" | "dosis";

/**
 * Colors are either a hex value or a theme token ("$ink", "$bg", "$accent",
 * "$accentInk", "$card", "$cardInk", "$c1".."$c4"). Tokens follow the theme, so
 * one tap on another theme restyles the whole wrap. Fonts work the same way
 * with "$display" and "$body".
 */
export type ColorValue = string;
export type FontValue = FontKey | "$display" | "$body";

type Base = {
  id: string;
  x: number;
  y: number;
  rotation: number;
  /** Locked elements can't be selected or moved (template backgrounds). */
  locked?: boolean;
  /** 0 to 1; fully opaque when left out. */
  opacity?: number;
};

export type Sentence = { key: string; index: number; vars: Record<string, string | number> };

export type TextElement = Base & {
  kind: "text";
  w: number;
  text: string;
  font: FontValue;
  size: number;
  color: ColorValue;
  align: "left" | "center" | "right";
  lineHeight?: number;
  letterSpacing?: number;
  uppercase?: boolean;
  /** Flat box behind the text (a pill, or a chat bubble in the WhatsApp style). */
  bg?: ColorValue | null;
  padding?: number;
  /** Corner radius of the box; a pill when left out. */
  radius?: number;
  /** Draws the box like a sticker: a line around it and a hard shadow, in this colour. */
  outline?: ColorValue | null;
  /** Chat styles draw the box as a message bubble: received ("in") or sent ("out"). */
  bubble?: "in" | "out";
  /** Shrinks the text until it is no taller than this (keeps layouts tidy with any font). */
  fitH?: number;
  /** Keeps the text on one line, shrinking it to the width. */
  oneLine?: boolean;
  weight?: "normal" | "bold";
  /** A soft halo of this colour around the letters (or around the box, when there is one). */
  glow?: ColorValue | null;
  /** A text built from a template sentence can cycle variants ("Une autre phrase"). */
  sentence?: Sentence;
};

export type ImageElement = Base & {
  kind: "image";
  w: number;
  h: number;
  /** Empty: a "add a photo" placeholder in the editor, hidden on exports. */
  url: string;
  mask?: "circle" | "rounded" | "arch" | "blob" | null;
  border?: ColorValue | null;
};

export type StickerElement = Base & {
  kind: "sticker";
  w: number;
  stickerId: string;
  color?: ColorValue;
};

export type ShapeElement = Base & {
  kind: "shape";
  shape: "rect" | "circle" | "arch" | "blob";
  w: number;
  h: number;
  fill: ColorValue;
  stroke?: ColorValue | null;
  radius?: number;
  /** A second colour: the fill fades from `fill` (top left) to this one (bottom right). */
  fill2?: ColorValue | null;
  /** A soft halo of this colour around the shape. */
  glow?: ColorValue | null;
  /** Kept for older drafts; shapes are flat now. */
  shadow?: boolean;
  /** Chat styles draw the card as a message bubble. */
  bubble?: "in" | "out";
};

/** "heatmap" draws a year of days (labels "YYYY-MM-DD") as twelve small month calendars. */
export type ChartKind = "bar" | "hours" | "ranking" | "emoji-cloud" | "split" | "heatmap";

export type ChartElement = Base & {
  kind: "chart";
  w: number;
  h: number;
  chart: ChartKind;
  /** Key in Wrap.data. */
  statKey: string;
  colors: ColorValue[];
};

export type Element = TextElement | ImageElement | StickerElement | ShapeElement | ChartElement;

export type BackgroundPattern = "none" | "dots" | "rays" | "lines" | "snow" | "wax" | "grid" | "waves" | "chat" | "blobs" | "confetti" | "cells" | "glow";

export type Slide = {
  id: string;
  templateId: string;
  hidden: boolean;
  durationMs: number;
  /** Which color set of the theme this slide uses. */
  swatch: number;
  /** With a photo (`imageUrl`), the slide is darkened a little and its "$ink" texts are drawn white. */
  background: { color: ColorValue; imageUrl?: string; pattern?: BackgroundPattern };
  elements: Element[];
};

/** Gift page shown before the slides of a shared wrap. */
export type Gift = { to: string; from: string; message: string; revealAt: string };

export type Person = { id: string; displayName: string; pronoun?: "il" | "elle" | null };

/** A number ready to drop onto a slide from the Stats panel. */
export type Fact = { key: string; label: string; value: string; emoji?: string };

export type Wrap = {
  version: 1;
  id: string;
  type: WrapType;
  title: string;
  themeId: string;
  /** The design its slides were laid out in (see styles.ts); its type's first style when left out. */
  style?: string;
  period: { from: string; to: string };
  people: Person[];
  /** Computed numbers only: never message text (except top words kept on slides). */
  stats: ChatStats | null;
  /** Series used by charts, with names already resolved. */
  data: Record<string, Counted[]>;
  facts: Fact[];
  slides: Slide[];
  /** A wrap made for an event in its own colours: its theme, when `themeId` names it. */
  theme?: Theme;
  /** Made from a business's link (/l/…): that business pays for it, and counts its exports and shares. */
  linkSlug?: string;
  /** Hide the small "Fait avec WrapCraft" credit (subscribers). */
  hideCredit?: boolean;
  /** When set, the share link becomes a gift page that opens on a date. */
  gift?: Gift | null;
  createdAt: string;
  updatedAt: string;
};

export function uid(prefix = "") {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return prefix + random;
}
