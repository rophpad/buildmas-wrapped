import { renderSentence, SENTENCES } from "@/content/sentences";
import { dayName, formatDuration, formatNumber, hourLabel, MONTH_INITIALS, monthName } from "@/lib/format";
import type { ChatStats, Counted, PersonStats } from "@/lib/stats/compute";
import { big, body, card, chart, headline, hero, INNER, kicker, label, M, portrait, shape, slide, sticker, tag } from "./blocks";
import { THEME_FOR_TYPE } from "./themes";
import type { ColorValue, Element, Fact, Person, Slide, TextElement, Wrap, WrapType } from "./types";

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

export type GenContext = {
  wrapId: string;
  type: WrapType;
  title: string;
  stats: ChatStats;
  people: Person[];
  year: string;
};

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

function nameOf(ctx: GenContext, id: string | null | undefined) {
  return ctx.people.find((p) => p.id === id)?.displayName ?? "Quelqu'un";
}

function byDesc(people: PersonStats[], pick: (p: PersonStats) => number) {
  return [...people].sort((a, b) => pick(b) - pick(a));
}

/* ------------------------------------------------------------------ */
/* Slide builders                                                       */
/* ------------------------------------------------------------------ */

/** The sentence at the bottom of a slide; the editor can cycle its variants. */
function sentence(ctx: GenContext, key: string, vars: Record<string, string | number>, y = 1430, size = 54, fitH = 290): TextElement {
  const index = seedIndex(ctx, key);
  return { ...body(renderSentence(key, index, vars), y, size, fitH), sentence: { key, index, vars } };
}

type Built = { elements: Element[]; durationMs?: number } | null;
type Builder = (ctx: GenContext) => Built;

type SlideDef = {
  label: string;
  layouts: Record<string, { label: string; build: Builder }>;
};

const isGroup = (ctx: GenContext) => ctx.type === "group";

function pair(ctx: GenContext) {
  const [a, b] = ctx.people;
  return { a: a?.displayName ?? "A", b: b?.displayName ?? "B" };
}

/** A chart on a card. */
const CARD = { y: 700, h: 680 };
const MONO: ColorValue[] = ["$cardInk", "$cardInk", "$cardInk"];

