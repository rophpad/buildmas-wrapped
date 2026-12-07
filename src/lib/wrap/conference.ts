import { CANVAS_W, type ColorValue, type Element, type ImageElement, type ShapeElement, type StickerElement, type TextElement, uid } from "./types";

/*
 * The "DevFest" layouts of the DevFest wrap: posters.
 *
 * Each slide is one of DevFest's core colours (blue, red, yellow, green) or
 * off-white, edge to edge, with the answer in giant letters and one big round
 * shape in a second colour: a circle holding an emoji, a speech bubble, a tote
 * bag. A small pill with the four coloured dots and the event's name sits on
 * top. The last slide is the attendee's badge on its lanyard.
 */

export const DEVFEST_BLUE = "#4285F4";
export const DEVFEST_RED = "#EA4335";
export const DEVFEST_YELLOW = "#F9AB00";
export const DEVFEST_GREEN = "#34A853";
/** The theme's four colours (DevFest's own in the DevFest theme, a business's in theirs). */
const CORE = ["$c1", "$c2", "$c3", "$c4"];

const EDGE = 72;
const WIDE = CANVAS_W - 2 * EDGE;
const INK = "#1E1E1E";
const PAPER = "#FFFFFF";

function rect(x: number, y: number, w: number, h: number, fill: ColorValue, radius: number, rotation = 0): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "rect", x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), rotation, fill, radius, stroke: null };
}

function circle(x: number, y: number, d: number, fill: ColorValue): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "circle", x: Math.round(x), y: Math.round(y), w: d, h: d, rotation: 0, fill, stroke: null };
}

function arch(x: number, y: number, w: number, h: number, fill: ColorValue): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "arch", x: Math.round(x), y: Math.round(y), w, h, rotation: 0, fill, stroke: null };
}

function emoji(value: string, x: number, y: number, w: number, rotation = 0): StickerElement {
  return { id: uid("e"), kind: "sticker", stickerId: `emoji:${value}`, x: Math.round(x), y: Math.round(y), w, rotation };
}

/** French spacing, unbreakable: "?", "!", ":", "»" never start a line, "«" never ends one. */
const tie = (value: string) => value.replace(/ ([?!:;»])/g, " $1").replace(/« /g, "« ");

function write(value: string, y: number, size: number, patch: Partial<TextElement> = {}): TextElement {
  return { id: uid("e"), kind: "text", x: EDGE, y: Math.round(y), w: WIDE, rotation: 0, text: tie(value), font: "$display", size, color: "$ink", align: "left", lineHeight: 1, ...patch };
}

const body = { font: "$body" as const, weight: "bold" as const };

export type Header = { event: string; right: string };

export type Role = { label: string; color: string; ink: string; icon: string };

/** The top of every slide: the four dots on a pill, the event's name, where we are. */
function header(top: Header): Element[] {
  const y = 112;
  return [
    rect(EDGE, y, 172, 60, "$card", 30),
    ...CORE.map((color, i) => circle(EDGE + 22 + i * 34, y + 17, 26, color)),
    write(top.event, y + 15, 30, { ...body, x: EDGE + 196, w: WIDE - 400, uppercase: true, letterSpacing: 2, oneLine: true }),
    write(top.right, y + 15, 30, { ...body, x: EDGE + WIDE - 200, w: 200, align: "right", oneLine: true }),
  ];
}

/** The question, small, above the answer. */
function kicker(value: string, y = 250): TextElement {
  return write(value, y, 50, { ...body, fitH: 130, lineHeight: 1.15, opacity: 0.85 });
}

/** The answer, as large as its length allows. */
function giant(value: string, y: number, fitH: number): TextElement {
  const size = value.length <= 8 ? 240 : value.length <= 14 ? 190 : value.length <= 22 ? 150 : value.length <= 34 ? 120 : 96;
  return write(value, y, size, { fitH, lineHeight: 0.98 });
}

/** One sentence at the foot of the slide. */
function line(value: string, y: number, fitH: number, align: TextElement["align"] = "left"): TextElement {
  return write(value, y, 46, { font: "$body", align, lineHeight: 1.3, fitH });
}

/* ------------------------------------------------------------------ */
/* Slides                                                               */
/* ------------------------------------------------------------------ */

