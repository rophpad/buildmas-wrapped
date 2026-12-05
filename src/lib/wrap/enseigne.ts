import { chart, turn } from "./blocks";
import type { ColorValue, Element, ImageElement, ShapeElement, StickerElement, TextElement } from "./types";
import { CANVAS_W, uid } from "./types";

/*
 * The "Enseigne" layouts of "Mon entreprise": a shop's poster.
 *
 * Heavy narrow capitals stacked on the left in one flat colour on another, a
 * smiley stuck across them, a small button with a black line and a hard
 * shadow, and a photo as a rounded card laid at an angle. The last slide
 * repeats its word so large that the top of the slide cuts it.
 */

const EDGE = 64;
const WIDE = CANVAS_W - 2 * EDGE;
const INK = "#111111";

function write(value: string, y: number, size: number, patch: Partial<TextElement> = {}): TextElement {
  return { id: uid("e"), kind: "text", x: EDGE, y, w: WIDE, rotation: 0, text: value, font: "$display", size, color: "$ink", align: "left", lineHeight: 1.04, ...patch };
}

function rect(x: number, y: number, w: number, h: number, fill: ColorValue, radius: number, stroke: ColorValue | null = null): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "rect", x, y, w, h, rotation: 0, fill, radius, stroke };
}

function sticker(id: string, x: number, y: number, w: number, rotation = 0, color: ColorValue = "$accent"): StickerElement {
  return { id: uid("e"), kind: "sticker", stickerId: id, x: Math.round(x), y: Math.round(y), w, rotation, color };
}

/** The top of every slide: its subject on the left, a small button on the right. */
function top(kick: string, tag: string): Element[] {
  return [
    write(kick, 152, 48, { w: 600, oneLine: true, lineHeight: 1 }),
    write(tag, 140, 30, { font: "$body", weight: "bold", uppercase: true, letterSpacing: 1, color: "$accentInk", bg: "$accent", outline: INK, radius: 60, padding: 20, align: "right", oneLine: true, lineHeight: 1 }),
  ];
}

/** The headline: capitals as large as its length allows, stacked on the left. */
function shout(value: string, y = 286, fitH = 340): TextElement {
  const size = value.length <= 8 ? 300 : value.length <= 14 ? 250 : value.length <= 24 ? 200 : value.length <= 40 ? 164 : 132;
  return write(value, y, size, { fitH });
}

/** A few words on a button. */
function button(value: string, y: number, size = 56): TextElement {
  return write(value, y, size, { color: "$accentInk", bg: "$accent", outline: INK, radius: 80, padding: 26, oneLine: true, lineHeight: 1 });
}

/** A sentence, as typed. */
function prose(value: string, x: number, y: number, w: number, fitH: number, size = 46): TextElement {
  return write(value, y, size, { x, w, font: "$body", weight: "bold", lineHeight: 1.26, fitH });
}

/**
 * A photo as a rounded card with a hard shadow, laid at an angle. Without a
 * photo, a white card with a smiley stands in (the empty slot shows "Ajouter
 * une photo" in the editor only).
 */
function snap(url: string, x: number, y: number, w: number, h: number, degrees: number): Element[] {
  const slot: ImageElement = { id: uid("e"), kind: "image", x, y, w, h, rotation: 0, url, mask: "rounded" };
  const m = Math.round(Math.min(w, h) * 0.46);
  const standIn = url ? [] : [rect(x, y, w, h, "$card", 56), sticker("smiley", x + (w - m) / 2, y + (h - m) / 2, m)];
  return turn([rect(x + 16, y + 20, w, h, INK, 56), ...standIn, slot], degrees, x + w / 2, y + h / 2);
}

/* ------------------------------------------------------------------ */
/* Slides                                                               */
/* ------------------------------------------------------------------ */

/** The cover: the name of the business as the headline, its line of business on a button, its photo on a spiky star. */
export function opening(kick: string, tag: string, name: string, tagline: string, url: string, text: string): Element[] {
  return [
    ...top(kick, tag),
    shout(name, 286, 520),
    sticker("smiley", 760, 330, 210, 12),
    ...(tagline ? [button(tagline, 850)] : []),
    sticker("spike", 420, 960, 700, 8, "$accent"),
    ...snap(url, 500, 1040, 500, 540, 6),
    prose(text, EDGE, 1130, 380, 520),
  ];
}

/** A figure: giant, what it counts on a button, a photo and one sentence under it. */
export function figure(kick: string, tag: string, title: string, value: string, unit: string, text: string, url: string, flip = false): Element[] {
  return [
    ...top(kick, tag),
    shout(title, 286, 330),
    write(value, 630, 420, { oneLine: true, lineHeight: 1 }),
    button(unit, 1080),
    sticker("smiley", 610, 1030, 180, 12),
    ...snap(url, flip ? EDGE + 10 : 546, 1250, 460, 430, flip ? -5 : 5),
    prose(text, flip ? 556 : EDGE, 1300, 440, 380, 44),
  ];
}

/** Words of one's own (a best-seller, a thank-you) on a white card at an angle. */
export function words(kick: string, tag: string, title: string, value: string, text: string): Element[] {
  const y = 720;
  const h = text ? 580 : 760;
  const size = value.length <= 12 ? 230 : value.length <= 24 ? 176 : value.length <= 45 ? 134 : value.length <= 80 ? 106 : 84;
  return [
    ...top(kick, tag),
    shout(title, 286, 330),
    ...turn(
      [rect(EDGE + 14, y + 18, WIDE, h, INK, 56), rect(EDGE, y, WIDE, h, "$card", 56, INK), write(value, y + 64, size, { x: EDGE + 60, w: WIDE - 120, color: "$cardInk", fitH: h - 128 })],
      -2,
      CANVAS_W / 2,
      y + h / 2,
    ),
    sticker("smiley", 868, y - 142, 200, 14),
    ...(text ? [prose(text, EDGE, 1400, WIDE, 290)] : []),
  ];
}

/** The best five, as a list. */
export function ranking(kick: string, tag: string, title: string, dataKey: string, text: string): Element[] {
  return [...top(kick, tag), shout(title, 286, 290), sticker("smiley", 836, 236, 170, 12), chart("ranking", dataKey, EDGE, 640, WIDE, 700), ...(text ? [prose(text, EDGE, 1410, WIDE, 280)] : [])];
}

/** The twelve months as bars on a white card, the record month in the headline. */
export function bars(kick: string, tag: string, title: string, dataKey: string, text: string): Element[] {
  const y = 650;
  const h = 690;
  return [
    ...top(kick, tag),
    shout(title, 286, 290),
    rect(EDGE + 14, y + 18, WIDE, h, INK, 56),
    rect(EDGE, y, WIDE, h, "$card", 56, INK),
    chart("bar", dataKey, EDGE + 50, y + 50, WIDE - 100, h - 90, ["$cardInk", "$cardInk", "$cardInk"]),
    sticker("smiley", 836, 236, 170, 12),
    ...(text ? [prose(text, EDGE, 1410, WIDE, 280)] : []),
  ];
}

/** The last slide: its word twice, the first cut by the top of the slide, a photo and a button. */
export function farewell(word: string, url: string, text: string): Element[] {
  return [
    write(word, -150, 400, { oneLine: true, lineHeight: 1 }),
    write(word, 210, 400, { oneLine: true, lineHeight: 1 }),
    sticker("spike", 170, 700, 760, -6),
    ...snap(url, 230, 790, 620, 580, -5),
    sticker("smiley", 760, 700, 220, 14),
    button(text, 1500, 62),
  ];
}