export const SLIDES: Record<string, SlideDef> = {
  cover: {
    label: "Couverture",
    layouts: {
      photo: {
        label: "Avec photo",
        build: (ctx) => {
          const { a, b } = pair(ctx);
          const vars = { a, b, total: formatNumber(ctx.stats.totalMessages), group: ctx.title, members: ctx.people.length };
          return {
            elements: [
              kicker(`Wrap ${ctx.year}`),
              headline(isGroup(ctx) ? ctx.title : `${a} & ${b}`, 300, 170, 300),
              ...portrait("circle", isGroup(ctx) ? "bubble" : "heart", "", 660, 540),
              tag(`${formatNumber(ctx.stats.totalMessages)} messages`, 1250, 60),
              sentence(ctx, isGroup(ctx) ? "cover_group" : "cover_couple", vars, 1440, 50, 270),
            ],
          };
        },
      },
      title: {
        label: "Grand titre",
        build: (ctx) => {
          const { a, b } = pair(ctx);
          const vars = { a, b, total: formatNumber(ctx.stats.totalMessages), group: ctx.title, members: ctx.people.length };
          return {
            elements: [
              kicker(`Wrap ${ctx.year}`),
              headline(isGroup(ctx) ? ctx.title : `${a} & ${b}`, 300, 170),
              hero(ctx.year, 760, 400),
              sticker(isGroup(ctx) ? "eyes" : "heart", 800, 660, 170, 8),
              sentence(ctx, isGroup(ctx) ? "cover_group" : "cover_couple", vars),
            ],
          };
        },
      },
    },
  },

  total: {
    label: "Total des messages",
    layouts: {
      badge: {
        label: "Gros chiffre",
        build: (ctx) => {
          const s = ctx.stats;
          if (!s.totalMessages) return null;
          const perDay = formatNumber(s.totalMessages / Math.max(1, s.daysInPeriod));
          const vars = { total: formatNumber(s.totalMessages), year: ctx.year, perDay };
          return {
            elements: [
              kicker("Messages"),
              headline(isGroup(ctx) ? "Le groupe a envoyé" : "Vous vous êtes écrit"),
              hero(formatNumber(s.totalMessages), 760, 300),
              tag("messages", 1130),
              sentence(ctx, isGroup(ctx) ? "total_group" : "total", vars),
            ],
          };
        },
      },
      card: {
        label: "Carte",
        build: (ctx) => {
          const s = ctx.stats;
          if (!s.totalMessages) return null;
          const perDay = formatNumber(s.totalMessages / Math.max(1, s.daysInPeriod));
          const vars = { total: formatNumber(s.totalMessages), year: ctx.year, perDay };
          return {
            elements: [
              kicker("Messages"),
              headline(isGroup(ctx) ? "Le groupe a envoyé" : "Vous vous êtes écrit"),
              card(M, 720, INNER, 600, "$accent", "out"),
              big(formatNumber(s.totalMessages), 800, 220, "$accentInk", M + 50, INNER - 100),
              label("messages envoyés", M, 1060, INNER, 60, "$accentInk"),
              label(`${perDay} par jour`, M, 1150, INNER, 46, "$accentInk"),
              sentence(ctx, isGroup(ctx) ? "total_group" : "total", vars),
            ],
          };
        },
      },
    },
  },

  split: {
    label: "Qui écrit le plus",
    layouts: {
      bar: {
        label: "Barre partagée",
        build: (ctx) => {
          if (isGroup(ctx) || ctx.stats.people.length < 2) return null;
          const [top, other] = byDesc(ctx.stats.people, (p) => p.messages);
          const even = Math.abs(top.pct - other.pct) <= 4;
          const vars = {
            top: nameOf(ctx, top.id),
            other: nameOf(ctx, other.id),
            pct: top.pct,
            otherPct: other.pct,
            pctA: top.pct,
            pctB: other.pct,
          };
          return {
            elements: [
              kicker("Qui écrit le plus"),
              headline("Qui parle le plus ?"),
              chart("split", "split.messages", M, 800, INNER, 400, ["$card", "$accent", "$ink"]),
              sentence(ctx, even ? "split_even" : "split", vars),
            ],
          };
        },
      },
    },
  },

  ranking: {
    label: "Classement",
    layouts: {
      list: {
        label: "Liste",
        build: (ctx) => {
          if (!isGroup(ctx)) return null;
          const [top] = byDesc(ctx.stats.people, (p) => p.messages);
          if (!top) return null;
          return {
            elements: [
              kicker("Classement"),
              headline("Les plus bavards"),
              chart("ranking", "ranking.messages", M, CARD.y, INNER, CARD.h),
              sentence(ctx, "ranking", { top: nameOf(ctx, top.id), count: formatNumber(top.messages) }),
            ],
          };
        },
      },
    },
  },

  busiest_month: {
    label: "Mois par mois",
    layouts: {
      bar: {
        label: "Graphique",
        build: (ctx) => {
          const m = ctx.stats.busiestMonth;
          if (!m) return null;
          const vars = { month: monthName(m.label), count: formatNumber(m.value) };
          return {
            elements: [
              kicker("Votre mois record"),
              headline(monthName(m.label), 300, 200),
              card(M, CARD.y, INNER, CARD.h, "$card", "in"),
              chart("bar", "perMonth", M + 50, CARD.y + 40, INNER - 100, CARD.h - 80, MONO),
              sentence(ctx, "busiest_month", vars),
            ],
          };
        },
      },
      big: {
        label: "Gros mot",
        build: (ctx) => {
          const m = ctx.stats.busiestMonth;
          if (!m) return null;
          const vars = { month: monthName(m.label), count: formatNumber(m.value) };
          return {
            elements: [
              kicker("Mois record"),
              headline("Le mois où vous avez le plus parlé"),
              hero(monthName(m.label), 780, 260),
              tag(`${formatNumber(m.value)} messages`, 1110),
              sentence(ctx, "busiest_month", vars),
            ],
          };
        },
      },
    },
  },

  busiest_day: {
    label: "Jour record",
    layouts: {
      big: {
        label: "Gros chiffre",
        build: (ctx) => {
          const d = ctx.stats.busiestDay;
          if (!d) return null;
          const vars = { day: dayName(d.label), count: formatNumber(d.value) };
          return {
            elements: [
              kicker("Jour record"),
              headline("Le jour où tout a explosé"),
              card(M, 740, INNER, 520, "$accent", "out"),
              big(dayName(d.label), 830, 150, "$accentInk", M + 50, INNER - 100),
              label(`${formatNumber(d.value)} messages`, M, 1060, INNER, 66, "$accentInk"),
              sentence(ctx, "busiest_day", vars),
            ],
          };
        },
      },
    },
  },

  favorite_hour: {
    label: "Heure préférée",
    layouts: {
      chart: {
        label: "Graphique",
        build: (ctx) => {
          const h = ctx.stats.favoriteHour;
          if (h === null) return null;
          return {
            elements: [
              kicker("Votre heure préférée"),
              headline(hourLabel(h), 300, 220),
              card(M, CARD.y, INNER, CARD.h, "$card", "in"),
              chart("hours", "perHour", M + 40, CARD.y + 40, INNER - 80, CARD.h - 80, MONO),
              sentence(ctx, "favorite_hour", { hour: hourLabel(h) }),
            ],
          };
        },
      },
      big: {
        label: "Gros chiffre",
        build: (ctx) => {
          const h = ctx.stats.favoriteHour;
          if (h === null) return null;
          return {
            elements: [
              kicker("Heure préférée"),
              headline("C'est votre heure"),
              hero(hourLabel(h), 760, 420),
              sticker("emoji:⏰", 110, 1190, 160, -8),
              sentence(ctx, "favorite_hour", { hour: hourLabel(h) }),
            ],
          };
        },
      },
    },
  },

  morning_first: {
    label: "Premier bonjour",
    layouts: {
      big: {
        label: "Gros chiffre",
        build: (ctx) => {
          const s = ctx.stats;
          if (!s.morningDays || s.people.length < 2) return null;
          const [winner, loser] = byDesc(s.people, (p) => p.morningFirst);
          const pct = Math.round((winner.morningFirst / s.morningDays) * 100);
          const vars = {
            winner: nameOf(ctx, winner.id),
            loser: nameOf(ctx, loser.id),
            pct,
            days: winner.morningFirst,
            total: s.morningDays,
          };
          return {
            elements: [
              kicker("Le réveil"),
              headline("Qui dit bonjour en premier ?"),
              hero(`${pct} %`, 750, 340),
              tag(nameOf(ctx, winner.id), 1150, 72),
              sticker("emoji:☀️", 110, 660, 150),
              sentence(ctx, "morning_first", vars),
            ],
          };
        },
      },
    },
  },

  reply_speed: {
    label: "Vitesse de réponse",
    layouts: {
      cards: {
        label: "Deux cartes",
        build: (ctx) => {
          const s = ctx.stats;
          const ranked = s.people.filter((p) => p.medianReplyMs !== null && p.replies >= 3).sort((a, b) => a.medianReplyMs! - b.medianReplyMs!);
          if (ranked.length < 2) return null;
          const fast = ranked[0];
          const slow = ranked[ranked.length - 1];
          const vars = {
            fast: nameOf(ctx, fast.id),
            slow: nameOf(ctx, slow.id),
            fastTime: formatDuration(fast.medianReplyMs),
            slowTime: formatDuration(slow.medianReplyMs),
          };
          return {
            elements: [
              kicker("Vitesse de réponse"),
              headline("Réponse éclair"),
              card(M, 700, INNER, 310, "$card", "in"),
              label("⚡ " + nameOf(ctx, fast.id), M + 50, 742, INNER - 100, 50, "$cardInk"),
              big(formatDuration(fast.medianReplyMs), 820, 140, "$cardInk", M + 50, INNER - 100),
              card(M, 1050, INNER, 310, "$accent", "out"),
              label("🐢 " + nameOf(ctx, slow.id), M + 50, 1092, INNER - 100, 50, "$accentInk"),
              big(formatDuration(slow.medianReplyMs), 1170, 140, "$accentInk", M + 50, INNER - 100),
              sentence(ctx, isGroup(ctx) ? "reply_speed_group" : "reply_speed", vars),
            ],
          };
        },
      },
    },
  },

  night_owls: {
    label: "Les hiboux",
    layouts: {
      big: {
        label: "Gros chiffre",
        build: (ctx) => {
          const s = ctx.stats;
          if (!s.nightMessages) return null;
          const [owl] = byDesc(s.people, (p) => p.nightMessages);
          const vars = {
            count: formatNumber(s.nightMessages),
            owl: nameOf(ctx, owl.id),
            owlCount: formatNumber(owl.nightMessages),
          };
          return {
            elements: [
              kicker("Minuit – 4 h"),
              headline("Les oiseaux de nuit"),
              hero(formatNumber(s.nightMessages), 760, 300),
              tag("messages la nuit", 1130),
              sticker("emoji:🦉", 110, 650, 160, -6),
              sentence(ctx, "night_owls", vars),
            ],
          };
        },
      },
    },
  },

  streak: {
    label: "Plus longue série",
    layouts: {
      big: {
        label: "Gros chiffre",
        build: (ctx) => {
          const st = ctx.stats.longestStreak;
          if (st.days < 2 || !st.from || !st.to) return null;
          const vars = { days: st.days, from: dayName(st.from), to: dayName(st.to) };
          return {
            elements: [
              kicker("Série"),
              headline("Sans un jour de pause"),
              hero(String(st.days), 720, 440),
              tag("jours d'affilée", 1210),
              sticker("emoji:🔥", 110, 660, 160, -6),
              sentence(ctx, "streak", vars),
            ],
          };
        },
      },
    },
  },

  top_emojis: {
    label: "Emojis",
    layouts: {
      cloud: {
        label: "Nuage",
        build: (ctx) => {
          const [first] = ctx.stats.topEmojis;
          if (!first) return null;
          return {
            elements: [
              kicker("Emojis"),
              headline("Vos emojis"),
              card(M, CARD.y, INNER, CARD.h, "$card", "in"),
              chart("emoji-cloud", "topEmojis", M + 40, CARD.y + 40, INNER - 80, CARD.h - 80, ["$cardInk"]),
              sentence(ctx, "top_emojis", { emoji: first.label, count: formatNumber(first.value) }),
            ],
          };
        },
      },
      ranking: {
        label: "Classement",
        build: (ctx) => {
          const [first] = ctx.stats.topEmojis;
          if (!first) return null;
          return {
            elements: [
              kicker("Emojis"),
              headline("Top emojis"),
              chart("ranking", "topEmojis", M, CARD.y, INNER, CARD.h),
              sentence(ctx, "top_emojis", { emoji: first.label, count: formatNumber(first.value) }),
            ],
          };
        },
      },
    },
  },

  top_words: {
    label: "Mots",
    layouts: {
      ranking: {
        label: "Classement",
        build: (ctx) => {
          const [first] = ctx.stats.topWords;
          if (!first) return null;
          return {
            elements: [
              kicker("Vocabulaire"),
              headline("Vos mots de l'année"),
              chart("ranking", "topWords", M, CARD.y, INNER, CARD.h),
              sentence(ctx, "top_words", { word: first.label, count: formatNumber(first.value) }),
            ],
          };
        },
      },
      big: {
        label: "Le mot",
        build: (ctx) => {
          const [first] = ctx.stats.topWords;
          if (!first) return null;
          return {
            elements: [
              kicker("Vocabulaire"),
              headline("Le mot de l'année"),
              hero(`« ${first.label} »`, 780, 220),
              tag(`${formatNumber(first.value)} fois`, 1110),
              sentence(ctx, "top_words", { word: first.label, count: formatNumber(first.value) }),
            ],
          };
        },
      },
    },
  },

  love: {
    label: "Compteur d'amour",
    layouts: {
      big: {
        label: "Gros chiffre",
        build: (ctx) => {
          const l = ctx.stats.love;
          if (!l.total || isGroup(ctx)) return null;
          const elements: Element[] = [
            kicker("Compteur d'amour"),
            headline("Mots doux"),
            sticker("heart", 250, 670, 580, 0, "$accent"),
            big(formatNumber(l.total), 830, 190, "$accentInk", 330, 420),
            sentence(ctx, "love", { count: formatNumber(l.total) }, 1330, 50, 130),
          ];
          if (l.firstILoveYou) elements.push(sentence(ctx, "love_first", { date: dayName(l.firstILoveYou), who: nameOf(ctx, l.firstILoveYouBy) }, 1560, 42, 110));
          return { elements };
        },
      },
    },
  },

  media: {
    label: "Vocaux & photos",
    layouts: {
      cards: {
        label: "Deux cartes",
        build: (ctx) => {
          const m = ctx.stats.media;
          const photos = m.photos + m.videos + m.media;
          if (!m.voice && !photos) return null;
          const [voiceTop] = byDesc(ctx.stats.people, (p) => p.voice);
          const vars = {
            voice: formatNumber(m.voice),
            photos: formatNumber(photos),
            voiceTop: nameOf(ctx, voiceTop?.id),
            voiceTopCount: formatNumber(voiceTop?.voice ?? 0),
          };
          const half = (INNER - 40) / 2;
          return {
            elements: [
              kicker("Vocaux & photos"),
              headline("Pas que des mots"),
              card(M, 720, half, 560, "$card", "in"),
              label("🎙️", M, 780, half, 120),
              big(formatNumber(m.voice), 950, 130, "$cardInk", M + 24, half - 48),
              label("vocaux", M, 1120, half, 50),
              card(M + half + 40, 720, half, 560, "$accent", "out"),
              label(m.photos || m.videos ? "📸" : "🖼️", M + half + 40, 780, half, 120, "$accentInk"),
              big(formatNumber(photos), 950, 130, "$accentInk", M + half + 64, half - 48),
              label("photos & médias", M + half + 40, 1120, half, 50, "$accentInk"),
              sentence(ctx, "media", vars),
            ],
          };
        },
      },
    },
  },

  good_night: {
    label: "Bonne nuit",
    layouts: {
      big: {
        label: "Gros chiffre",
        build: (ctx) => {
          const s = ctx.stats;
          if (!s.goodNight) return null;
          const [top] = byDesc(s.people, (p) => p.goodNight);
          const vars = { count: formatNumber(s.goodNight), top: nameOf(ctx, top.id), topCount: formatNumber(top.goodNight) };
          return {
            elements: [
              kicker("Bonne nuit"),
              headline("Dors bien"),
              hero(formatNumber(s.goodNight), 740, 380),
              tag("« bonne nuit »", 1170),
              sticker("emoji:🌙", 110, 660, 150, -8),
              sentence(ctx, "good_night", vars),
            ],
          };
        },
      },
    },
  },

  laughs: {
    label: "Fous rires",
    layouts: {
      big: {
        label: "Gros chiffre",
        build: (ctx) => {
          const s = ctx.stats;
          if (!s.laughs) return null;
          const [top] = byDesc(s.people, (p) => p.laughs);
          const vars = { count: formatNumber(s.laughs), top: nameOf(ctx, top.id), topCount: formatNumber(top.laughs) };
          return {
            elements: [
              kicker("Fous rires"),
              headline("Vous avez bien ri"),
              hero(formatNumber(s.laughs), 760, 300),
              tag("rires écrits", 1130),
              sticker("emoji:😂", 110, 650, 160, -8),
              sentence(ctx, "laughs", vars),
            ],
          };
        },
      },
    },
  },

  group_facts: {
    label: "La vie du groupe",
    layouts: {
      cards: {
        label: "Cartes",
        build: (ctx) => {
          if (!isGroup(ctx)) return null;
          const g = ctx.stats.group;
          if (!g.joined && !g.left && !g.subjectChanges) return null;
          const vars = { joined: g.joined, left: g.left, subjects: g.subjectChanges };
          const row = (y: number, emoji: string, value: number, text: string, accent: boolean): Element[] => {
            const ink = accent ? "$accentInk" : "$cardInk";
            return [
              card(M, y, INNER, 200, accent ? "$accent" : "$card", accent ? "out" : "in"),
              label(`${emoji} ${value}`, M + 50, y + 50, 330, 88, ink, "left"),
              { ...label(text, M + 390, y + 66, INNER - 500, 52, ink, "left"), fitH: 120 },
            ];
          };
          return {
            elements: [
              kicker("La vie du groupe"),
              headline("Ça bouge"),
              ...row(700, "👋", g.joined, "arrivées", false),
              ...row(930, "🚪", g.left, "départs", true),
              ...row(1160, "✏️", g.subjectChanges, "changements de nom", false),
              sentence(ctx, "group_facts", vars),
            ],
          };
        },
      },
    },
  },

  awards_intro: {
    label: "Les Awards",
    layouts: {
      big: {
        label: "Titre",
        build: (ctx) => {
          if (!isGroup(ctx)) return null;
          return {
            elements: [
              kicker("Wrap Awards"),
              headline("Les Awards du groupe"),
              shape("circle", 270, 720, 540, 540, "$accent"),
              sticker("emoji:🏆", 390, 840, 300),
              sentence(ctx, "awards_intro", {}),
            ],
          };
        },
      },
    },
  },

  closing: {
    label: "Fin",
    layouts: {
      photo: {
        label: "Avec photo",
        build: (ctx) => ({
          elements: [
            kicker(isGroup(ctx) ? ctx.title : "Fin"),
            headline(`À ${Number(ctx.year) + 1} !`, 300, 220),
            ...portrait("circle", "emoji:🥂", "", 700, 540),
            sentence(ctx, isGroup(ctx) ? "closing_group" : "closing_couple", { total: formatNumber(ctx.stats.totalMessages) }, 1340, 54, 380),
          ],
        }),
      },
    },
  },
};

