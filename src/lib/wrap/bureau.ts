import { CANVAS_W, type ColorValue, type Element, type ImageElement, type ShapeElement, type StickerElement, type TextElement, uid } from "./types";

/*
 * The "Bureau" layouts of the vibe coder wrap.
 *
 * Each slide is a computer desktop in a flat colour: a menu bar at the top,
 * the question in big wide letters, the answer in a window (title bar, close
 * box, hard shadow) and one sentence in a terminal box at the foot. The last
 * slide is a till receipt of the year, made to be shared.
 */

const EDGE = 64;
const WIDE = CANVAS_W - 2 * EDGE;
const INK = "#151334";
const PAPER = "#FFFFFF";
/** Line width of shapes, as SlideStage draws them. */
const LINE = 6;
const BAR = 78;

function rect(x: number, y: number, w: number, h: number, fill: ColorValue, radius: number, stroke: ColorValue | null = INK): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "rect", x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), rotation: 0, fill, radius, stroke };
}

function circle(x: number, y: number, d: number, fill: ColorValue, stroke: ColorValue | null = INK): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "circle", x: Math.round(x), y: Math.round(y), w: d, h: d, rotation: 0, fill, stroke };
}

function emoji(value: string, x: number, y: number, w: number, rotation = 0): StickerElement {
  return { id: uid("e"), kind: "sticker", stickerId: `emoji:${value}`, x: Math.round(x), y: Math.round(y), w, rotation };
}

/** French spacing, unbreakable: "?", "!", ":", "»" never start a line, "«" never ends one. */
const tie = (value: string) => value.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

function write(value: string, y: number, size: number, patch: Partial<TextElement> = {}): TextElement {
  return { id: uid("e"), kind: "text", x: EDGE, y: Math.round(y), w: WIDE, rotation: 0, text: tie(value), font: "$display", size, color: "$ink", align: "center", lineHeight: 1, ...patch };
}

const code = { font: "$body" as const, weight: "bold" as const };

/** The menu bar of the desktop: three dots, what the slide is about, the year. */
function menu(left: string, right: string): Element[] {
  const y = 130;
  const h = 84;
  return [
    rect(EDGE, y, WIDE, h, "$card", 22),
    circle(EDGE + 30, y + 28, 28, "#FF6159"),
    circle(EDGE + 72, y + 28, 28, "#FFBD2E"),
    circle(EDGE + 114, y + 28, 28, "#28C840"),
    write(left, y + 27, 30, { ...code, x: EDGE + 170, w: WIDE - 400, color: "$cardInk", align: "left", oneLine: true }),
    write(right, y + 27, 30, { ...code, x: EDGE + WIDE - 230, w: 200, color: "$cardInk", align: "right", oneLine: true }),
  ];
}

/** The question, in letters as large as its length allows. */
function shout(value: string, y = 270, fitH = 330): TextElement {
  const size = value.length <= 10 ? 130 : value.length <= 18 ? 110 : value.length <= 30 ? 92 : 78;
  return write(value, y, size, { align: "left", fitH, lineHeight: 1.02 });
}

/** One sentence in a terminal, at the foot of the slide. */
function terminal(value: string, y = 1390, fitH = 320): TextElement {
  return write(`> ${value}`, y, 42, { ...code, color: "$bg", bg: INK, radius: 28, padding: 40, align: "left", lineHeight: 1.35, fitH });
}

/** A window: hard shadow, title bar with its name and a close box. */
function win(x: number, y: number, w: number, h: number, title: string, bar: ColorValue = "$accent", ink: ColorValue = "$accentInk"): Element[] {
  const half = LINE / 2;
  return [
    rect(x + 14, y + 16, w, h, INK, 26, null),
    rect(x, y, w, h, "$card", 26),
    rect(x + half, y + half, w - LINE, BAR, bar, 23, null),
    rect(x + half, y + BAR / 2, w - LINE, BAR / 2 + half, bar, 0, null),
    rect(x, y + BAR, w, LINE, INK, 0, null),
    write(title, y + 24, 32, { ...code, x: x + 34, w: w - 150, color: ink, align: "left", oneLine: true }),
    rect(x + w - 80, y + 17, 46, 46, "$card", 12),
    write("×", y + 19, 40, { ...code, x: x + w - 80, w: 46, color: "$cardInk", oneLine: true }),
  ];
}