/** The cover: "Mon DevFest" and the year in giant letters, the attendee in an arch over a big circle. */
export function opening(top: Header, year: string, name: string, url: string, role: Role, text: string, title = "Mon\nDevFest"): Element[] {
  const frame = { x: 548, y: 960, w: 432, h: 560 };
  const photo: ImageElement = { id: uid("e"), kind: "image", ...frame, rotation: 0, url, mask: "arch", border: null };
  return [
    circle(480, 880, 780, "$accent"),
    ...(url ? [photo] : [arch(frame.x, frame.y, frame.w, frame.h, "$card"), emoji(role.icon, frame.x + 76, frame.y + 170, 280)]),
    ...header(top),
    write(title, 250, 210, { fitH: 440, lineHeight: 0.95 }),
    write(year, 680, 210, { color: "$accent", oneLine: true, w: 520 }),
    write(name, 1010, 72, { x: EDGE, w: 450, color: "$cardInk", bg: "$card", radius: 48, padding: 26, oneLine: true }),
    write(role.label, 1150, 36, { ...body, x: EDGE, w: 450, color: "$bg", bg: "$ink", radius: 40, padding: 20, uppercase: true, letterSpacing: 2, oneLine: true }),
    line(text, 1580, 170),
  ];
}

/** A few words in giant letters, an emoji on a circle in the corner. */
export function bigWord(top: Header, title: string, value: string, icon: string, text: string): Element[] {
  return [circle(600, 1020, 560, "$accent"), emoji(icon, 720, 1140, 320, 8), ...header(top), kicker(title), giant(value, 430, 560), line(text, 1600, 170)];
}

/** The super-power, which is also the profile: its emoji on a big circle, its name under it. */
export function power(top: Header, title: string, icon: string, value: string, text: string): Element[] {
  return [
    circle(240, 430, 600, "$accent"),
    emoji(icon, 360, 550, 360),
    ...header(top),
    kicker(title),
    write(value, 1090, 130, { align: "center", fitH: 280, lineHeight: 0.98 }),
    line(text, 1420, 260, "center"),
  ];
}

/** A sentence in a big speech bubble. */
export function quote(top: Header, title: string, value: string, text: string): Element[] {
  const inner = WIDE - 140;
  const size = value.length <= 24 ? 130 : value.length <= 45 ? 112 : 92;
  // The bubble grows with the sentence: as many lines as its words need at this size. A short one sits lower, nearer the middle.
  const lines = Math.max(1, Math.ceil((value.length * size * 0.52) / inner));
  const h = Math.max(440, Math.min(820, Math.round(lines * size * 1.05 + 220)));
  const y = 470 + Math.round((820 - h) / 2);
  return [
    rect(EDGE, y, WIDE, h, "$card", 72),
    rect(EDGE + 200, y + h - 80, 120, 120, "$card", 16, 45),
    ...header(top),
    kicker(title),
    write("“", y - 110, 300, { x: EDGE + 30, w: 200, color: "$accent", oneLine: true }),
    write(value, y + 110, size, { x: EDGE + 70, w: inner, color: "$cardInk", fitH: h - 200, lineHeight: 1.05 }),
    line(text, y + h + 150, 300),
  ];
}

/** What the attendee takes home, written on a tote bag. */
export function takeaway(top: Header, title: string, value: string, text: string): Element[] {
  const bag = { x: 150, y: 760, w: 780, h: 640 };
  const inner = 660;
  const size = value.length <= 20 ? 110 : value.length <= 40 ? 92 : 76;
  // Roughly centred in the bag: as many lines as the words need at this size.
  const lines = Math.max(1, Math.ceil((value.length * size * 0.52) / inner));
  const height = Math.min(bag.h - 160, lines * size * 1.04);
  return [
    arch(CANVAS_W / 2 - 160, 560, 320, 320, "$card"),
    arch(CANVAS_W / 2 - 100, 620, 200, 280, "$bg"),
    rect(bag.x, bag.y, bag.w, bag.h, "$card", 48),
    ...header(top),
    kicker(title),
    write(value, bag.y + (bag.h - height) / 2, size, { x: (CANVAS_W - inner) / 2, w: inner, align: "center", color: "$cardInk", fitH: bag.h - 160, lineHeight: 1.04 }),
    line(text, 1450, 290),
  ];
}

/** One giant emoji on a circle, and its word. */
export function mood(top: Header, title: string, icon: string, value: string, text: string): Element[] {
  return [
    // White, not the accent: an emoji in the slide's own colours would vanish.
    circle(160, 420, 760, "$card"),
    emoji(icon, 280, 540, 520),
    ...header(top),
    kicker(title),
    write(value, 1220, 120, { align: "center", fitH: 150, oneLine: value.length <= 16 }),
    line(text, 1400, 300, "center"),
  ];
}