/* ------------------------------------------------------------------ */
/* Awards                                                               */
/* ------------------------------------------------------------------ */

type Award = { emoji: string; title: string; who: string; stat: string };

export function computeAwards(ctx: GenContext): Award[] {
  const people = ctx.stats.people.filter((p) => p.messages > 0);
  if (people.length < 2) return [];
  const awards: Award[] = [];
  const best = (pick: (p: PersonStats) => number, emoji: string, title: string, unit: (n: number) => string) => {
    const [top] = byDesc(people, pick);
    if (top && pick(top) > 0) awards.push({ emoji, title, who: nameOf(ctx, top.id), stat: unit(pick(top)) });
  };
  best((p) => p.messages, "🗣️", "Le/La bavard(e)", (n) => `${formatNumber(n)} messages`);
  best((p) => p.voice, "🎙️", "Roi/Reine des vocaux", (n) => `${formatNumber(n)} vocaux`);
  best((p) => p.photos + p.videos + p.media, "📸", "Le/La photographe", (n) => `${formatNumber(n)} photos & médias`);
  best((p) => p.laughs, "😂", "Le/La comique", (n) => `${formatNumber(n)} rires`);
  const present = people.filter((p) => !ctx.stats.group.goneIds.includes(p.id));
  const ghost = [...present].sort((a, b) => a.messages - b.messages)[0];
  if (ghost) awards.push({ emoji: "👻", title: "Le fantôme", who: nameOf(ctx, ghost.id), stat: `${formatNumber(ghost.messages)} messages` });
  best((p) => p.nightMessages, "🦉", "Le hibou", (n) => `${formatNumber(n)} messages après minuit`);
  const fast = people.filter((p) => p.medianReplyMs !== null && p.replies >= 5).sort((a, b) => a.medianReplyMs! - b.medianReplyMs!)[0];
  if (fast) awards.push({ emoji: "⚡", title: "L'éclair", who: nameOf(ctx, fast.id), stat: `répond en ${formatDuration(fast.medianReplyMs)}` });
  best((p) => p.firstOfDay, "🧨", "Le réveil du groupe", (n) => `${formatNumber(n)} premiers messages du jour`);
  best((p) => p.deleted, "🗑️", "L'effaceur", (n) => `${formatNumber(n)} messages supprimés`);
  return awards;
}

