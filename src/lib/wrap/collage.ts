import { turn } from "./blocks";
import { CANVAS_W, type ColorValue, type Element, type ImageElement, type ShapeElement, type StickerElement, type TextElement, uid } from "./types";

/*
 * The "Collage" layouts of "Mon année à moi".
 *
 * A slide is a poster: tall narrow capitals in two weights (a light line, then
 * a bold one) that run from edge to edge, a flat colour behind, and pictures
 * laid on top like prints on a table: tilted, framed in white, with a small
 * black label on a corner.
 *
 * The headlines are sized here, before anything is drawn, so that two lines
 * share one size and the wider of the two fills the slide. That takes the
 * width of each letter of the display font (Antonio), kept in the two lists
 * below. With another font the renderer still shrinks each line to fit.
 */

const EDGE = 64;
const WIDE = CANVAS_W - 2 * EDGE;
const BLACK = "#111111";
const WHITE = "#FFFFFF";

/** Height of a capital, and how far below the top of its one-line box it starts, as shares of the text size. */
const CAP = 0.859;
const CAP_TOP = 0.149;

type Tone = "light" | "bold";

const widths = (list: string) => new Map(list.split(" ").map((item) => [item[0], Number(item.slice(1)) / 1000] as const));
const LETTERS: Record<Tone, Map<string, number>> = {
  bold: widths(
    "A453 B480 C473 D492 E391 F386 G488 H508 I265 J462 K479 L367 M692 N522 O488 P460 Q488 R484 S427 T345 U495 V454 W664 X438 Y429 Z365 0493 1330 2464 3469 4464 5464 6464 7464 8464 9464 '207 ’207 .260 ,238 !251 ?438 ·234 -340 :271 &514 /403 Œ700 Æ690 %640 +440 (300 )300 «400 »400 \"330 °300 €470 #520",
  ),
  light: widths(
    "A423 B437 C437 D457 E360 F353 G448 H473 I240 J408 K432 L328 M613 N488 O449 P426 Q449 R450 S397 T288 U457 V423 W648 X370 Y395 Z326 0412 1412 2412 3412 4412 5412 6412 7412 8412 9412 '200 ’200 .260 ,220 !252 ?385 ·234 -340 :253 &440 /359 Œ650 Æ640 %600 +420 (280 )280 «380 »380 \"310 °290 €430 #480",
  ),
};
const SPACE: Record<Tone, number> = { bold: 0.179, light: 0.234 };

/** Width of a line of capitals, in text sizes. */
export function measure(value: string, tone: Tone) {
  let total = 0;
  for (const c of value.toUpperCase().normalize("NFD")) {
    if (c >= "̀" && c <= "ͯ") continue;
    // Anything else is a letter of another alphabet (a little wide) or an emoji (square).
    total += c === " " || c === " " || c === " " ? SPACE[tone] : (LETTERS[tone].get(c) ?? (c > " " ? 1 : 0.5));
  }
  return total;
}

/** The size at which a line fills `width`, up to `max`. */
export function fit(value: string, tone: Tone, max: number, width = WIDE) {
  return Math.max(40, Math.floor(Math.min(max, (width * 0.985) / Math.max(0.3, measure(value, tone)))));
}

const accented = (value: string) => /[̀-̄̆-̌]/.test(value.toUpperCase().normalize("NFD"));

/* ------------------------------------------------------------------ */
/* Pieces                                                               */
/* ------------------------------------------------------------------ */

/** One line of capitals whose letters start at `capTop`. */
function line(value: string, tone: Tone, capTop: number, size: number, patch: Partial<TextElement> = {}): TextElement {
  return {
    id: uid("e"),
    kind: "text",
    x: EDGE,
    y: Math.round(capTop - CAP_TOP * size),
    w: WIDE,
    rotation: 0,
    text: value,
    font: "$display",
    weight: tone === "bold" ? "bold" : "normal",
    size,
    color: "$ink",
    align: "left",
    lineHeight: 1,
    oneLine: true,
    ...patch,
  };
}

type Row = { text: string; tone: Tone; size: number };

