import { turn } from "./blocks";
import { CANVAS_W, type ColorValue, type Element, type ImageElement, type ShapeElement, type StickerElement, type TextElement, uid } from "./types";

/*
 * The "Cartoon" layouts of the basketball wrap.
 *
 * Everything is a sticker: fat round letters in one flat colour on another,
 * cards and pills with a black line around them and a hard black shadow, and
 * drawings in thick black lines (a ball, a hoop, a shoe…). A slide reads from
 * the top: a score bar, the question in huge letters, the answer on a card or
 * as a giant word with a drawing beside it, then one sentence in a white box.
 */

const EDGE = 64;
const WIDE = CANVAS_W - 2 * EDGE;
const INK = "#111111";

function rect(x: number, y: number, w: number, h: number, fill: ColorValue, radius: number, stroke: ColorValue | null = INK): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "rect", x, y, w, h, rotation: 0, fill, radius, stroke };
}

/** A flat piece with a black line around it and a hard shadow. */
function piece(x: number, y: number, w: number, h: number, fill: ColorValue, radius = 48): Element[] {
  return [rect(x + 9, y + 13, w, h, INK, radius, null), rect(x, y, w, h, fill, radius)];
}

function drawing(id: string, x: number, y: number, w: number, rotation = 0, color: ColorValue = "$accent"): StickerElement {
  return { id: uid("e"), kind: "sticker", stickerId: id, x: Math.round(x), y: Math.round(y), w, rotation, color };
}

function write(value: string, y: number, size: number, patch: Partial<TextElement> = {}): TextElement {
  return { id: uid("e"), kind: "text", x: EDGE, y, w: WIDE, rotation: 0, text: value, font: "$display", size, color: "$ink", align: "center", lineHeight: 0.95, ...patch };
}

/** The bar at the top, like a scoreboard: a word on each side, the subject in the middle. */
function bar(left: string, middle: string, right: string): Element[] {
  const y = 140;
  const h = 104;
  const side = { font: "$body" as const, weight: "bold" as const, color: "$cardInk", uppercase: true, letterSpacing: 1, oneLine: true, lineHeight: 1 };
  return [
    ...piece(EDGE, y, WIDE, h, "$card", h / 2),
    write(left, y + 36, 30, { ...side, x: EDGE + 50, w: 250, align: "left" }),
    write(middle, y + 28, 44, { x: EDGE + 300, w: WIDE - 600, color: "$cardInk", uppercase: true, oneLine: true, lineHeight: 1 }),
    write(right, y + 36, 30, { ...side, x: EDGE + WIDE - 300, w: 250, align: "right" }),
  ];
}

/** The question, in letters as large as its length allows. */
function shout(value: string, y = 318, fitH = 380): TextElement {
  const size = value.length <= 7 ? 240 : value.length <= 12 ? 200 : value.length <= 20 ? 164 : 132;
  return write(value, y, size, { fitH });
}

/** One sentence in a white box, at the foot of the slide. */
function caption(value: string, y = 1410, fitH = 250): TextElement {
  return write(value, y, 46, { font: "$body", weight: "bold", color: "$cardInk", bg: "$card", outline: INK, radius: 44, padding: 38, lineHeight: 1.28, fitH });
}

/** A pill like a button: a few words in capitals. */
function button(value: string, y: number, size = 62, rotation = -3): TextElement {
  return write(value, y, size, { color: "$accentInk", bg: "$accent", outline: INK, radius: 80, padding: 30, uppercase: true, oneLine: true, lineHeight: 1, rotation });
}