/** Words in a window, as large as their length allows. */
function word(value: string, y: number, x = EDGE + 50, w = WIDE - 100, fitH = 300): TextElement {
  const size = value.length <= 5 ? 230 : value.length <= 9 ? 160 : value.length <= 14 ? 116 : value.length <= 22 ? 92 : 74;
  return write(value, y, size, { x, w, color: "$cardInk", fitH, oneLine: value.length <= 9 });
}

/** A pill like a button: a few words. */
function button(value: string, y: number, x = EDGE, w = WIDE, fill: ColorValue = "$accent", ink: ColorValue = "$accentInk", size = 46): TextElement {
  return write(value, y, size, { ...code, x, w, color: ink, bg: fill, outline: INK, radius: 22, padding: 26, oneLine: true });
}

/* ------------------------------------------------------------------ */
/* Slides                                                               */
/* ------------------------------------------------------------------ */

export type Menu = { left: string; right: string };

/** The cover: the wrap's name, then a window with the coder's photo (or a robot) and their name. */
export function opening(bar: Menu, title: string, name: string, url: string, text: string): Element[] {
  const top = 640;
  const h = 660;
  const photo: ImageElement = { id: uid("e"), kind: "image", x: CANVAS_W / 2 - 190, y: top + BAR + 50, w: 380, h: 380, rotation: 0, url, mask: "circle", border: INK };
  return [
    ...menu(bar.left, bar.right),
    write(title, 270, 128, { align: "left", fitH: 320, lineHeight: 1.02 }),
    ...win(EDGE, top, WIDE, h, "bienvenue.exe"),
    ...(url ? [photo] : [emoji("🤖", CANVAS_W / 2 - 170, top + BAR + 60, 340)]),
    write(name, top + BAR + 440, 110, { x: EDGE + 40, w: WIDE - 80, color: "$cardInk", oneLine: true }),
    terminal(text, 1410, 280),
  ];
}

/** An answer in a few words, in a window, with an emoji above them. */
export function answer(bar: Menu, title: string, file: string, value: string, icon: string, text: string): Element[] {
  const top = 660;
  const h = 620;
  return [
    ...menu(bar.left, bar.right),
    shout(title),
    ...win(EDGE, top, WIDE, h, file),
    emoji(icon, CANVAS_W / 2 - 75, top + BAR + 40, 150),
    word(value, top + BAR + 230),
    ...(text ? [terminal(text)] : []),
  ];
}

/** An answer that is a figure: giant, with what it counts on a button under it. */
export function figure(bar: Menu, title: string, file: string, value: string, unit: string, text: string): Element[] {
  const top = 660;
  const h = 620;
  return [
    ...menu(bar.left, bar.right),
    shout(title),
    ...win(EDGE, top, WIDE, h, file),
    write(value, top + BAR + 60, value.length <= 4 ? 300 : 210, { x: EDGE + 40, w: WIDE - 80, color: "$cardInk", oneLine: true }),
    button(unit, top + BAR + 390, EDGE + 80, WIDE - 160),
    ...(text ? [terminal(text)] : []),
  ];
}

/** A warning box: an emoji, the answer, and two buttons that both mean the same thing. */
export function alert(bar: Menu, title: string, heading: string, value: string, icon: string, buttons: [string, string], text: string): Element[] {
  const top = 680;
  const h = 600;
  const inner = EDGE + 50;
  const half = (WIDE - 100 - 30) / 2;
  return [
    ...menu(bar.left, bar.right),
    shout(title),
    ...win(EDGE, top, WIDE, h, heading, "#FFD43B", INK),
    emoji(icon, inner, top + BAR + 60, 170),
    write(value, top + BAR + 80, 96, { x: inner + 200, w: WIDE - 300, color: "$cardInk", align: "left", fitH: 230, lineHeight: 1.02 }),
    button(buttons[0], top + h - 150, inner, half, "$card", "$cardInk", 36),
    button(buttons[1], top + h - 150, inner + half + 30, half, "$accent", "$accentInk", 36),
    ...(text ? [terminal(text)] : []),
  ];
}