/** Lines of capitals stacked tight, hung from `top` or standing on `bottom`. */
function column(rows: Row[], at: { top: number } | { bottom: number }, patch: Partial<TextElement> = {}) {
  const offsets: number[] = [];
  let height = 0;
  rows.forEach((row, i) => {
    // Leading: a fifth of the smaller line, and room for the accent of an "É".
    if (i) height += Math.max(0.2 * Math.min(row.size, rows[i - 1].size), accented(row.text) ? 0.31 * row.size : 0);
    offsets.push(height);
    height += row.size * CAP;
  });
  const top = "top" in at ? at.top : at.bottom - height;
  return { elements: rows.map((row, i) => line(row.text, row.tone, top + offsets[i], row.size, patch)), top: Math.round(top), bottom: Math.round(top + height) };
}

/** The headline: a light line over a bold one, the same size, the wider one filling the width. */
function duo(light: string, bold: string, at: { top: number } | { bottom: number }, max = 290, width = WIDE) {
  const size = Math.min(fit(light, "light", max, width), fit(bold, "bold", max, width));
  return column(
    [
      { text: light, tone: "light", size },
      { text: bold, tone: "bold", size },
    ],
    at,
  );
}

/** Running text, as typed. */
function prose(value: string, y: number, size = 44, fitH = 130, patch: Partial<TextElement> = {}): TextElement {
  return { id: uid("e"), kind: "text", x: EDGE, y, w: WIDE, rotation: 0, text: value, font: "$body", size, color: "$ink", align: "left", lineHeight: 1.28, fitH, ...patch };
}

/** A small label in code letters on a black box: a section name, a number on the corner of a print. */
function stamp(value: string, x: number, y: number, size = 30, patch: Partial<TextElement> = {}): TextElement {
  return {
    id: uid("e"),
    kind: "text",
    x,
    y,
    w: 620,
    rotation: 0,
    text: value,
    font: "mono",
    weight: "bold",
    size,
    color: WHITE,
    bg: BLACK,
    radius: 10,
    padding: Math.round(size * 0.44),
    align: "left",
    lineHeight: 1,
    letterSpacing: 2,
    uppercase: true,
    oneLine: true,
    ...patch,
  };
}

function plate(x: number, y: number, w: number, h: number, fill: ColorValue, radius = 36): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "rect", x, y, w, h, rotation: 0, fill, radius };
}

function mark(stickerId: string, x: number, y: number, w: number, color: ColorValue = "$accent"): StickerElement {
  return { id: uid("e"), kind: "sticker", stickerId, x: Math.round(x), y: Math.round(y), w, rotation: 0, color };
}

/** An emoji on a spiky disc, centred on a point. */
function seal(emoji: string, cx: number, cy: number, d = 230, color: ColorValue = "$card"): Element[] {
  const e = Math.round(d * 0.5);
  return [mark("burst", cx - d / 2, cy - d / 2, d, color), mark(`emoji:${emoji}`, cx - e / 2, cy - e * 0.46, e)];
}

/**
 * A photo as a print in a white frame. Without a photo, a plain card with a
 * mark stands in its place, so the slide is never empty (the empty slot shows
 * "Ajouter une photo" in the editor only).
 */
function print(url: string, x: number, y: number, w: number, h: number, standIn = "star"): Element[] {
  const slot: ImageElement = { id: uid("e"), kind: "image", x, y, w, h, rotation: 0, url, mask: null, border: WHITE };
  if (url) return [slot];
  const m = Math.round(Math.min(w, h) * 0.42);
  return [plate(x - 16, y - 16, w + 32, h + 32, "$card", 16), mark(standIn, x + (w - m) / 2, y + (h - m) / 2, m, "$bg"), slot];
}

/** How many lines a text in capitals takes at this size, and whether its longest word fits at all. */
function wrapped(value: string, tone: Tone, size: number, width: number) {
  const space = SPACE[tone] * size;
  let lines = 1;
  let used = 0;
  let fits = true;
  for (const word of value.trim().split(/\s+/)) {
    const w = measure(word, tone) * size;
    if (w > width) fits = false;
    if (used && used + space + w > width) {
      lines++;
      used = w;
    } else used += (used ? space : 0) + w;
  }
  return { lines, fits };
}

