import {
  CANVAS_W,
  type ChartElement,
  type ChartKind,
  type ColorValue,
  type Element,
  type ImageElement,
  type ShapeElement,
  type Slide,
  type StickerElement,
  type TextElement,
  uid,
} from "./types";

/*
 * Building blocks shared by every slide template.
 *
 * A slide is read top to bottom in fixed zones, so any template stays tidy:
 *   200  small label        300–640  headline
 *   680–1380  the hero (a number, a chart, a photo)
 *   1430–1720  one sentence  1760+  footer (drawn by the renderer)
 *
 * `bubble` marks a text or a card as a message: flat styles ignore it, the
 * WhatsApp style draws it as a received ("in") or sent ("out") bubble.
 */

export const M = 90;
export const INNER = CANVAS_W - 2 * M;

/*
 * Text is drawn a little smaller than the sizes the templates ask for, which
 * were tuned too large on a phone: titles and figures lose the most, sentences
 * less, small labels nothing. One place, so every slide stays in proportion.
 */
const DISPLAY_SCALE = 0.84;
const BODY_SCALE = 0.92;

const text = (patch: Partial<TextElement> & Pick<TextElement, "text" | "y" | "size">): TextElement => {
  const element: TextElement = { id: uid("e"), kind: "text", x: M, w: INNER, rotation: 0, font: "$body", color: "$ink", align: "center", ...patch };
  if (element.size <= 40) return element;
  const size = Math.round(element.size * (element.font === "$display" ? DISPLAY_SCALE : BODY_SCALE));
  // A single line (a figure, a pill) keeps its middle where the template put it.
  if (element.oneLine) element.y = Math.round(element.y + ((element.size - size) * (element.lineHeight ?? 1.2)) / 2);
  element.size = size;
  return element;
};

/** Small label at the top: a pill, or the date chip of a chat. */
export function kicker(value: string, y = 200): TextElement {
  return text({ text: value, y, size: 34, weight: "bold", color: "$cardInk", bg: "$card", padding: 18, uppercase: true, letterSpacing: 3, oneLine: true });
}

export function headline(value: string, y = 300, size?: number, fitH = 340): TextElement {
  const s = size ?? (value.length <= 9 ? 180 : value.length <= 18 ? 140 : 112);
  return text({ text: value, y, size: s, font: "$display", lineHeight: 1.02, fitH, bubble: "in" });
}

/** The big number or word of a slide. */
export function hero(value: string, y = 740, size = 320): TextElement {
  return text({ text: value, y, size, font: "$display", lineHeight: 1, oneLine: true, bubble: "out" });
}

/** Big text placed on a card (no bubble of its own). */
export function big(value: string, y: number, size = 200, color: ColorValue = "$cardInk", x = M, w = INNER): TextElement {
  return text({ text: value, x, y, w, size, color, font: "$display", lineHeight: 1, oneLine: true });
}

/** Accent pill under a number ("messages", "jours"). */
export function tag(value: string, y: number, size = 64, x = M, w = INNER): TextElement {
  return text({ text: value, x, y, w, size, font: "$display", color: "$accentInk", bg: "$accent", padding: 26, lineHeight: 1, oneLine: true, bubble: "out" });
}

/** The sentence at the bottom of a slide. */
export function body(value: string, y = 1430, size = 54, fitH = 290): TextElement {
  return text({ text: value, y, size, lineHeight: 1.25, fitH, bubble: "in" });
}

export function label(value: string, x: number, y: number, w: number, size = 54, color: ColorValue = "$cardInk", align: TextElement["align"] = "center"): TextElement {
  return text({ text: value, x, y, w, size, color, align, lineHeight: 1.15 });
}

/** Long text on a card: a memory, a thank-you, a quote. */
export function quote(value: string, x: number, y: number, w: number, fitH: number, color: ColorValue = "$cardInk", size = 76): TextElement {
  return text({ text: value, x, y, w, size, color, font: "$display", weight: "bold", lineHeight: 1.15, fitH });
}