function awardSlide(awards: Award[], index: number): Element[] {
  const elements: Element[] = [kicker(`Wrap Awards · ${index + 1}`), headline("Et le prix revient à…", 300, 110, 220)];
  awards.forEach((award, i) => {
    const y = 570 + i * 380;
    const accent = i === 1;
    const ink = accent ? "$accentInk" : "$cardInk";
    elements.push(
      card(M, y, INNER, 340, accent ? "$accent" : "$card", accent ? "out" : "in"),
      label(award.emoji, M + 30, y + 96, 190, 130, ink),
      { ...label(award.title.toUpperCase(), M + 230, y + 48, INNER - 280, 34, ink, "left"), weight: "bold", letterSpacing: 2, oneLine: true },
      { ...big(award.who, y + 104, 92, ink, M + 230, INNER - 280), align: "left" },
      { ...label(award.stat, M + 230, y + 232, INNER - 280, 40, ink, "left"), oneLine: true },
    );
  });
  return elements;
}

/* ------------------------------------------------------------------ */
/* Wrap generation                                                      */
/* ------------------------------------------------------------------ */

const ORDER: Record<"couple" | "group", string[]> = {
  couple: [
    "cover",
    "total",
    "split",
    "busiest_month",
    "favorite_hour",
    "morning_first",
    "reply_speed",
    "night_owls",
    "streak",
    "top_emojis",
    "top_words",
    "love",
    "media",
    "good_night",
    "closing",
  ],
  group: [
    "cover",
    "total",
    "ranking",
    "busiest_month",
    "busiest_day",
    "favorite_hour",
    "awards_intro",
    "AWARDS",
    "top_emojis",
    "top_words",
    "laughs",
    "group_facts",
    "closing",
  ],
};