/** Words in capitals set in a box, as large as they go, standing on the bottom of the box. */
function block(value: string, x: number, bottom: number, w: number, maxH: number, color: ColorValue, sizes = [300, 250, 210, 170, 150, 130, 112, 96, 84, 72, 62, 54]) {
  const leading = 1.14;
  let size = sizes[sizes.length - 1];
  let lines = wrapped(value, "bold", size, w * 0.97).lines;
  for (const candidate of sizes) {
    const trial = wrapped(value, "bold", candidate, w * 0.97);
    if (trial.fits && trial.lines * candidate * leading <= maxH) {
      size = candidate;
      lines = trial.lines;
      break;
    }
  }
  const height = Math.min(maxH, lines * size * leading);
  // The last line's letters stand on `bottom`: a box of lines leaves a little air under them.
  const y = Math.round(bottom - height + size * (leading - 1) * 0.5);
  return { id: uid("e"), kind: "text", x, y, w, rotation: 0, text: value, font: "$display", weight: "bold", size, color, align: "left", lineHeight: leading, fitH: maxH } satisfies TextElement;
}

const TOP = 290;
/** "01", "02"… as on the corner of a print. */
export const two = (n: number) => String(n).padStart(2, "0");

function heading(kick: string, light: string, bold: string) {
  const title = duo(light, bold, { top: TOP });
  return { elements: [stamp(kick, EDGE, 150, 34), ...title.elements], bottom: title.bottom };
}

/* ------------------------------------------------------------------ */
/* Slides                                                               */
/* ------------------------------------------------------------------ */

/**
 * The cover: the person's photo as a print with their name on it, their word
 * of the year on a round badge, and the title standing on the bottom.
 */
export function opening(light: string, bold: string, name: string, tag: string, url: string, badge: { label: string; word: string } | null): Element[] {
  const title = column(
    [
      { text: light, tone: "light", size: fit(light, "light", 250) },
      { text: bold, tone: "bold", size: fit(bold, "bold", 470) },
    ],
    { bottom: 1690 },
  );
  // The collage stops above the title, and above the accent of its first line when it has one.
  const clear = title.top - (accented(light) ? title.elements[0].size * 0.3 : 0);
  const x = 130;
  const y = 230;
  const w = 500;
  const h = Math.min(640, clear - y - 150);
  const picture = turn(
    [...print(url, x, y, w, h), stamp(tag, x - 34, y - 40, 34), stamp(name, x + 30, y + h - 44, 34, { w: w + 60 })],
    -5,
    x + w / 2,
    y + h / 2,
  );
  const behind = turn([plate(430, y + 20, 470, h - 20, "$c2", 0)], 7, 665, y + h / 2);
  const cx = 800;
  const cy = y + h - 30;
  const round = badge
    ? turn(
        [
          { id: uid("e"), kind: "shape", shape: "circle", x: cx - 175, y: cy - 175, w: 350, h: 350, rotation: 0, fill: "$accent" } satisfies ShapeElement,
          stamp(badge.label, cx - 140, cy - 96, 27, { w: 280, align: "center", bg: null, color: "$accentInk", padding: 0 }),
          line(badge.word, "bold", cy - 36, fit(badge.word, "bold", 120, 276), { x: cx - 140, w: 280, align: "center", color: "$accentInk" }),
        ],
        8,
        cx,
        cy,
      )
    : seal("✨", cx, cy, 300);
  return [...behind, ...picture, ...round, ...title.elements];
}

/** A figure of the year: "J'ai lu / 12 livres" over a tilted photo. */
export function figure(kick: string, light: string, bold: string, emoji: string, url: string, n: number, text: string): Element[] {
  const head = heading(kick, light, bold);
  const flip = n % 2 === 0;
  const top = Math.max(head.bottom + 110, 880);
  const w = 640;
  const h = Math.min(640, (text ? 1500 : 1620) - top);
  const x = flip ? 130 : 310;
  const tilt = flip ? -4 : 4;
  const back = flip ? x + 130 : x - 130;
  const behind = turn([plate(back, top + 36, w, h, "$accent", 0)], -tilt * 1.5, back + w / 2, top + 36 + h / 2);
  const picture = turn([...print(url, x, top, w, h), stamp(two(n), flip ? x - 30 : x + w - 70, top - 34, 34)], tilt, x + w / 2, top + h / 2);
  const corner = seal(emoji, flip ? x + w + 10 : x - 20, top + h - 60, 250);
  return [...head.elements, ...behind, ...picture, ...corner, ...(text ? [prose(text, 1616, 44, 110)] : [])];
}

