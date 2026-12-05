import { dayName, formatDuration, formatNumber, hourLabel, monthName } from "@/lib/format";
import { chart, turn } from "./blocks";
import { type Builder, byDesc, type GenContext, nameOf, pair, sentence } from "./gen-context";
import { type ColorValue, type Element, type ImageElement, type ShapeElement, type StickerElement, type TextElement, uid } from "./types";

/*
 * The "Néon" layouts of the couple wrap, in the language of a party-game
 * app's store screens: a night-purple slide lit from below, narrow rounded
 * capitals that glow, game cards fanned out with an emoji on each, glassy
 * bars with a white icon tile, and numbered tiles.
 */

const EDGE = 72;
const WIDE = 1080 - 2 * EDGE;
const WHITE = "#FFFFFF";
const CARD = "#B85AF5";
const CARD_DEEP = "#6F23C4";
const CARD_LINE = "#E5B0FF";
const GLASS = "#2C0B42";
const GLASS_DEEP = "#47145F";
const GLASS_LINE = "#9B4FD6";
const HALO = "#B64DFF";

function text(value: string, x: number, y: number, w: number, size: number, patch: Partial<TextElement> = {}): TextElement {
  return { id: uid("e"), kind: "text", x: Math.round(x), y: Math.round(y), w: Math.round(w), rotation: 0, text: value, font: "$display", size, color: WHITE, align: "center", lineHeight: 1, ...patch };
}

function rect(x: number, y: number, w: number, h: number, fill: ColorValue, radius: number, patch: Partial<ShapeElement> = {}): ShapeElement {
  return { id: uid("e"), kind: "shape", shape: "rect", x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), rotation: 0, fill, radius, ...patch };
}

function mark(id: string, x: number, y: number, w: number): StickerElement {
  return { id: uid("e"), kind: "sticker", stickerId: id, x: Math.round(x), y: Math.round(y), w: Math.round(w), rotation: 0, color: "$accent" };
}

/** The headline: narrow rounded letters that glow. */
function headline(value: string, y = 170, size = 150, fitH = 330): TextElement {
  return text(value, EDGE, y, WIDE, size, { color: "$ink", glow: "$ink", lineHeight: 0.98, fitH });
}

/** A sentence in plain white (the editor can cycle it). */
function caption(ctx: GenContext, key: string, vars: Record<string, string | number>, y: number, fitH = 150): TextElement {
  return { ...sentence(ctx, key, vars), x: EDGE + 30, y: Math.round(y), w: WIDE - 60, size: 42, font: "$body", weight: "normal", color: WHITE, align: "center", lineHeight: 1.3, fitH, opacity: 0.88, bubble: undefined };
}

/** A big figure in white with a purple halo. */
function figure(value: string, y: number, size = 320): TextElement {
  return text(value, EDGE - 20, y, WIDE + 40, size, { glow: HALO, oneLine: true });
}

/** A game card: its name at the top, an emoji in the middle. Its top left is (x, y). */
function card(x: number, y: number, w: number, h: number, label: string, emoji: string): Element[] {
  const e = Math.round(w * 0.46);
  return [
    rect(x, y, w, h, CARD, 34, { fill2: CARD_DEEP, stroke: CARD_LINE, glow: HALO }),
    text(label, x + 24, y + 30, w - 48, Math.round(w * 0.13), { font: "$body", weight: "bold", lineHeight: 1.12, fitH: Math.round(h * 0.34) }),
    ...(emoji ? [mark(`emoji:${emoji}`, x + (w - e) / 2, y + h - e - Math.round(h * 0.12), e)] : []),
  ];
}

