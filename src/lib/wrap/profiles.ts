import { formatDuration, formatNumber } from "@/lib/format";
import type { PersonStats } from "@/lib/stats/compute";

/*
 * Group profiles: every member who wrote gets one ("Le hibou", "Le fantôme"…),
 * and no two members share one while there are enough to go round.
 *
 * A few titles are superlatives and only go to the member who is really first
 * (the most messages, the fastest reply). The others are habits: a member gets
 * the habit they stand out for the most, compared with the rest of the group.
 */

export type Profile = { id: string; emoji: string; title: string; stat: string };

/** Beyond this, only the most active members get a profile: the wrap stays watchable. */
export const MAX_PROFILES = 40;

type Group = { people: PersonStats[]; messages: number; average: number; goneIds: string[] };

type Superlative = {
  emoji: string;
  title: string;
  /** The one member who holds it, or null when nobody does. */
  holder: (group: Group) => PersonStats | null;
  stat: (p: PersonStats) => string;
};

type Habit = {
  emoji: string;
  title: string;
  /** How much of it this member shows. */
  value: (p: PersonStats) => number;
  /** Below this, it is not a habit. */
  min: number;
  /**
   * "count": something done in some messages (compared both as a share of the
   * member's own messages and against the group's average, so that three voice
   * notes out of five messages do not beat two hundred).
   * "level": a figure of its own (words per message, days present).
   */
  scale: "count" | "level";
  stat: (p: PersonStats) => string;
};

const count = (n: number, one: string, many: string) => `${formatNumber(n)} ${n === 1 ? one : many}`;
const wordsPerMessage = (p: PersonStats) => (p.texts && p.texts >= 10 ? p.words / p.texts : 0);
const perMessage = (p: PersonStats) => {
  const n = wordsPerMessage(p);
  return `${n < 10 ? n.toFixed(1).replace(".", ",").replace(",0", "") : formatNumber(Math.round(n))} mots par message`;
};
const first = (people: PersonStats[], pick: (p: PersonStats) => number) => [...people].sort((a, b) => pick(b) - pick(a))[0] ?? null;

const SUPERLATIVES: Superlative[] = [
  { emoji: "🗣️", title: "Le/La bavard(e)", holder: (g) => first(g.people, (p) => p.messages), stat: (p) => count(p.messages, "message", "messages") },
  {
    emoji: "👻",
    title: "Le fantôme",
    // The quietest member still in the group, when they write half as much as the average or less.
    holder: (g) => {
      const quiet = first(g.people.filter((p) => !g.goneIds.includes(p.id)), (p) => -p.messages);
      return quiet && quiet.messages <= g.average / 2 ? quiet : null;
    },
    stat: (p) => count(p.messages, "message", "messages"),
  },
  {
    emoji: "⚡",
    title: "L'éclair",
    holder: (g) => first(g.people.filter((p) => p.medianReplyMs !== null && p.replies >= 5), (p) => -p.medianReplyMs!),
    stat: (p) => `répond en ${formatDuration(p.medianReplyMs)}`,
  },
  {
    emoji: "🐢",
    title: "La tortue",
    // Slowest to answer, and slow for real: ten minutes or more.
    holder: (g) => {
      const slow = first(g.people.filter((p) => p.medianReplyMs !== null && p.replies >= 5), (p) => p.medianReplyMs!);
      return slow && slow.medianReplyMs! >= 600_000 ? slow : null;
    },
    stat: (p) => `répond en ${formatDuration(p.medianReplyMs)}`,
  },
  {
    emoji: "📜",
    title: "Le pavé",
    holder: (g) => {
      const long = first(g.people, (p) => p.longest ?? 0);
      return long && (long.longest ?? 0) >= 40 ? long : null;
    },
    stat: (p) => `un message de ${formatNumber(p.longest ?? 0)} mots`,
  },
];