/** A favourite: its name in capitals on a tilted card, an emoji in its corner. */
export function poster(kick: string, light: string, bold: string, value: string, emoji: string, text: string, flip = false): Element[] {
  const head = heading(kick, light, bold);
  const top = Math.max(head.bottom + 120, 900);
  const x = 110;
  const w = 860;
  const h = Math.min(700, (text ? 1560 : 1660) - top);
  const cx = x + w / 2;
  const cy = top + h / 2;
  const side = flip ? -1 : 1;
  const behind = turn([plate(x + 20 + side * 14, top - 6, w - 40, h, "$card", 0)], side * 5, cx, cy);
  const front = turn(
    [plate(x, top, w, h, "$accent", 0), ...seal(emoji, x + 135, top + 130, 180, "$accentInk"), block(value, x + 60, top + h - 56, w - 120, h - 286, "$accentInk")],
    side * -3,
    cx,
    cy,
  );
  return [...head.elements, ...behind, ...front, ...(text ? [prose(text, 1622, 44, 110)] : [])];
}

/**
 * A sentence of one's own, as typed, on a white panel. Under it, a row of round
 * icons: what else the year was made of (left out when there is too little).
 */
export function note(kick: string, light: string, bold: string, value: string, emoji: string, icons: string[] = []): Element[] {
  const head = heading(kick, light, bold);
  const top = Math.max(head.bottom + 110, 890);
  const h = 1660 - top;
  const row = icons.length >= 3 ? icons.slice(0, 6) : [];
  const inner = WIDE - 128;
  const room = h - 150 - 70 - (row.length ? 190 : 0);
  // As large as the sentence can be and still sit in its room (the renderer shrinks it if this guess is too bold).
  const size = Math.max(46, Math.min(150, Math.floor(Math.sqrt((inner * room * 0.9) / (Math.max(8, value.length) * 0.48 * 1.2)))));
  const d = 112;
  const discs = row.flatMap((icon, i) => {
    const x = EDGE + 64 + i * (d + 22);
    const y = top + h - 64 - d;
    return [{ id: uid("e"), kind: "shape", shape: "circle", x, y, w: d, h: d, rotation: 0, fill: `$c${(i % 4) + 1}` } satisfies ShapeElement, mark(`emoji:${icon}`, x + (d - 62) / 2, y + (d - 62) / 2 + 2, 62)];
  });
  return [
    ...head.elements,
    plate(EDGE, top, WIDE, h, "$card", 48),
    prose(value, top + 150, size, room, { x: EDGE + 64, w: inner, color: "$cardInk", weight: "bold", lineHeight: 1.2 }),
    ...discs,
    ...turn(seal(emoji, EDGE + WIDE - 130, top + 10, 230, "$accent"), 10, EDGE + WIDE - 130, top + 10),
  ];
}

/** A memory with its own photo: a large print, the memory under it. */
export function memory(kick: string, light: string, bold: string, url: string, text: string, n: number): Element[] {
  const head = heading(kick, light, bold);
  const top = Math.max(head.bottom + 110, 890);
  const w = 700;
  const h = Math.min(text ? 620 : 740, (text ? 1520 : 1650) - top);
  const x = 230;
  const behind = turn([plate(x - 110, top + 30, w, h, "$accent", 0)], 6, x - 110 + w / 2, top + 30 + h / 2);
  const picture = turn([...print(url, x, top, w, h), stamp(two(n), x - 30, top - 34, 34)], -3, x + w / 2, top + h / 2);
  return [...head.elements, ...behind, ...picture, ...(text ? [prose(text, 1606, 44, 120)] : [])];
}

/** A list (the places visited): a wide print, then numbered lines on a panel. */
export function roll(kick: string, light: string, bold: string, items: string[], url: string, text: string): Element[] {
  const head = heading(kick, light, bold);
  const list = items.slice(0, 5);
  const top = head.bottom + 100;
  const rowH = Math.min(130, Math.floor(560 / Math.max(3, list.length)));
  const panelH = list.length * rowH + 50;
  const bottom = text ? 1590 : 1660;
  const photoH = Math.max(200, Math.min(560, bottom - panelH - 70 - top));
  const panelTop = top + photoH + 70;
  const inner = WIDE - 80 - 110;
  const size = Math.min(Math.round(rowH * 0.62), ...list.map((item) => fit(item, "bold", 200, inner)));
  const rows = list.flatMap((item, i) => {
    const rowTop = panelTop + 25 + i * rowH;
    return [
      stamp(two(i + 1), EDGE + 40, Math.round(rowTop + rowH / 2 - 28), 30, { bg: "$cardInk", color: "$card" }),
      line(item, "bold", rowTop + (rowH - size * CAP) / 2, size, { x: EDGE + 40 + 110, w: inner, color: "$cardInk" }),
    ];
  });
  return [
    ...head.elements,
    plate(EDGE, panelTop, WIDE, panelH, "$card", 48),
    ...rows,
    ...turn(print(url, EDGE + 26, top, WIDE - 52, photoH, "sparkle"), -2, CANVAS_W / 2, top + photoH / 2),
    ...(text ? [prose(text, 1620, 42, 110)] : []),
  ];
}