export type Stamp = { word: string; icon: string; color: string };

/** One project: its name, a window with what it is for and a stamp saying how it is doing. */
export function project(bar: Menu, name: string, file: string, pitch: string, stamp: Stamp, link: string, text: string): Element[] {
  const top = 640;
  const h = 680;
  const inner = EDGE + 50;
  return [
    ...menu(bar.left, bar.right),
    shout(name, 270, 300),
    ...win(EDGE, top, WIDE, h, file),
    write("C'est pour…", top + BAR + 50, 30, { ...code, x: inner, w: WIDE - 100, color: "$cardInk", align: "left", opacity: 0.6 }),
    write(pitch || "On ne sait pas trop.", top + BAR + 100, 60, { font: "$body", weight: "bold", x: inner, w: WIDE - 100, color: "$cardInk", align: "left", lineHeight: 1.15, fitH: 200 }),
    write(stamp.word, top + BAR + 340, 88, { x: inner, w: WIDE - 290, color: stamp.color, bg: "$card", outline: stamp.color, radius: 18, padding: 28, align: "left", uppercase: true, oneLine: true, rotation: -5 }),
    emoji(stamp.icon, EDGE + WIDE - 230, top + BAR + 310, 170, 8),
    ...(link ? [write(`🔗 ${link}`, top + h - 80, 32, { ...code, x: inner, w: WIDE - 100, color: "$cardInk", align: "left", oneLine: true })] : []),
    ...(text ? [terminal(text, 1420, 290)] : []),
  ];
}

/** The graveyard: one tombstone per dead project, on a line of ground. */
export function graveyard(bar: Menu, title: string, names: string[], text: string): Element[] {
  const shown = names.slice(0, 6);
  const perRow = shown.length <= 3 ? shown.length : 3;
  const rowsCount = Math.ceil(shown.length / perRow);
  const w = 296;
  const h = rowsCount > 1 ? 340 : 440;
  const gap = 30;
  const top = rowsCount > 1 ? 640 : 700;
  const stones = shown.flatMap((name, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, shown.length - row * perRow);
    const left = (CANVAS_W - (inRow * w + (inRow - 1) * gap)) / 2;
    const x = left + (i % perRow) * (w + gap);
    const y = top + row * (h + 40);
    return [
      { id: uid("e"), kind: "shape", shape: "arch", x: Math.round(x), y, w, h, rotation: 0, fill: "$card", stroke: INK } satisfies ShapeElement,
      write("R.I.P.", y + h * 0.27, 40, { ...code, x: x + 20, w: w - 40, color: "$cardInk", oneLine: true }),
      write(name, y + h * 0.27 + 66, 50, { x: x + 26, w: w - 52, color: "$cardInk", fitH: 120, lineHeight: 1.02 }),
      write("2026 – 2026", y + h - 90, 26, { ...code, x: x + 20, w: w - 40, color: "$cardInk", oneLine: true, opacity: 0.6 }),
    ];
  });
  const ground = (row: number) => rect(EDGE - 20, top + row * (h + 40) + h - 6, WIDE + 40, 14, INK, 7, null);
  return [...menu(bar.left, bar.right), shout(title), ...stones, ...Array.from({ length: rowsCount }, (_, row) => ground(row)), ...(text ? [terminal(text, 1440, 260)] : [])];
}

/** The coder's profile: its emoji and its name, in a window. */
export function profile(bar: Menu, title: string, icon: string, value: string, text: string): Element[] {
  const top = 640;
  const h = 660;
  return [
    ...menu(bar.left, bar.right),
    shout(title),
    ...win(EDGE, top, WIDE, h, "profil.exe"),
    emoji(icon, CANVAS_W / 2 - 130, top + BAR + 50, 260),
    write(value, top + BAR + 360, 92, { x: EDGE + 50, w: WIDE - 100, color: "$cardInk", fitH: 190, lineHeight: 1.02 }),
    terminal(text),
  ];
}