/** A small square code, drawn from the attendee's name so it never changes for them. */
function code(x: number, y: number, size: number, seed: string): ShapeElement[] {
  const cells = 9;
  const cell = size / cells;
  let h = 7;
  for (const c of seed) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0;
  const next = () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) | 0;
    return (h >>> 0) % 100;
  };
  // The three corner squares of a real code, then dots in between.
  const corner = (cx: number, cy: number) => [rect(x + cx * cell, y + cy * cell, cell * 3, cell * 3, INK, 6), rect(x + (cx + 0.75) * cell, y + (cy + 0.75) * cell, cell * 1.5, cell * 1.5, PAPER, 3)];
  const inCorner = (cx: number, cy: number) => (cx < 3 && cy < 3) || (cx >= cells - 3 && cy < 3) || (cx < 3 && cy >= cells - 3);
  const dots: ShapeElement[] = [];
  for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) if (!inCorner(cx, cy) && next() < 48) dots.push(rect(x + cx * cell + 1, y + cy * cell + 1, cell - 2, cell - 2, INK, 4));
  return [...corner(0, 0), ...corner(cells - 3, 0), ...corner(0, cells - 3), ...dots];
}

/** The last slide: the attendee's badge on its lanyard, with their answers and their profile. */
export function badge(event: string, year: string, name: string, url: string, role: Role, rows: { label: string; value: string }[], total: string, icon: string, footer: string, logo?: string): Element[] {
  const x = 120;
  const w = CANVAS_W - 2 * x;
  const top = 300;
  const bottom = 1730;
  const inner = x + 60;
  const innerW = w - 120;
  const band = 200;
  const strap = 132;
  const photo: ImageElement = { id: uid("e"), kind: "image", x: CANVAS_W / 2 - 120, y: top + band + 35, w: 240, h: 240, rotation: 0, url, mask: "circle", border: null };
  const rowsTop = top + band + 520;
  const rowH = 62;
  const after = rowsTop + rows.length * rowH;
  return [
    // The lanyard, striped in the four colours, and its clip.
    ...CORE.map((color, i) => rect(CANVAS_W / 2 - strap / 2 + (i * strap) / 4, 0, strap / 4, top - 60, color, 0)),
    rect(CANVAS_W / 2 - 50, top - 80, 100, 70, "#9AA0A6", 16),
    rect(CANVAS_W / 2 - 22, top - 34, 44, 64, "#5F6368", 10),
    // The badge.
    rect(x, top, w, bottom - top, PAPER, 48),
    rect(x, top, w, band, role.color, 48),
    rect(x, top + band - 48, w, 48, role.color, 0),
    rect(CANVAS_W / 2 - 80, top + 26, 160, 26, "$bg", 13),
    ...(logo ? [{ id: uid("e"), kind: "image", x: inner - 20, y: top + 50, w: 110, h: 110, rotation: 0, url: logo, mask: "rounded", border: null } satisfies ImageElement] : []),
    write(event, top + 76, 64, { x: logo ? inner + 110 : inner, w: logo ? innerW - 220 : innerW, color: role.ink, align: "center", oneLine: true }),
    write(year, top + 150, 30, { ...body, x: inner, w: innerW, color: role.ink, align: "center", oneLine: true, opacity: 0.8 }),
    circle(CANVAS_W / 2 - 130, top + band + 25, 260, "#F0F0F0"),
    ...(url ? [photo] : [emoji(role.icon, CANVAS_W / 2 - 90, top + band + 65, 180)]),
    write(name, top + band + 300, 84, { x: inner, w: innerW, color: INK, align: "center", oneLine: true }),
    write(role.label, top + band + 405, 38, { ...body, x: inner, w: innerW, color: role.ink, bg: role.color, radius: 40, padding: 20, align: "center", oneLine: true, uppercase: true, letterSpacing: 2 }),
    ...rows.flatMap((row, i) => [
      rect(inner, rowsTop + i * rowH - 14, innerW, 3, "#E3E3E3", 0),
      write(row.label, rowsTop + i * rowH, 36, { font: "$body", x: inner, w: innerW * 0.5, color: INK, oneLine: true }),
      write(row.value, rowsTop + i * rowH, 36, { ...body, x: inner + innerW * 0.5, w: innerW * 0.5, color: INK, align: "right", oneLine: true }),
    ]),
    rect(inner, after - 14, innerW, 3, "#E3E3E3", 0),
    emoji(icon, inner, after + 26, 90),
    write(total, after + 36, 58, { x: inner + 116, w: innerW - 116, color: INK, fitH: 120, lineHeight: 1.02 }),
    ...code(x + w - 60 - 170, bottom - 60 - 170, 170, name),
    write(footer, bottom - 210, 30, { ...body, x: inner, w: innerW - 220, color: INK, lineHeight: 1.3, fitH: 140, opacity: 0.7 }),
  ];
}