/** One more figure, with no picture: the number as tall as the slide allows. */
export function tally(kick: string, title: string, value: string, unit: string, text: string): Element[] {
  const rows: Row[] = [
    { text: title, tone: "light", size: fit(title, "light", 190) },
    { text: value, tone: "bold", size: fit(value, "bold", 640) },
    { text: unit, tone: "bold", size: fit(unit, "bold", 210) },
  ];
  const probe = column(rows, { top: 0 });
  const floor = text ? 1560 : 1680;
  const stack = column(rows, { top: Math.round(290 + Math.max(0, floor - 290 - probe.bottom) / 2) });
  const number = stack.elements[1];
  const used = EDGE + measure(value, "bold") * number.size;
  // A short number leaves the right of the slide free: something to look at goes there.
  const beside = used < 640 ? turn(seal("✨", (used + CANVAS_W - EDGE) / 2 + 20, number.y + number.size * 0.6, 300), 12, 800, number.y + number.size * 0.6) : [];
  return [stamp(kick, EDGE, 150, 34), ...stack.elements, ...beside, ...(text ? [prose(text, 1606, 44, 120)] : [])];
}

/** The year at a glance: two to four tiles, a number and its name on each. */
export function tiles(kick: string, light: string, bold: string, items: { value: string; label: string }[]): Element[] {
  const head = heading(kick, light, bold);
  const list = items.slice(0, 4);
  const top = head.bottom + 110;
  const gap = 36;
  const rowsCount = list.length <= 2 ? list.length : 2;
  const h = Math.min(400, Math.floor((1670 - top - gap * (rowsCount - 1)) / rowsCount));
  const half = (WIDE - gap) / 2;
  const out: Element[] = [];
  list.forEach((item, i) => {
    // Two tiles: one above the other. Three: a wide one, then two. Four: two by two.
    const wide = list.length <= 2 || (list.length === 3 && i === 0);
    const row = list.length <= 2 ? i : list.length === 3 ? (i === 0 ? 0 : 1) : Math.floor(i / 2);
    const col = wide ? 0 : list.length === 3 ? i - 1 : i % 2;
    const w = wide ? WIDE : half;
    const x = EDGE + col * (half + gap);
    const y = top + row * (h + gap);
    const dark = (row + col) % 2 === 1;
    const ink = dark ? "$accentInk" : "$cardInk";
    const numberSize = fit(item.value, "bold", Math.round(h * 0.56), w - 88);
    const labelSize = fit(item.label, "light", Math.round(h * 0.19), w - 88);
    out.push(
      ...turn(
        [
          plate(x, y, w, h, dark ? "$accent" : "$card", 40),
          line(item.value, "bold", y + 50, numberSize, { x: x + 44, w: w - 88, color: ink }),
          line(item.label, "light", y + h - 46 - labelSize * CAP, labelSize, { x: x + 44, w: w - 88, color: ink }),
        ],
        (i % 2 ? 1 : -1) * 1.5,
        x + w / 2,
        y + h / 2,
      ),
    );
  });
  return [...head.elements, ...out];
}

/** The last slide: a toast on a tilted card, the last words standing on the bottom. */
export function farewell(light: string, bold: string, toast: string, emoji: string): Element[] {
  const title = duo(light, bold, { bottom: 1690 }, 300);
  const x = 130;
  const y = 240;
  const w = 760;
  const h = Math.min(760, title.top - y - 170);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const size = fit(toast, "bold", 290, w - 120);
  return [
    ...turn([plate(x + 60, y + 10, w - 40, h, "$card", 0)], 6, cx + 40, cy),
    ...turn([plate(x, y, w, h, "$accent", 0), ...seal(emoji, x + 170, y + 160, 240, "$accentInk"), line(toast, "bold", y + h - 60 - size * CAP, size, { x: x + 60, w: w - 120, color: "$accentInk" })], -4, cx, cy),
    ...title.elements,
  ];
}