/** Four gauges out of 100, drawn like old progress bars made of blocks. */
export function meters(bar: Menu, title: string, rows: { label: string; value: number }[], text: string): Element[] {
  const top = 620;
  const h = 700;
  const inner = EDGE + 50;
  const innerW = WIDE - 100;
  const step = Math.floor((h - BAR - 60) / Math.max(1, rows.length));
  const blocks = 10;
  const gap = 10;
  const blockW = (innerW - gap * (blocks - 1)) / blocks;
  return [
    ...menu(bar.left, bar.right),
    shout(title, 270, 300),
    ...win(EDGE, top, WIDE, h, "stats.exe"),
    ...rows.flatMap((row, i) => {
      const y = top + BAR + 40 + i * step;
      const filled = Math.max(1, Math.round((row.value / 100) * blocks));
      return [
        write(row.label, y, 40, { ...code, x: inner, w: innerW - 200, color: "$cardInk", align: "left", oneLine: true }),
        write(`${row.value} %`, y, 40, { ...code, x: inner + innerW - 200, w: 200, color: "$cardInk", align: "right", oneLine: true }),
        ...Array.from({ length: blocks }, (_, b) => rect(inner + b * (blockW + gap), y + 62, blockW, 46, b < filled ? "$accent" : "$card", 8)),
      ];
    }),
    terminal(text, 1420, 290),
  ];
}

/** The last slide: a till receipt of the year, from the projects to the profile. */
export function receipt(bar: Menu, heading: string, line: string, rows: { label: string; value: string }[], total: string, icon: string, footer: string): Element[] {
  const x = 104;
  const w = CANVAS_W - 2 * x;
  const top = 262;
  const bottom = 1740;
  const inner = x + 54;
  const innerW = w - 108;
  const dashes = "- ".repeat(26).trim();
  const rowH = 72;
  const rowsTop = top + 250;
  const after = rowsTop + rows.length * rowH;
  // Bars of a barcode, thin and thick in a fixed pattern.
  const widths = [6, 12, 4, 4, 14, 6, 4, 10, 4, 6, 16, 4, 8, 4, 12, 6, 4, 14, 4, 8, 6, 4, 12, 4, 6, 10, 4, 16, 6, 4];
  const codeW = widths.reduce((n, b) => n + b + 8, -8);
  let cursor = (CANVAS_W - codeW) / 2;
  const barcode = widths.map((b) => {
    const r = rect(cursor, bottom - 250, b, 110, INK, 0, null);
    cursor += b + 8;
    return r;
  });
  // The paper's torn edges: small bites in the desktop's colour.
  const bites = (y: number) => Array.from({ length: Math.ceil(w / 44) + 1 }, (_, i) => circle(x - 11 + i * 44, y - 11, 22, "$bg", null));
  const dark = { color: INK };
  return [
    ...menu(bar.left, bar.right),
    rect(x, top, w, bottom - top, PAPER, 0, null),
    ...bites(top),
    ...bites(bottom),
    write(heading, top + 60, 60, { ...dark, x: inner, w: innerW, oneLine: true }),
    write(line, top + 145, 28, { ...code, ...dark, x: inner, w: innerW, oneLine: true, uppercase: true }),
    write(dashes, top + 195, 28, { ...code, ...dark, x: inner, w: innerW, oneLine: true, opacity: 0.5 }),
    ...rows.flatMap((row, i) => [
      write(row.label, rowsTop + i * rowH, 37, { ...code, ...dark, x: inner, w: innerW * 0.56, align: "left", oneLine: true }),
      write(row.value, rowsTop + i * rowH, 37, { ...code, ...dark, x: inner + innerW * 0.56, w: innerW * 0.44, align: "right", oneLine: true }),
    ]),
    write(dashes, after + 4, 28, { ...code, ...dark, x: inner, w: innerW, oneLine: true, opacity: 0.5 }),
    write("TOTAL", after + 60, 46, { ...dark, x: inner, w: innerW, align: "left", oneLine: true }),
    emoji(icon, x + w - 54 - 90, after + 44, 90),
    write(total, after + 140, 64, { ...dark, x: inner, w: innerW, fitH: 140, lineHeight: 1.02 }),
    ...barcode,
    write(footer, bottom - 110, 26, { ...code, ...dark, x: inner, w: innerW, oneLine: true }),
  ];
}