/** A card in front of two others fanned out behind it, with words (and an emoji above them, if any). */
function hand(value: string, top: number, emoji = ""): Element[] {
  const w = 720;
  const h = 520;
  const x = (CANVAS_W - w) / 2;
  const cx = CANVAS_W / 2;
  const cy = top + h / 2;
  const room = emoji ? h - 290 : h - 120;
  const size = value.length <= 8 ? 170 : value.length <= 13 ? 132 : value.length <= 20 ? 110 : 92;
  const lines = Math.max(1, Math.ceil((value.length * 0.64 * size) / (w - 120)));
  const height = Math.min(room, lines * size * 0.95);
  const textTop = emoji ? top + 250 + (room - height) / 2 : top + (h - height) / 2;
  return [
    ...turn([rect(x, top, w, h, "$c2", 44)], -10, cx, cy + 200),
    ...turn([rect(x, top, w, h, "$c3", 44)], 9, cx, cy + 200),
    ...turn(
      [
        ...piece(x, top, w, h, "$accent", 44),
        rect(x + 20, top + 20, w - 40, h - 40, "$accent", 28),
        ...(emoji ? [drawing(`emoji:${emoji}`, cx - 100, top + 56, 200)] : []),
        write(value, Math.round(textTop), size, { x: x + 60, w: w - 120, color: "$accentInk", fitH: room }),
      ],
      -2,
      cx,
      cy,
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* Slides                                                               */
/* ------------------------------------------------------------------ */

export type Score = { left: string; middle: string; right: string };

/** The cover: the player's name, their jersey with its number (or their photo), a ball and a hoop around it. */
export function opening(score: Score, name: string, jersey: string, url: string, text: string): Element[] {
  const top = 700;
  const shirt = (x: number, y: number, w: number, rotation: number): Element[] =>
    turn(
      [
        drawing("jersey", x, y, w),
        ...(jersey ? [write(jersey, Math.round(y + w * 0.3), Math.round(w * 0.42), { x, w, color: "$accentInk", oneLine: true, lineHeight: 1 })] : [drawing("ball", x + w * 0.31, y + w * 0.36, Math.round(w * 0.38))]),
      ],
      rotation,
      x + w / 2,
      y + w / 2,
    );
  const photo: ImageElement = { id: uid("e"), kind: "image", x: 270, y: top, w: 540, h: 540, rotation: 0, url, mask: "circle", border: INK };
  const hero = url
    ? [photo, ...shirt(110, top + 300, 270, -12), drawing("ball", 720, top - 30, 230, 14)]
    : [drawing("hoop", 96, top - 10, 250, -10), ...shirt(280, top + 20, 520, 0), drawing("ball", 720, top + 330, 250, 14)];
  return [...bar(score.left, score.middle, score.right), shout(name, 310, 330), ...hero, caption(text, 1410, 230)];
}

/** An answer in a word or two, on a card, with a drawing on its corner. */
export function answer(score: Score, title: string, value: string, art: string, text: string, flip = false): Element[] {
  const top = 830;
  return [
    ...bar(score.left, score.middle, score.right),
    shout(title),
    ...hand(value, top),
    drawing(art, flip ? 36 : 794, top - 120, 250, flip ? -14 : 14),
    ...(text ? [caption(text)] : []),
  ];
}

/** An answer that is a figure: giant, with what it counts on a button under it. */
export function figure(score: Score, title: string, value: string, unit: string, art: string, text: string, flip = false): Element[] {
  return [
    ...bar(score.left, score.middle, score.right),
    shout(title, 318, 300),
    write(value, 690, 380, { oneLine: true, lineHeight: 1 }),
    // The drawing and the button share a line: one on each side.
    { ...button(unit, 1150, 62, flip ? 3 : -3), x: flip ? 350 : EDGE, w: WIDE - 286 },
    drawing(art, flip ? 80 : 750, 1070, 250, flip ? -12 : 12),
    ...(text ? [caption(text)] : []),
  ];
}

/** The player's profile: its emoji and its name on the card. */
export function profile(score: Score, title: string, emoji: string, value: string, text: string): Element[] {
  return [...bar(score.left, score.middle, score.right), shout(title, 318, 330), ...hand(value, 830, emoji), caption(text)];
}

/** The player card: four ratings out of `max`, each with its gauge. */
export function ratings(score: Score, title: string, rows: { label: string; value: number }[], max: number, text: string): Element[] {
  const top = 640;
  const gap = 34;
  const h = Math.floor((1330 - top - gap * (rows.length - 1)) / Math.max(1, rows.length));
  const gaugeX = EDGE + 500;
  const gaugeW = WIDE - 500 - 46;
  const gaugeH = 44;
  return [
    ...bar(score.left, score.middle, score.right),
    shout(title, 318, 250),
    ...rows.flatMap((row, i) => {
      const y = top + i * (h + gap);
      const gy = Math.round(y + (h - gaugeH) / 2);
      return [
        ...piece(EDGE, y, WIDE, h, "$card", 40),
        write(String(row.value), Math.round(y + h / 2 - 50), 100, { x: EDGE + 30, w: 180, color: "$cardInk", oneLine: true, lineHeight: 1 }),
        write(row.label, Math.round(y + h / 2 - 30), 60, { x: EDGE + 220, w: 270, color: "$cardInk", align: "left", oneLine: true, lineHeight: 1 }),
        rect(gaugeX, gy, gaugeW, gaugeH, "$bg", gaugeH / 2),
        rect(gaugeX, gy, Math.max(gaugeH, Math.round((gaugeW * row.value) / max)), gaugeH, "$accent", gaugeH / 2),
      ];
    }),
    caption(text),
  ];
}

/** The last slide: a dare, a row of round drawings running off both edges, and what to do next. */
export function farewell(score: Score, title: string, text: string): Element[] {
  const arts = ["sneaker", "ball", "trophy", "hoop", "whistle"];
  const d = 210;
  const y = 900;
  const row = arts.flatMap((art, i) => {
    const x = -62 + i * (d + 38);
    return [
      { id: uid("e"), kind: "shape", shape: "circle", x, y, w: d, h: d, rotation: 0, fill: `$c${((i + 1) % 4) + 1}`, stroke: INK } satisfies ShapeElement,
      drawing(art, x + 42, y + 42, d - 84, 0, "$accent"),
    ];
  });
  return [...bar(score.left, score.middle, score.right), shout(title, 330, 480), ...row, caption(text, 1290, 330)];
}
