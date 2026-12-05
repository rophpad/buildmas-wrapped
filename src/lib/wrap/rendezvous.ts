import { dayName, formatDuration, formatNumber, hourLabel, monthName } from "@/lib/format";
import { chart, turn } from "./blocks";
import { type Builder, byDesc, type GenContext, nameOf, pair, sentence } from "./gen-context";
import { type ColorValue, type Element, type ImageElement, type ShapeElement, type StickerElement, type TextElement, uid } from "./types";

/*
 * The "Rendez-vous" layouts of the couple wrap, in the language of a dating
 * app's welcome screens: a heavy headline in black with one line in coral, a
 * small grey sentence under it, then a piece of the app (two choices, date
 * boxes, tilted pills with a round badge), soft shapes cut by the foot of the
 * slide, and full-width buttons.
 */

const EDGE = 72;
const WIDE = 1080 - 2 * EDGE;
const INK = "#161616";
const WHITE = "#FFFFFF";

type Line = string | { accent: string };

function text(value: string, x: number, y: number, w: number, size: number, patch: Partial<TextElement> = {}): TextElement {
  return { id: uid("e"), kind: "text", x: Math.round(x), y: Math.round(y), w: Math.round(w), rotation: 0, text: value, font: "$display", size, color: "$ink", align: "left", lineHeight: 1, ...patch };
}

function rect(x: number, y: number, w: number, h: number, fill: ColorValue, radius: number, patch: Partial<ShapeElement> = {}): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "rect", x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), rotation: 0, fill, radius, ...patch };
}

function circle(x: number, y: number, d: number, fill: ColorValue, patch: Partial<ShapeElement> = {}): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "circle", x: Math.round(x), y: Math.round(y), w: d, h: d, rotation: 0, fill, ...patch };
}

function mark(id: string, x: number, y: number, w: number, rotation = 0, color: ColorValue = "$accent"): StickerElement {
  return { id: uid("e"), kind: "sticker", stickerId: id, x: Math.round(x), y: Math.round(y), w: Math.round(w), rotation, color };
}

/** The headline: a line per entry, one of them in coral. Returns where it ends. */
function title(lines: Line[], y = 150, size = 132) {
  const step = Math.round(size * 1.04);
  const elements = lines.map((line, i) =>
    typeof line === "string" ? text(line, EDGE, y + i * step, WIDE, size, { oneLine: true }) : text(line.accent, EDGE, y + i * step, WIDE, size, { oneLine: true, color: "$accent" }),
  );
  return { elements, bottom: y + lines.length * step };
}

/** The small grey sentence under the headline (the editor can cycle it). */
function note(ctx: GenContext, key: string, vars: Record<string, string | number>, y: number, fitH = 150): TextElement {
  return { ...sentence(ctx, key, vars), x: EDGE, y: Math.round(y), w: Math.round(WIDE * 0.94), size: 40, font: "$body", weight: "normal", color: "$ink", align: "left", lineHeight: 1.3, fitH, opacity: 0.6, bubble: undefined };
}

/** A pill that hugs its words, starting at x. */
function pill(value: string, x: number, y: number, fill: ColorValue, ink: ColorValue, size = 50, rotation = 0): TextElement {
  return text(value, x, y, 1080 - x - 40, size, { font: "$body", weight: "bold", color: ink, bg: fill, padding: 28, oneLine: true, rotation });
}

/** A round badge with an emoji (or a drawing) in it. */
function badge(x: number, y: number, d: number, fill: ColorValue, art: string, rotation = 0): Element[] {
  const e = Math.round(d * (art.startsWith("emoji:") ? 0.56 : 0.5));
  return [circle(x, y, d, fill, { rotation }), mark(art, x + (d - e) / 2, y + (d - e) / 2, e, 0, art.startsWith("emoji:") ? "$accent" : WHITE)];
}