/** Builds one slide of a given template ("busiest_month/bar"), or null if there's no data for it. */
export function buildSlide(ctx: GenContext, templateId: string, swatch: number): Slide | null {
  const [base, layout] = templateId.split("/");
  const def = SLIDES[base];
  const builder = def?.layouts[layout] ?? (def ? Object.values(def.layouts)[0] : undefined);
  if (!builder) return null;
  const built = builder.build(ctx);
  if (!built) return null;
  const name = layout && def.layouts[layout] ? layout : Object.keys(def.layouts)[0];
  return slide(`${base}/${name}`, swatch, built.elements, built.durationMs ?? 4000);
}

function buildData(ctx: GenContext): Record<string, Counted[]> {
  const s = ctx.stats;
  const named = (pick: (p: PersonStats) => number) =>
    byDesc(s.people, pick)
      .slice(0, 5)
      .map((p) => ({ label: nameOf(ctx, p.id), value: pick(p) }));
  return {
    perMonth: s.perMonth.map((m) => ({ label: MONTH_INITIALS[Number(m.label.slice(5, 7)) - 1], value: m.value })),
    perHour: s.perHour.map((value, h) => ({ label: String(h), value })),
    "split.messages": s.people.slice(0, 2).map((p) => ({ label: nameOf(ctx, p.id), value: p.pct })),
    "ranking.messages": named((p) => p.messages),
    "ranking.voice": named((p) => p.voice),
    "ranking.night": named((p) => p.nightMessages),
    "ranking.laughs": named((p) => p.laughs),
    topEmojis: s.topEmojis.slice(0, 8),
    topWords: s.topWords.slice(0, 5),
  };
}