const HABITS: Habit[] = [
  { emoji: "🎙️", title: "Roi/Reine des vocaux", value: (p) => p.voice, min: 3, scale: "count", stat: (p) => count(p.voice, "vocal", "vocaux") },
  { emoji: "📸", title: "Le/La photographe", value: (p) => p.photos + p.videos + p.media, min: 3, scale: "count", stat: (p) => `${formatNumber(p.photos + p.videos + p.media)} photos & médias` },
  { emoji: "😂", title: "Le/La comique", value: (p) => p.laughs, min: 3, scale: "count", stat: (p) => count(p.laughs, "rire", "rires") },
  { emoji: "🦉", title: "Le hibou", value: (p) => p.nightMessages, min: 3, scale: "count", stat: (p) => `${formatNumber(p.nightMessages)} messages après minuit` },
  { emoji: "🧨", title: "Le réveil du groupe", value: (p) => p.firstOfDay, min: 3, scale: "count", stat: (p) => `${formatNumber(p.firstOfDay)} premiers messages du jour` },
  { emoji: "🗑️", title: "L'effaceur", value: (p) => p.deleted, min: 3, scale: "count", stat: (p) => `${formatNumber(p.deleted)} messages supprimés` },
  { emoji: "🎭", title: "La machine à stickers", value: (p) => p.stickers, min: 3, scale: "count", stat: (p) => count(p.stickers, "sticker", "stickers") },
  { emoji: "✍️", title: "La plume", value: wordsPerMessage, min: 8, scale: "level", stat: perMessage },
  { emoji: "📟", title: "Le télégramme", value: (p) => (wordsPerMessage(p) ? 1 / wordsPerMessage(p) : 0), min: 0, scale: "level", stat: perMessage },
  { emoji: "🎨", title: "L'emoji vivant", value: (p) => p.emojis ?? 0, min: 5, scale: "count", stat: (p) => count(p.emojis ?? 0, "emoji", "emojis") },
  { emoji: "❓", title: "Le point d'interrogation", value: (p) => p.questions ?? 0, min: 3, scale: "count", stat: (p) => count(p.questions ?? 0, "question", "questions") },
  { emoji: "‼️", title: "Le point d'exclamation", value: (p) => p.exclaims ?? 0, min: 3, scale: "count", stat: (p) => `${formatNumber(p.exclaims ?? 0)} messages avec un « ! »` },
  { emoji: "🔗", title: "La revue de presse", value: (p) => p.links ?? 0, min: 3, scale: "count", stat: (p) => `${formatNumber(p.links ?? 0)} liens partagés` },
  { emoji: "📢", title: "Le mégaphone", value: (p) => p.shouts ?? 0, min: 3, scale: "count", stat: (p) => `${formatNumber(p.shouts ?? 0)} messages EN MAJUSCULES` },
  { emoji: "🌙", title: "Le marchand de sable", value: (p) => p.goodNight, min: 3, scale: "count", stat: (p) => `${formatNumber(p.goodNight)} « bonne nuit »` },
  { emoji: "🐓", title: "Le coq", value: (p) => p.early ?? 0, min: 3, scale: "count", stat: (p) => `${formatNumber(p.early ?? 0)} messages avant 8 h` },
  { emoji: "🎉", title: "L'esprit week-end", value: (p) => p.weekend ?? 0, min: 5, scale: "count", stat: (p) => `${formatNumber(p.weekend ?? 0)} messages le week-end` },
  { emoji: "🔁", title: "Le monologue", value: (p) => p.burst ?? 0, min: 5, scale: "level", stat: (p) => `${formatNumber(p.burst ?? 0)} messages d'affilée` },
  { emoji: "🎤", title: "Le dernier mot", value: (p) => p.lastOfDay ?? 0, min: 3, scale: "count", stat: (p) => `${formatNumber(p.lastOfDay ?? 0)} fois le dernier message du jour` },
  { emoji: "💘", title: "Le cœur du groupe", value: (p) => p.love, min: 3, scale: "count", stat: (p) => count(p.love, "mot doux", "mots doux") },
  { emoji: "🔥", title: "L'étincelle", value: (p) => p.restarts ?? 0, min: 3, scale: "count", stat: (p) => `a relancé la discussion ${formatNumber(p.restarts ?? 0)} fois` },
  { emoji: "🧱", title: "Le pilier", value: (p) => p.activeDays ?? 0, min: 5, scale: "level", stat: (p) => `présent ${formatNumber(p.activeDays ?? 0)} jours` },
];

/** For a member who stands out for nothing in particular: still true, still kind. */
const FALLBACKS = {
  above: { emoji: "🧩", title: "La valeur sûre" },
  below: { emoji: "👀", title: "L'œil du groupe" },
};

/** How much a member stands out for a habit: 1 is the group's average, 2 is twice as much. */
function standOut(habit: Habit, p: PersonStats, group: Group, total: number) {
  const value = habit.value(p);
  if (!value || value < habit.min || !total) return 0;
  const level = value / (total / group.people.length);
  if (habit.scale === "level") return level;
  const share = value / p.messages / (total / group.messages);
  return Math.sqrt(level * share);
}

/** One profile per member who wrote, the most active first when the group is very large. */
export function assignProfiles(stats: PersonStats[], goneIds: string[] = [], limit = MAX_PROFILES): Profile[] {
  const people = stats
    .filter((p) => p.messages > 0)
    .sort((a, b) => b.messages - a.messages)
    .slice(0, limit);
  if (people.length < 2) return [];
  const messages = people.reduce((n, p) => n + p.messages, 0);
  const group: Group = { people, messages, average: messages / people.length, goneIds };

  // Position in the catalogue, to show the profiles in a steady order.
  const given = new Map<string, { order: number; profile: Profile }>();
  const give = (p: PersonStats, order: number, emoji: string, title: string, stat: string) => given.set(p.id, { order, profile: { id: p.id, emoji, title, stat } });

  SUPERLATIVES.forEach((def, i) => {
    const holder = def.holder(group);
    if (holder && !given.has(holder.id)) give(holder, i, def.emoji, def.title, def.stat(holder));
  });

  const pairs: { habit: number; person: PersonStats; score: number }[] = [];
  HABITS.forEach((habit, i) => {
    const total = people.reduce((n, p) => n + habit.value(p), 0);
    for (const person of people) {
      const score = standOut(habit, person, group, total);
      if (score >= 1) pairs.push({ habit: i, person, score });
    }
  });
  pairs.sort((a, b) => b.score - a.score || a.habit - b.habit);

  // Each habit once; then, when members remain, a habit may be shared by two, by three, and so on.
  const holders = new Map<number, number>();
  for (const most of [1, 2, 3, Infinity]) {
    for (const { habit, person } of pairs) {
      const held = holders.get(habit) ?? 0;
      if (given.has(person.id) || held >= most) continue;
      holders.set(habit, held + 1);
      const def = HABITS[habit];
      give(person, SUPERLATIVES.length + habit, def.emoji, def.title, def.stat(person));
    }
  }

  for (const person of people) {
    if (given.has(person.id)) continue;
    const def = person.messages >= group.average ? FALLBACKS.above : FALLBACKS.below;
    give(person, SUPERLATIVES.length + HABITS.length, def.emoji, def.title, count(person.messages, "message", "messages"));
  }

  return [...given.values()].sort((a, b) => a.order - b.order).map((entry) => entry.profile);
}