/** A pill with a badge on its left end, like the reasons on a welcome screen. */
function reason(value: string, x: number, y: number, fill: ColorValue, ink: ColorValue, art: string, artFill: ColorValue, rotation = 0, size = 52): Element[] {
  const d = Math.round(size * 2.3);
  return [pill(value, x + d + 12, y + d * 0.12, fill, ink, size, rotation), ...badge(x, y - d * 0.04, d, artFill, art, rotation)];
}

/** A full-width button: a word or two on coral or black. */
function button(value: string, y: number, fill: ColorValue, ink: ColorValue, h = 122): Element[] {
  const size = 44;
  return [rect(EDGE, y, WIDE, h, fill, h / 2), text(value, EDGE + 40, y + (h - size) / 2, WIDE - 80, size, { font: "$body", weight: "bold", color: ink, align: "center", oneLine: true })];
}

/** Two choices side by side, the first one picked. */
function choices(picked: string, other: string, y: number, h = 116): Element[] {
  const w = (WIDE - 24) / 2;
  const size = 42;
  const label = (value: string, x: number, ink: ColorValue) => text(value, x + 30, y + (h - size) / 2, w - 60, size, { font: "$body", weight: "bold", color: ink, align: "center", oneLine: true });
  return [rect(EDGE, y, w, h, "$accent", h / 2), label(picked, EDGE, "$accentInk"), rect(EDGE + w + 24, y, w, h, WHITE, h / 2, { stroke: INK }), label(other, EDGE + w + 24, INK)];
}

/** Boxes like a date field: a figure in each, its name under it. */
function boxes(items: { value: string; label: string }[], y: number, w = 250, h = 190): Element[] {
  const gap = 24;
  return items.flatMap((item, i) => {
    const x = EDGE + i * (w + gap);
    return [
      rect(x, y, w, h, WHITE, 40, { stroke: "#EAE3DA" }),
      text(item.value, x + 16, y + (h - 92) / 2, w - 32, 92, { align: "center", oneLine: true }),
      text(item.label, x, y + h + 18, w, 30, { font: "$body", align: "center", opacity: 0.55, oneLine: true }),
    ];
  });
}

/** A big figure in coral. */
function figure(value: string, y: number, size = 300): TextElement {
  return text(value, EDGE - 8, y, WIDE + 16, size, { color: "$accent", oneLine: true });
}

/** A round photo (shown once added; the shapes behind it stand in until then). */
function photo(x: number, y: number, d: number): ImageElement {
  return { id: uid("e"), kind: "image", x, y, w: d, h: d, rotation: 0, url: "", mask: "circle", border: WHITE };
}

/* Soft shapes at the foot of the slide, cut by its edge. */

type Decor = "bloom" | "rings" | "candles";

const SPRINKLES = [
  [0.2, 0.18, 30],
  [0.62, 0.26, -25],
  [0.35, 0.4, 60],
  [0.7, 0.52, 15],
  [0.25, 0.62, -50],
  [0.58, 0.74, 40],
  [0.4, 0.86, -10],
];

function candle(x: number, y: number, w: number, h: number, fill: ColorValue, digit: string, rotation: number): Element[] {
  const colors = ["$c1", "$c3", WHITE, "$c2"];
  const sprinkles = SPRINKLES.map(([fx, fy, r], i) => rect(x + w * fx, y + h * fy, 46, 16, colors[i % colors.length], 8, { rotation: r }));
  const flame: ShapeElement = { id: uid("e"), kind: "shape", shape: "blob", x: x + w / 2 - 70, y: y - 210, w: 140, h: 190, rotation: 0, fill: "$c1" };
  const core: ShapeElement = { id: uid("e"), kind: "shape", shape: "blob", x: x + w / 2 - 36, y: y - 120, w: 72, h: 96, rotation: 0, fill: "$c4" };
  const shape: ShapeElement = { id: uid("e"), kind: "shape", shape: "arch", x, y, w, h, rotation: 0, fill };
  const parts = [flame, core, shape, ...sprinkles, ...(digit ? [text(digit, x, y + 60, w, Math.round(w * 0.9), { align: "center", color: WHITE, oneLine: true })] : [])];
  return turn(parts, rotation, x + w / 2, y + h / 2);
}