export function card(x: number, y: number, w: number, h: number, fill: ColorValue = "$card", bubble?: "in" | "out"): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "rect", x, y, w, h, rotation: 0, fill, radius: 56, bubble };
}

export function shape(kind: ShapeElement["shape"], x: number, y: number, w: number, h: number, fill: ColorValue = "$accent"): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: kind, x, y, w, h, rotation: 0, fill, radius: 56 };
}

export function sticker(stickerId: string, x: number, y: number, w = 150, rotation = 0, color: ColorValue = "$accent"): StickerElement {
  return { id: uid("e"), kind: "sticker", stickerId, x, y, w, rotation, color };
}

export function chart(chartKind: ChartKind, statKey: string, x: number, y: number, w: number, h: number, colors: ColorValue[] = ["$card", "$accent", "$ink"]): ChartElement {
  return { id: uid("e"), kind: "chart", chart: chartKind, statKey, x, y, w, h, rotation: 0, colors };
}

/** A photo, or an empty slot ("Ajouter une photo") when there is no url yet. */
export function photo(x: number, y: number, w: number, h: number, mask: ImageElement["mask"] = "rounded", url = ""): ImageElement {
  return { id: uid("e"), kind: "image", x, y, w, h, rotation: 0, url, mask };
}

/**
 * A framed photo in the middle of the slide. Without a photo, the colored
 * shape and its sticker stand on their own, so the slide is never empty.
 */
export function portrait(mask: "circle" | "arch" | "blob", stickerId: string, url = "", y = 700, w = 560): Element[] {
  const h = mask === "arch" ? Math.round(w * 1.18) : w;
  const x = Math.round((CANVAS_W - w) / 2);
  const mark = Math.round(w * 0.4);
  return [
    shape(mask, x, y, w, h, "$accent"),
    sticker(stickerId, x + (w - mark) / 2, y + (h - mark * (stickerId === "eyes" ? 0.6 : 1)) / 2, mark, 0, "$accentInk"),
    photo(x, y, w, h, mask, url),
  ];
}

/** Up to five lines, each on its own card: a list of moments, of figures. */
export function rows(items: { value?: string; label: string }[], y = 700, height = 680): Element[] {
  const list = items.slice(0, 5);
  const gap = 24;
  const rowH = Math.min(230, Math.floor((height - gap * (list.length - 1)) / Math.max(1, list.length)));
  const out: Element[] = [];
  list.forEach((item, i) => {
    const top = y + i * (rowH + gap);
    const accent = i % 2 === 1;
    const ink = accent ? "$accentInk" : "$cardInk";
    const lead = item.value ?? String(i + 1);
    const leadW = item.value ? 330 : 130;
    out.push(
      card(M, top, INNER, rowH, accent ? "$accent" : "$card", accent ? "out" : "in"),
      big(lead, top + rowH / 2 - rowH * 0.24, Math.round(rowH * 0.48), ink, M + 36, leadW),
      { ...label(item.label, M + 36 + leadW + 24, top + rowH * 0.18, INNER - leadW - 110, Math.round(rowH * 0.34), ink, "left"), fitH: Math.round(rowH * 0.66), weight: "bold" },
    );
  });
  return out;
}

/** Turns elements together around a point, like one piece of paper. */
export function turn(elements: Element[], degrees: number, cx: number, cy: number): Element[] {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return elements.map((el) => {
    const dx = el.x - cx;
    const dy = el.y - cy;
    return { ...el, x: Math.round(cx + dx * cos - dy * sin), y: Math.round(cy + dx * sin + dy * cos), rotation: el.rotation + degrees };
  });
}

export function slide(templateId: string, swatch: number, elements: Element[], durationMs = 4000): Slide {
  return { id: uid("s"), templateId, hidden: false, durationMs, swatch, background: { color: "$bg" }, elements };
}