/** Cards fanned out from a point under them, like a hand of cards. */
function fan(items: { label: string; emoji: string }[], pivotX: number, pivotY: number, w = 300, h = 420): Element[] {
  const n = items.length;
  const spread = n <= 2 ? 22 : n === 3 ? 18 : 15;
  // The middle card comes last, on top.
  const order = items.map((_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
  return order.flatMap((i) => {
    const angle = (i - (n - 1) / 2) * spread;
    const lift = Math.abs(i - (n - 1) / 2) * 30;
    return turn(card(pivotX - w / 2, pivotY - h - 140 + lift, w, h, items[i].label, items[i].emoji), angle, pivotX, pivotY + 200);
  });
}

/** A glassy bar with a white tile holding an emoji, then words. */
function bar(value: string, emoji: string, x: number, y: number, w: number, rotation = 0, h = 136): Element[] {
  const tile = h - 40;
  const parts: Element[] = [
    rect(x, y, w, h, GLASS, 30, { fill2: GLASS_DEEP, stroke: GLASS_LINE, glow: "#8F3BE6" }),
    rect(x + 20, y + 20, tile, tile, WHITE, 22),
    mark(`emoji:${emoji}`, x + 20 + tile * 0.16, y + 20 + tile * 0.16, tile * 0.68),
    text(value, x + tile + 50, y + (h - 46) / 2, w - tile - 80, 46, { font: "$body", weight: "bold", align: "left", oneLine: true }),
  ];
  return rotation ? turn(parts, rotation, x + w / 2, y + h / 2) : parts;
}

/** A numbered tile. */
function tile(value: string, x: number, y: number, d: number): Element[] {
  return [rect(x, y, d, d, CARD, 30, { fill2: CARD_DEEP, stroke: CARD_LINE, glow: HALO }), text(value, x, y + d * 0.17, d, Math.round(d * 0.66), { glow: WHITE, oneLine: true })];
}

/** Small cards drifting in the dark, out of focus. */
function drift(items: [string, number, number, number, number][]): Element[] {
  return items.flatMap(([emoji, x, y, w, angle]) => turn(card(x, y, w, Math.round(w * 1.1), "", emoji), angle, x + w / 2, y + w / 2).map((el) => ({ ...el, opacity: 0.5 })));
}

/** A round photo with a ring of light (shown once added). */
function photo(x: number, y: number, d: number): Element[] {
  const image: ImageElement = { id: uid("e"), kind: "image", x, y, w: d, h: d, rotation: 0, url: "", mask: "circle", border: CARD_LINE };
  const ring: ShapeElement = { id: uid("e"), kind: "shape", shape: "circle", x, y, w: d, h: d, rotation: 0, fill: CARD, fill2: CARD_DEEP, stroke: CARD_LINE, glow: HALO };
  return [ring, mark("emoji:💜", x + d * 0.3, y + d * 0.3, d * 0.4), image];
}

/* ------------------------------------------------------------------ */
/* Slides                                                               */
/* ------------------------------------------------------------------ */

export const NEON: Record<string, Builder> = {
  cover: (ctx) => {
    const { a, b } = pair(ctx);
    const s = ctx.stats;
    const total = formatNumber(s.totalMessages);
    const cards = [
      { label: "Fous rires", value: s.laughs, emoji: "😂" },
      { label: "Mots doux", value: s.love.total, emoji: "❤️" },
      { label: "Messages", value: s.totalMessages, emoji: "💬" },
      { label: "Vocaux", value: s.media.voice, emoji: "🎙️" },
      { label: "Bonne nuit", value: s.goodNight, emoji: "🌙" },
    ]
      .filter((c) => c.value > 0)
      .map((c) => ({ label: `${c.label}\n${formatNumber(c.value)}`, emoji: c.emoji }));
    return {
      elements: [
        ...drift([
          ["😍", 860, 36, 140, 18],
          ["🔥", 40, 760, 130, -20],
        ]),
        headline(`${a} & ${b}`, 200, 170, 380),
        caption(ctx, "cover_couple", { a, b, total }, 620, 130),
        ...fan(cards, 540, 1660),
      ],
    };
  },

  total: (ctx) => {
    const s = ctx.stats;
    if (!s.totalMessages) return null;
    const perDay = formatNumber(s.totalMessages / Math.max(1, s.daysInPeriod));
    return {
      elements: [
        ...drift([["💌", 840, 1540, 160, 16]]),
        headline("Vous vous êtes écrit"),
        figure(formatNumber(s.totalMessages), 600),
        ...bar("messages envoyés", "💬", 110, 1000, 760, -3),
        ...bar(`${perDay} par jour`, "📅", 230, 1180, 700, 3),
        caption(ctx, "total", { total: formatNumber(s.totalMessages), year: ctx.year, perDay }, 1440),
      ],
    };
  },

  split: (ctx) => {
    if (ctx.stats.people.length < 2) return null;
    const [top, other] = byDesc(ctx.stats.people, (p) => p.messages);
    const even = Math.abs(top.pct - other.pct) <= 4;
    const vars = { top: nameOf(ctx, top.id), other: nameOf(ctx, other.id), pct: top.pct, otherPct: other.pct, pctA: top.pct, pctB: other.pct };
    return {
      elements: [
        headline("Qui parle le plus ?"),
        ...bar(`${vars.top} · ${top.pct} %`, "👑", 90, 640, 860, -3, 160),
        ...bar(`${vars.other} · ${other.pct} %`, "💬", 130, 850, 820, 3, 160),
        rect(EDGE, 1120, WIDE, 60, GLASS, 30, { stroke: GLASS_LINE }),
        rect(EDGE, 1120, Math.max(60, (WIDE * top.pct) / 100), 60, CARD, 30, { fill2: "#FF5BD8", glow: HALO }),
        caption(ctx, even ? "split_even" : "split", vars, 1320),
      ],
    };
  },

  busiest_month: (ctx) => {
    const m = ctx.stats.busiestMonth;
    if (!m) return null;
    return {
      elements: [
        headline(`Mois record : ${monthName(m.label)}`),
        rect(EDGE, 600, WIDE, 640, GLASS, 44, { fill2: GLASS_DEEP, stroke: GLASS_LINE, glow: "#8F3BE6" }),
        chart("bar", "perMonth", EDGE + 44, 640, WIDE - 88, 560, [WHITE, "$ink", WHITE]),
        caption(ctx, "busiest_month", { month: monthName(m.label), count: formatNumber(m.value) }, 1340),
      ],
    };
  },

  favorite_hour: (ctx) => {
    const h = ctx.stats.favoriteHour;
    if (h === null) return null;
    return {
      elements: [
        headline("Votre heure préférée"),
        figure(hourLabel(h), 520, 300),
        rect(EDGE, 900, WIDE, 470, GLASS, 44, { fill2: GLASS_DEEP, stroke: GLASS_LINE, glow: "#8F3BE6" }),
        chart("hours", "perHour", EDGE + 40, 930, WIDE - 80, 410, [WHITE, "$ink", WHITE]),
        caption(ctx, "favorite_hour", { hour: hourLabel(h) }, 1450),
      ],
    };
  },

  morning_first: (ctx) => {
    const s = ctx.stats;
    if (!s.morningDays || s.people.length < 2) return null;
    const [winner, loser] = byDesc(s.people, (p) => p.morningFirst);
    const pct = Math.round((winner.morningFirst / s.morningDays) * 100);
    const vars = { winner: nameOf(ctx, winner.id), loser: nameOf(ctx, loser.id), pct, days: winner.morningFirst, total: s.morningDays };
    return {
      elements: [
        ...drift([["☕", 70, 1500, 150, -14]]),
        headline("Qui dit bonjour en premier ?"),
        figure(`${pct} %`, 600),
        ...bar(`${vars.winner}, le matin`, "☀️", 140, 1000, 800, -3),
        caption(ctx, "morning_first", vars, 1260),
      ],
    };
  },

  reply_speed: (ctx) => {
    const ranked = ctx.stats.people.filter((p) => p.medianReplyMs !== null && p.replies >= 3).sort((a, b) => a.medianReplyMs! - b.medianReplyMs!);
    if (ranked.length < 2) return null;
    const fast = ranked[0];
    const slow = ranked[ranked.length - 1];
    const vars = { fast: nameOf(ctx, fast.id), slow: nameOf(ctx, slow.id), fastTime: formatDuration(fast.medianReplyMs), slowTime: formatDuration(slow.medianReplyMs) };
    return {
      elements: [
        headline("Réponse éclair"),
        ...bar(`${vars.fast} répond en ${vars.fastTime}`, "⚡", 70, 560, 860, -4, 160),
        ...bar(`${vars.slow} prend ${vars.slowTime}`, "🐢", 170, 780, 840, 4, 160),
        ...tile("1", 120, 1020, 170),
        ...tile("2", 380, 1060, 170),
        caption(ctx, "reply_speed", vars, 1340),
      ],
    };
  },

  night_owls: (ctx) => {
    const s = ctx.stats;
    if (!s.nightMessages) return null;
    const [owl] = byDesc(s.people, (p) => p.nightMessages);
    return {
      elements: [
        ...drift([["🦉", 830, 1490, 170, 14]]),
        headline("Les oiseaux de nuit"),
        figure(formatNumber(s.nightMessages), 600),
        ...bar("entre minuit et 4 h", "🌙", 110, 1000, 760, -3),
        caption(ctx, "night_owls", { count: formatNumber(s.nightMessages), owl: nameOf(ctx, owl.id), owlCount: formatNumber(owl.nightMessages) }, 1260),
      ],
    };
  },

  streak: (ctx) => {
    const st = ctx.stats.longestStreak;
    if (st.days < 2 || !st.from || !st.to) return null;
    const digits = String(st.days).slice(0, 3).split("");
    const d = digits.length === 3 ? 230 : 280;
    const gap = 36;
    const start = (1080 - digits.length * d - (digits.length - 1) * gap) / 2;
    return {
      elements: [
        headline("Sans un jour de pause"),
        ...digits.flatMap((digit, i) => tile(digit, start + i * (d + gap), 620 + (i % 2) * 40, d)),
        ...bar("jours d'affilée", "🔥", 160, 1040, 760, -3),
        caption(ctx, "streak", { days: st.days, from: dayName(st.from), to: dayName(st.to) }, 1300),
      ],
    };
  },

  top_emojis: (ctx) => {
    const top = ctx.stats.topEmojis.slice(0, 5);
    if (!top.length) return null;
    return {
      elements: [
        headline("Vos emojis"),
        caption(ctx, "top_emojis", { emoji: top[0].label, count: formatNumber(top[0].value) }, 400, 130),
        ...fan(
          top.map((e) => ({ label: `× ${formatNumber(e.value)}`, emoji: e.label })),
          540,
          1560,
          290,
          410,
        ),
      ],
    };
  },

  top_words: (ctx) => {
    const top = ctx.stats.topWords.slice(0, 5);
    if (!top.length) return null;
    const step = 176;
    return {
      elements: [
        headline("Vos mots de l'année"),
        ...top.flatMap((w, i) => [...tile(String(i + 1), EDGE + 20, 560 + i * step, 140), ...bar(`${w.label} · ${formatNumber(w.value)}`, ["💬", "✨", "💜", "🔁", "📌"][i], EDGE + 200, 562 + i * step, WIDE - 220, 0, 136)]),
        caption(ctx, "top_words", { word: top[0].label, count: formatNumber(top[0].value) }, 1470),
      ],
    };
  },

  love: (ctx) => {
    const l = ctx.stats.love;
    if (!l.total) return null;
    const elements: Element[] = [
      ...drift([
        ["💌", 60, 640, 150, -16],
        ["🥰", 850, 1050, 150, 14],
      ]),
      headline("Mots doux"),
      ...turn(card(300, 520, 480, 620, `${formatNumber(l.total)}\nmots doux`, "❤️"), -5, 540, 830),
      caption(ctx, "love", { count: formatNumber(l.total) }, 1280, 120),
    ];
    if (l.firstILoveYou) elements.push(...bar(`1er « je t'aime » : ${dayName(l.firstILoveYou)}`, "💘", 110, 1460, 860, 2));
    return { elements };
  },

  media: (ctx) => {
    const m = ctx.stats.media;
    const photos = m.photos + m.videos + m.media;
    if (!m.voice && !photos) return null;
    const [voiceTop] = byDesc(ctx.stats.people, (p) => p.voice);
    const vars = { voice: formatNumber(m.voice), photos: formatNumber(photos), voiceTop: nameOf(ctx, voiceTop?.id), voiceTopCount: formatNumber(voiceTop?.voice ?? 0) };
    return {
      elements: [
        headline("Pas que des mots"),
        ...fan(
          [
            { label: `Vocaux\n${vars.voice}`, emoji: "🎙️" },
            { label: `Photos\n${vars.photos}`, emoji: "📸" },
          ],
          540,
          1180,
          340,
          470,
        ),
        caption(ctx, "media", vars, 1380),
      ],
    };
  },

  good_night: (ctx) => {
    const s = ctx.stats;
    if (!s.goodNight) return null;
    const [top] = byDesc(s.people, (p) => p.goodNight);
    return {
      elements: [
        ...drift([["⭐", 80, 1480, 140, -12]]),
        headline("Dors bien"),
        figure(formatNumber(s.goodNight), 560),
        ...bar("« bonne nuit »", "🌙", 180, 960, 720, 3),
        caption(ctx, "good_night", { count: formatNumber(s.goodNight), top: nameOf(ctx, top.id), topCount: formatNumber(top.goodNight) }, 1220),
      ],
    };
  },

  closing: (ctx) => {
    const total = formatNumber(ctx.stats.totalMessages);
    return {
      elements: [
        ...drift([
          ["🥂", 820, 120, 160, 16],
          ["✨", 70, 1540, 140, -14],
        ]),
        headline(`À ${Number(ctx.year) + 1} !`, 190, 190),
        caption(ctx, "closing_couple", { total }, 450, 140),
        ...photo(290, 680, 500),
        ...bar(`${total} messages plus tard`, "💜", 140, 1320, 800, -2),
      ],
    };
  },
};