function buildFacts(ctx: GenContext): Fact[] {
  const s = ctx.stats;
  const facts: Fact[] = [
    { key: "total", label: "messages", value: formatNumber(s.totalMessages), emoji: "💬" },
    { key: "activeDays", label: "jours actifs", value: formatNumber(s.activeDays), emoji: "📅" },
    { key: "streak", label: "jours d'affilée", value: formatNumber(s.longestStreak.days), emoji: "🔥" },
    { key: "reply", label: "temps de réponse", value: formatDuration(s.medianReplyMs), emoji: "⚡" },
    { key: "night", label: "messages la nuit", value: formatNumber(s.nightMessages), emoji: "🦉" },
    { key: "voice", label: "vocaux", value: formatNumber(s.media.voice), emoji: "🎙️" },
    { key: "photos", label: "photos & médias", value: formatNumber(s.media.photos + s.media.videos + s.media.media), emoji: "📸" },
    { key: "goodNight", label: "bonne nuit", value: formatNumber(s.goodNight), emoji: "🌙" },
    { key: "laughs", label: "rires", value: formatNumber(s.laughs), emoji: "😂" },
  ];
  if (ctx.type === "couple") facts.push({ key: "love", label: "mots doux", value: formatNumber(s.love.total), emoji: "❤️" });
  if (s.favoriteHour !== null) facts.push({ key: "hour", label: "heure préférée", value: hourLabel(s.favoriteHour), emoji: "⏰" });
  for (const p of s.people.slice(0, 12)) {
    facts.push({ key: `person.${p.id}`, label: `messages de ${nameOf(ctx, p.id)}`, value: formatNumber(p.messages), emoji: "👤" });
  }
  return facts.filter((f) => f.value !== "0" && f.value !== "—");
}