function decor(kind: Decor, top: number, digits = ""): Element[] {
  if (kind === "bloom") {
    return [
      circle(-200, top + 140, 820, "$c1"),
      { id: uid("e"), kind: "shape", shape: "blob", x: 470, y: top - 10, w: 700, h: 660, rotation: 12, fill: "$c2" } satisfies ShapeElement,
      circle(380, top + 330, 200, "$c4"),
      mark("heart", 760, top + 250, 230, 14, WHITE),
    ];
  }
  if (kind === "rings") {
    return [
      circle(-150, top + 40, 560, "$c3"),
      circle(-10, top + 180, 280, "$bg"),
      circle(640, top + 230, 480, "$c4"),
      circle(250, top + 420, 400, "$c2"),
      mark("heart", 560, top - 30, 300, -12, "$c1"),
      circle(880, top + 60, 140, "$c1"),
    ];
  }
  const [first, second] = digits.length === 2 ? [digits[0], digits[1]] : ["", ""];
  return [...candle(150, top + 260, 300, 900, "$c4", first, -6), ...candle(610, top + 300, 300, 860, "$c2", second, 5)];
}

/* ------------------------------------------------------------------ */
/* Slides                                                               */
/* ------------------------------------------------------------------ */

function after(head: { bottom: number }, gap = 30) {
  return head.bottom + gap;
}