export function generateWrap(input: {
  id: string;
  type: "couple" | "group";
  title: string;
  stats: ChatStats;
  people: Person[];
  themeId?: string;
}): Wrap {
  const now = new Date().toISOString();
  const ctx: GenContext = {
    wrapId: input.id,
    type: input.type,
    title: input.title,
    stats: input.stats,
    people: input.people,
    year: input.stats.period.from.slice(0, 4),
  };

  const slides: Slide[] = [];
  for (const base of ORDER[input.type]) {
    if (base === "AWARDS") {
      const awards = computeAwards(ctx);
      for (let i = 0; i < awards.length; i += 3) {
        slides.push(slide("awards/cards", slides.length, awardSlide(awards.slice(i, i + 3), i / 3), 5000));
      }
      continue;
    }
    const built = buildSlide(ctx, base, slides.length);
    if (built) slides.push(built);
  }

  return {
    version: 1,
    id: input.id,
    type: input.type,
    title: input.title,
    themeId: input.themeId ?? THEME_FOR_TYPE[input.type],
    period: input.stats.period,
    people: input.people,
    stats: input.stats,
    data: buildData(ctx),
    facts: buildFacts(ctx),
    slides,
    createdAt: now,
    updatedAt: now,
  };
}

/** Context to rebuild slides later (Modèles panel). */
export function contextFor(wrap: Wrap): GenContext | null {
  if (!wrap.stats) return null;
  return {
    wrapId: wrap.id,
    type: wrap.type,
    title: wrap.title,
    stats: wrap.stats,
    people: wrap.people,
    year: wrap.period.from.slice(0, 4),
  };
}

export function blankSlide(swatch: number): Slide {
  return slide("blank", swatch, [headline("Votre titre", 300)]);
}

export const TEXT_PRESETS = {
  heading: () => ({ ...headline("Titre", 400, 170) }),
  subheading: () => ({ ...tag("Sous-titre", 760, 80) }),
  body: () => ({ ...body("Votre texte ici", 1000, 60) }),
};

export function factBlock(fact: Fact): Element[] {
  return [
    card(M + 40, 760, INNER - 80, 460, "$accent", "out"),
    big(fact.value, 830, 220, "$accentInk", M + 90, INNER - 180),
    label(`${fact.emoji ?? ""} ${fact.label}`.trim(), M + 40, 1080, INNER - 80, 60, "$accentInk"),
  ];
}