export const RENDEZVOUS: Record<string, Builder> = {
  cover: (ctx) => {
    const { a, b } = pair(ctx);
    const total = formatNumber(ctx.stats.totalMessages);
    const head = title([a, { accent: `& ${b}` }], 260, 150);
    return {
      elements: [
        pill(`Wrap ${ctx.year}`, EDGE + 28, 140, INK, WHITE, 32),
        ...head.elements,
        note(ctx, "cover_couple", { a, b, total }, after(head), 130),
        ...button(`${total} messages`, 790, "$accent", "$accentInk"),
        ...button("Notre année à deux", 932, INK, WHITE),
        ...decor("bloom", 1180),
        photo(330, 1240, 420),
      ],
    };
  },

  total: (ctx) => {
    const s = ctx.stats;
    if (!s.totalMessages) return null;
    const perDay = formatNumber(s.totalMessages / Math.max(1, s.daysInPeriod));
    const head = title(["Vous vous", { accent: "êtes écrit" }]);
    return {
      elements: [
        ...head.elements,
        figure(formatNumber(s.totalMessages), after(head, 40)),
        ...reason("messages", EDGE, 860, "$c2", INK, "emoji:💌", WHITE, -4),
        ...reason(`${perDay} par jour`, 250, 1030, "$c3", WHITE, "emoji:💬", "$c4", 3),
        ...reason(`en ${ctx.year}`, 120, 1200, "$accent", WHITE, "emoji:📅", WHITE, -2),
        note(ctx, "total", { total: formatNumber(s.totalMessages), year: ctx.year, perDay }, 1390, 150),
        ...decor("rings", 1560),
      ],
    };
  },

  split: (ctx) => {
    if (ctx.stats.people.length < 2) return null;
    const [top, other] = byDesc(ctx.stats.people, (p) => p.messages);
    const even = Math.abs(top.pct - other.pct) <= 4;
    const vars = { top: nameOf(ctx, top.id), other: nameOf(ctx, other.id), pct: top.pct, otherPct: other.pct, pctA: top.pct, pctB: other.pct };
    const head = title(["Qui parle", { accent: "le plus ?" }]);
    return {
      elements: [
        ...head.elements,
        note(ctx, even ? "split_even" : "split", vars, after(head)),
        ...choices(`${vars.top} · ${top.pct} %`, `${vars.other} · ${other.pct} %`, 700),
        rect(EDGE, 870, WIDE, 44, WHITE, 22, { stroke: INK }),
        rect(EDGE, 870, Math.max(44, (WIDE * top.pct) / 100), 44, "$accent", 22, { stroke: INK }),
        ...decor("rings", 1180),
      ],
    };
  },

  busiest_month: (ctx) => {
    const m = ctx.stats.busiestMonth;
    if (!m) return null;
    const head = title(["Votre mois", { accent: monthName(m.label) }]);
    return {
      elements: [
        ...head.elements,
        note(ctx, "busiest_month", { month: monthName(m.label), count: formatNumber(m.value) }, after(head)),
        rect(EDGE, 700, WIDE, 580, WHITE, 48),
        chart("bar", "perMonth", EDGE + 44, 740, WIDE - 88, 500, [INK, "$accent", INK]),
        ...decor("bloom", 1400),
      ],
    };
  },

  favorite_hour: (ctx) => {
    const h = ctx.stats.favoriteHour;
    if (h === null) return null;
    const head = title(["Votre heure", { accent: "préférée" }]);
    return {
      elements: [
        ...head.elements,
        note(ctx, "favorite_hour", { hour: hourLabel(h) }, after(head)),
        ...boxes(
          [
            { value: String(h).padStart(2, "0"), label: "Heure" },
            { value: "00", label: "Minute" },
          ],
          690,
        ),
        ...badge(EDGE + 2 * 274 + 20, 700, 170, "$c2", "emoji:⏰", 8),
        ...decor("candles", 1000),
      ],
    };
  },

  morning_first: (ctx) => {
    const s = ctx.stats;
    if (!s.morningDays || s.people.length < 2) return null;
    const [winner, loser] = byDesc(s.people, (p) => p.morningFirst);
    const pct = Math.round((winner.morningFirst / s.morningDays) * 100);
    const vars = { winner: nameOf(ctx, winner.id), loser: nameOf(ctx, loser.id), pct, days: winner.morningFirst, total: s.morningDays };
    const head = title(["Qui dit", { accent: "bonjour" }, "en premier ?"], 150, 124);
    return {
      elements: [
        ...head.elements,
        note(ctx, "morning_first", vars, after(head), 120),
        ...choices(vars.winner, vars.loser, 760),
        figure(`${pct} %`, 930, 260),
        ...decor("rings", 1260),
        ...badge(800, 1150, 170, WHITE, "emoji:☀️", -8),
      ],
    };
  },

  reply_speed: (ctx) => {
    const ranked = ctx.stats.people.filter((p) => p.medianReplyMs !== null && p.replies >= 3).sort((a, b) => a.medianReplyMs! - b.medianReplyMs!);
    if (ranked.length < 2) return null;
    const fast = ranked[0];
    const slow = ranked[ranked.length - 1];
    const vars = { fast: nameOf(ctx, fast.id), slow: nameOf(ctx, slow.id), fastTime: formatDuration(fast.medianReplyMs), slowTime: formatDuration(slow.medianReplyMs) };
    const head = title(["Réponse", { accent: "éclair" }]);
    const row = (y: number, name: string, time: string, art: string, fill: ColorValue): Element[] => [
      rect(EDGE, y, WIDE, 220, WHITE, 48),
      ...badge(EDGE + 36, y + 35, 150, fill, art),
      text(name, EDGE + 220, y + 44, WIDE - 260, 38, { font: "$body", opacity: 0.6, oneLine: true }),
      text(time, EDGE + 220, y + 96, WIDE - 260, 92, { oneLine: true }),
    ];
    return {
      elements: [
        ...head.elements,
        note(ctx, "reply_speed", vars, after(head)),
        ...row(690, vars.fast, vars.fastTime, "emoji:⚡", "$c2"),
        ...row(940, vars.slow, vars.slowTime, "emoji:🐢", "$c4"),
        ...decor("bloom", 1330),
      ],
    };
  },

  night_owls: (ctx) => {
    const s = ctx.stats;
    if (!s.nightMessages) return null;
    const [owl] = byDesc(s.people, (p) => p.nightMessages);
    const head = title(["Les oiseaux", { accent: "de nuit" }]);
    return {
      elements: [
        ...head.elements,
        figure(formatNumber(s.nightMessages), after(head, 40)),
        pill("messages entre minuit et 4 h", EDGE + 28, 820, INK, WHITE, 42),
        note(ctx, "night_owls", { count: formatNumber(s.nightMessages), owl: nameOf(ctx, owl.id), owlCount: formatNumber(owl.nightMessages) }, 980),
        ...decor("rings", 1250),
        ...badge(780, 1130, 180, WHITE, "emoji:🦉", 8),
      ],
    };
  },

  streak: (ctx) => {
    const st = ctx.stats.longestStreak;
    if (st.days < 2 || !st.from || !st.to) return null;
    const digits = String(st.days);
    const head = title(["Sans un jour", { accent: "de pause" }]);
    return {
      elements: [
        ...head.elements,
        note(ctx, "streak", { days: st.days, from: dayName(st.from), to: dayName(st.to) }, after(head)),
        ...reason(`${st.days} jours d'affilée`, EDGE, 690, "$accent", WHITE, "emoji:🔥", WHITE, -3, 56),
        ...(digits.length === 2 ? [] : [figure(digits, 860, 240)]),
        ...decor("candles", 960, digits),
      ],
    };
  },

  top_emojis: (ctx) => {
    const top = ctx.stats.topEmojis.slice(0, 4);
    if (!top.length) return null;
    const head = title(["Vos", { accent: "emojis" }]);
    const fills: [ColorValue, ColorValue][] = [
      ["$accent", WHITE],
      ["$c2", INK],
      ["$c3", WHITE],
      [INK, WHITE],
    ];
    const xs = [EDGE, 300, 130, 380];
    const tilt = [-4, 3, -2, 4];
    return {
      elements: [
        ...head.elements,
        note(ctx, "top_emojis", { emoji: top[0].label, count: formatNumber(top[0].value) }, after(head)),
        ...top.flatMap((e, i) => reason(`× ${formatNumber(e.value)}`, xs[i], 680 + i * 190, fills[i][0], fills[i][1], `emoji:${e.label}`, WHITE, tilt[i], 58)),
        ...decor("bloom", 1500),
      ],
    };
  },

  top_words: (ctx) => {
    const top = ctx.stats.topWords.slice(0, 5);
    if (!top.length) return null;
    const head = title(["Vos mots", { accent: "de l'année" }]);
    const fills: [ColorValue, ColorValue][] = [
      ["$accent", WHITE],
      ["$c2", INK],
      ["$c3", WHITE],
      [WHITE, INK],
      ["$c4", INK],
    ];
    const xs = [EDGE, 220, 110, 280, 150];
    const tilt = [-3, 2, -2, 3, -1];
    return {
      elements: [
        ...head.elements,
        note(ctx, "top_words", { word: top[0].label, count: formatNumber(top[0].value) }, after(head)),
        ...decor("bloom", 1580),
        ...top.flatMap((w, i) => [
          pill(`${w.label} · ${formatNumber(w.value)}`, xs[i] + 150, 690 + i * 170, fills[i][0], fills[i][1], 50, tilt[i]),
          circle(xs[i], 676 + i * 170, 124, INK, { rotation: tilt[i] }),
          text(String(i + 1), xs[i], 676 + i * 170 + 26, 124, 72, { align: "center", color: WHITE, rotation: tilt[i] }),
        ]),
      ],
    };
  },

  love: (ctx) => {
    const l = ctx.stats.love;
    if (!l.total) return null;
    const head = title(["Mots", { accent: "doux" }]);
    const first = l.firstILoveYou;
    const elements: Element[] = [...head.elements, note(ctx, "love", { count: formatNumber(l.total) }, after(head), 110)];
    if (first) {
      const [year, month, day] = first.split("-");
      elements.push(
        mark("heart", 300, 600, 480, -6, "$accent"),
        text(formatNumber(l.total), 380, 740, 320, 120, { color: WHITE, align: "center", oneLine: true, rotation: -6 }),
        text("Premier « je t'aime »", EDGE, 1150, WIDE, 56, { oneLine: true }),
        ...boxes(
          [
            { value: day, label: "Jour" },
            { value: month, label: "Mois" },
            { value: year, label: "Année" },
          ],
          1240,
          290,
        ),
        note(ctx, "love_first", { date: dayName(first), who: nameOf(ctx, l.firstILoveYouBy) }, 1530, 120),
      );
    } else {
      elements.push(mark("heart", 160, 640, 760, -6, "$accent"), text(formatNumber(l.total), 260, 860, 560, 190, { color: WHITE, align: "center", oneLine: true, rotation: -6 }), ...decor("rings", 1450));
    }
    return { elements };
  },

  media: (ctx) => {
    const m = ctx.stats.media;
    const photos = m.photos + m.videos + m.media;
    if (!m.voice && !photos) return null;
    const [voiceTop] = byDesc(ctx.stats.people, (p) => p.voice);
    const vars = { voice: formatNumber(m.voice), photos: formatNumber(photos), voiceTop: nameOf(ctx, voiceTop?.id), voiceTopCount: formatNumber(voiceTop?.voice ?? 0) };
    const head = title(["Pas que", { accent: "des mots" }]);
    const w = (WIDE - 24) / 2;
    const box = (x: number, value: string, label: string, art: string, fill: ColorValue): Element[] => [
      rect(x, 690, w, 400, WHITE, 48),
      ...badge(x + 36, 726, 130, fill, art),
      text(value, x + 36, 900, w - 72, 104, { oneLine: true }),
      text(label, x + 36, 1020, w - 72, 36, { font: "$body", opacity: 0.6, oneLine: true }),
    ];
    return {
      elements: [
        ...head.elements,
        note(ctx, "media", vars, after(head)),
        ...box(EDGE, vars.voice, "vocaux", "emoji:🎙️", "$c2"),
        ...box(EDGE + w + 24, vars.photos, "photos & médias", "emoji:📸", "$c4"),
        ...decor("rings", 1300),
      ],
    };
  },

  good_night: (ctx) => {
    const s = ctx.stats;
    if (!s.goodNight) return null;
    const [top] = byDesc(s.people, (p) => p.goodNight);
    const head = title(["Dors", { accent: "bien" }]);
    return {
      elements: [
        ...head.elements,
        figure(formatNumber(s.goodNight), after(head, 40)),
        pill("« bonne nuit »", EDGE + 28, 820, INK, WHITE, 46),
        note(ctx, "good_night", { count: formatNumber(s.goodNight), top: nameOf(ctx, top.id), topCount: formatNumber(top.goodNight) }, 980),
        circle(560, 1240, 560, "$c3"),
        circle(700, 1180, 520, "$bg"),
        mark("sparkle", 220, 1300, 120, 0, "$c1"),
        mark("star", 380, 1480, 90, 12, "$c4"),
        mark("sparkle", 160, 1600, 80, 0, "$c2"),
      ],
    };
  },

  closing: (ctx) => {
    const total = formatNumber(ctx.stats.totalMessages);
    const head = title([`À ${Number(ctx.year) + 1}`, { accent: "ensemble !" }], 150, 140);
    return {
      elements: [
        ...head.elements,
        note(ctx, "closing_couple", { total }, after(head), 130),
        ...button(`${total} messages plus tard`, 660, "$accent", "$accentInk"),
        ...button("À l'année prochaine", 802, INK, WHITE),
        ...decor("bloom", 1060),
        photo(320, 1140, 440),
      ],
    };
  },
};
