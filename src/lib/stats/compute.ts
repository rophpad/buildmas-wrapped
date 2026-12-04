import type { GroupEvent, ParsedChat } from "@/lib/whatsapp/parse";
import {
  GOOD_NIGHT,
  I_LOVE_YOU,
  LAUGH_EMOJIS,
  LAUGH_WORDS,
  LOVE_EMOJIS,
  LOVE_WORDS,
  NOISE_WORD,
  NOT_EMOJI,
  NOT_WORDS,
  STOP_WORDS,
} from "./dictionaries";

/** Who is who after the people check: sender index → person id, or null to exclude. */
export type PeopleMapping = (string | null)[];

export type StatsOptions = {
  mapping: PeopleMapping;
  /** Inclusive, "YYYY-MM-DD". */
  period: { from: string; to: string };
};

export type Counted = { label: string; value: number };

export type PersonStats = {
  id: string;
  messages: number;
  pct: number;
  words: number;
  morningFirst: number;
  firstOfDay: number;
  nightMessages: number;
  medianReplyMs: number | null;
  replies: number;
  voice: number;
  photos: number;
  videos: number;
  media: number;
  stickers: number;
  deleted: number;
  love: number;
  goodNight: number;
  laughs: number;
  topEmojis: Counted[];
  topWords: Counted[];
  /*
   * Habits, used to give every member of a group a profile. Optional: wraps
   * created before these existed do not have them.
   */
  /** Messages with something written (a text, or a caption). */
  texts?: number;
  emojis?: number;
  /** Messages with a question mark, an exclamation mark, a link, or written in capitals. */
  questions?: number;
  exclaims?: number;
  links?: number;
  shouts?: number;
  /** Messages sent between 05:00 and 08:00, and on Saturdays and Sundays. */
  early?: number;
  weekend?: number;
  /** Words in the longest message. */
  longest?: number;
  /** Most messages sent in a row before anyone else wrote. */
  burst?: number;
  /** Days this person wrote the last message of. */
  lastOfDay?: number;
  /** Times this person wrote after everyone had been silent for six hours. */
  restarts?: number;
  activeDays?: number;
};

export type ChatStats = {
  period: { from: string; to: string };
  totalMessages: number;
  totalWords: number;
  activeDays: number;
  daysInPeriod: number;
  perMonth: Counted[]; // label "YYYY-MM"
  perHour: number[]; // 24
  perWeekday: number[]; // 0 = Monday
  busiestMonth: Counted | null;
  busiestDay: Counted | null; // label "YYYY-MM-DD"
  favoriteHour: number | null;
  morningDays: number;
  medianReplyMs: number | null;
  longestStreak: { days: number; from: string | null; to: string | null };
  nightMessages: number;
  topEmojis: Counted[];
  topWords: Counted[];
  love: { total: number; firstILoveYou: string | null; firstILoveYouBy: string | null };
  goodNight: number;
  laughs: number;
  media: { voice: number; photos: number; videos: number; media: number; stickers: number; deleted: number };
  people: PersonStats[];
  group: {
    joined: number;
    left: number;
    subjectChanges: number;
    /** Person ids who left during the period and did not come back. */
    goneIds: string[];
  };
};

const DAY_MS = 86_400_000;
const REPLY_CAP_MS = 12 * 60 * 60 * 1000;
const SILENCE_MS = 6 * 60 * 60 * 1000;

export function dayKey(t: number) {
  return new Date(t).toISOString().slice(0, 10);
}

function parseDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function top(map: Map<string, number>, n: number): Counted[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([label, value]) => ({ label, value }));
}

function bump(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

/** Lowercase without accents (é → e), apostrophes unified. */
export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’‘`]/g, "'");
}

const EMOJI_RE =
  /\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*/gu;
const WORD_RE = /[\p{L}]+/gu;
const URL_RE = /https?:\/\/\S+|www\.\S+/g;

function countOccurrences(haystack: string, needle: string) {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    // Whole words only for short words ("bebe" not inside "bebete" is fine, "jtm" must stand alone).
    const before = index === 0 ? " " : haystack[index - 1];
    const after = haystack[index + needle.length] ?? " ";
    if (!/\p{L}/u.test(before) && !/\p{L}/u.test(after)) count++;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

const LOVE_NORMALIZED = LOVE_WORDS.map(normalize);
const ILY_NORMALIZED = I_LOVE_YOU.map(normalize);
const GOOD_NIGHT_NORMALIZED = GOOD_NIGHT.map(normalize);

type Acc = {
  messages: number;
  words: number;
  morningFirst: number;
  firstOfDay: number;
  night: number;
  replyGaps: number[];
  voice: number;
  photos: number;
  videos: number;
  media: number;
  stickers: number;
  deleted: number;
  love: number;
  goodNight: number;
  laughs: number;
  emojis: Map<string, number>;
  words_: Map<string, number>;
  days: Set<string>;
  texts: number;
  emojiCount: number;
  questions: number;
  exclaims: number;
  links: number;
  shouts: number;
  early: number;
  weekend: number;
  longest: number;
  burst: number;
  lastOfDay: number;
  restarts: number;
};

function emptyAcc(): Acc {
  return {
    messages: 0,
    words: 0,
    morningFirst: 0,
    firstOfDay: 0,
    night: 0,
    replyGaps: [],
    voice: 0,
    photos: 0,
    videos: 0,
    media: 0,
    stickers: 0,
    deleted: 0,
    love: 0,
    goodNight: 0,
    laughs: 0,
    emojis: new Map(),
    words_: new Map(),
    days: new Set(),
    texts: 0,
    emojiCount: 0,
    questions: 0,
    exclaims: 0,
    links: 0,
    shouts: 0,
    early: 0,
    weekend: 0,
    longest: 0,
    burst: 0,
    lastOfDay: 0,
    restarts: 0,
  };
}

/** Computes every stat of a WhatsApp chat. Counting and parsing only. */
export function computeStats(chat: ParsedChat, options: StatsOptions): ChatStats {
  const from = parseDay(options.period.from);
  const to = parseDay(options.period.to) + DAY_MS; // inclusive end day
  const personIds = [...new Set(options.mapping.filter((id): id is string => !!id))];
  const acc = new Map(personIds.map((id) => [id, emptyAcc()]));

  const perMonth = new Map<string, number>();
  const perDay = new Map<string, number>();
  const perHour = new Array<number>(24).fill(0);
  const perWeekday = new Array<number>(7).fill(0);
  const allEmojis = new Map<string, number>();
  const allWords = new Map<string, number>();
  const allGaps: number[] = [];

  let total = 0;
  let totalWords = 0;
  let firstILoveYou: { t: number; id: string } | null = null;

  let prevId: string | null = null;
  let prevT = 0;
  let run = 0;
  let currentDay = "";
  let morningTaken = false;
  let firstTaken = false;
  let morningDays = 0;

  for (const msg of chat.messages) {
    if (msg.t < from || msg.t >= to) continue;
    const id = options.mapping[msg.s];
    if (!id) continue;
    const a = acc.get(id)!;
    const date = new Date(msg.t);
    const hour = date.getUTCHours();
    const day = dayKey(msg.t);

    total++;
    a.messages++;
    a.days.add(day);
    bump(perMonth, day.slice(0, 7));
    bump(perDay, day);
    perHour[hour]++;
    const weekday = (date.getUTCDay() + 6) % 7;
    perWeekday[weekday]++;
    if (weekday >= 5) a.weekend++;
    if (hour >= 5 && hour < 8) a.early++;

    // First message of the day (from 05:00) and first good morning (05:00–12:00).
    if (day !== currentDay) {
      // The day before ends with whoever wrote last.
      if (prevId) acc.get(prevId)!.lastOfDay++;
      currentDay = day;
      morningTaken = false;
      firstTaken = false;
    }
    if (hour >= 5 && !firstTaken) {
      firstTaken = true;
      a.firstOfDay++;
    }
    if (hour >= 5 && hour < 12 && !morningTaken) {
      morningTaken = true;
      morningDays++;
      a.morningFirst++;
    }

    if (hour < 4) a.night++;

    // Reply speed: time since the other person's last message.
    if (prevId && prevId !== id) {
      const gap = msg.t - prevT;
      if (gap >= 0 && gap <= REPLY_CAP_MS) {
        a.replyGaps.push(gap);
        allGaps.push(gap);
      }
    }
    if (prevId && msg.t - prevT >= SILENCE_MS) a.restarts++;
    run = prevId === id ? run + 1 : 1;
    if (run > a.burst) a.burst = run;
    prevId = id;
    prevT = msg.t;

    switch (msg.kind) {
      case "voice":
        a.voice++;
        break;
      case "photo":
        a.photos++;
        break;
      case "video":
        a.videos++;
        break;
      case "media":
      case "gif":
      case "document":
        a.media++;
        break;
      case "sticker":
        a.stickers++;
        break;
      case "deleted":
        a.deleted++;
        break;
    }

    // What the person wrote: a message, or the caption of a photo.
    if (msg.text) {
      analyseText(msg.text, a, allEmojis, allWords);
      totalWords += countWords(msg.text);
      if (!firstILoveYou) {
        const n = normalize(msg.text);
        if (ILY_NORMALIZED.some((phrase) => countOccurrences(n, phrase) > 0)) {
          firstILoveYou = { t: msg.t, id };
        }
      }
    }
  }

  if (prevId) acc.get(prevId)!.lastOfDay++;

  // Streak: consecutive days where every person wrote at least once
  // (for groups of 3+, days where the group was active).
  const streakPeople = personIds.length <= 2 ? personIds : [];
  let best = { days: 0, from: null as string | null, to: null as string | null };
  let streak = 0;
  let runStart: string | null = null;
  for (let t = from; t < to; t += DAY_MS) {
    const day = dayKey(t);
    const ok = streakPeople.length
      ? streakPeople.every((id) => acc.get(id)!.days.has(day))
      : perDay.has(day);
    if (ok) {
      if (streak === 0) runStart = day;
      streak++;
      if (streak > best.days) best = { days: streak, from: runStart, to: day };
    } else {
      streak = 0;
    }
  }

  const busiestMonth = top(perMonth, 1)[0] ?? null;
  const busiestDay = top(perDay, 1)[0] ?? null;
  const maxHour = Math.max(...perHour);
  const favoriteHour = total ? perHour.indexOf(maxHour) : null;

  // Months of the period, including empty ones, in order.
  const months: Counted[] = [];
  const cursor = new Date(from);
  while (cursor.getTime() < to) {
    const key = cursor.toISOString().slice(0, 7);
    months.push({ label: key, value: perMonth.get(key) ?? 0 });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
  }

  const people: PersonStats[] = personIds.map((id) => {
    const a = acc.get(id)!;
    return {
      id,
      messages: a.messages,
      pct: total ? Math.round((a.messages / total) * 100) : 0,
      words: a.words,
      morningFirst: a.morningFirst,
      firstOfDay: a.firstOfDay,
      nightMessages: a.night,
      medianReplyMs: median(a.replyGaps),
      replies: a.replyGaps.length,
      voice: a.voice,
      photos: a.photos,
      videos: a.videos,
      media: a.media,
      stickers: a.stickers,
      deleted: a.deleted,
      love: a.love,
      goodNight: a.goodNight,
      laughs: a.laughs,
      topEmojis: top(a.emojis, 5),
      topWords: top(a.words_, 5),
      texts: a.texts,
      emojis: a.emojiCount,
      questions: a.questions,
      exclaims: a.exclaims,
      links: a.links,
      shouts: a.shouts,
      early: a.early,
      weekend: a.weekend,
      longest: a.longest,
      burst: a.burst,
      lastOfDay: a.lastOfDay,
      restarts: a.restarts,
      activeDays: a.days.size,
    };
  });

  const sum = (pick: (p: PersonStats) => number) => people.reduce((n, p) => n + pick(p), 0);

  return {
    period: options.period,
    totalMessages: total,
    totalWords,
    activeDays: perDay.size,
    daysInPeriod: Math.round((to - from) / DAY_MS),
    perMonth: months,
    perHour,
    perWeekday,
    busiestMonth,
    busiestDay,
    favoriteHour,
    morningDays,
    medianReplyMs: median(allGaps),
    longestStreak: best,
    nightMessages: sum((p) => p.nightMessages),
    topEmojis: top(allEmojis, 10),
    topWords: top(allWords, 10),
    love: {
      total: sum((p) => p.love),
      firstILoveYou: firstILoveYou ? dayKey(firstILoveYou.t) : null,
      firstILoveYouBy: firstILoveYou?.id ?? null,
    },
    goodNight: sum((p) => p.goodNight),
    laughs: sum((p) => p.laughs),
    media: {
      voice: sum((p) => p.voice),
      photos: sum((p) => p.photos),
      videos: sum((p) => p.videos),
      media: sum((p) => p.media),
      stickers: sum((p) => p.stickers),
      deleted: sum((p) => p.deleted),
    },
    people,
    group: groupFacts(chat, options, from, to),
  };
}

function countWords(text: string) {
  const m = text.match(WORD_RE);
  return m ? m.length : 0;
}

/** A word someone meant: not a file type, not laughter, not a letter held down ("ouiiii"). */
function isRealWord(word: string) {
  const plain = normalize(word);
  // The letters as typed: "créée" is a word, "ouiii" is not.
  return !NOT_WORDS.has(plain) && !NOISE_WORD.test(plain) && !/(\p{L})\1\1/u.test(word);
}

function analyseText(text: string, a: Acc, allEmojis: Map<string, number>, allWords: Map<string, number>) {
  for (const match of text.matchAll(EMOJI_RE)) {
    const emoji = match[0].replace(/️/g, "");
    if (NOT_EMOJI.has(emoji)) continue;
    a.emojiCount++;
    bump(a.emojis, emoji);
    bump(allEmojis, emoji);
    if (LOVE_EMOJIS.some((love) => emoji.startsWith(love))) a.love++;
  }
  const n = normalize(text);
  const plain = text.replace(URL_RE, " ");
  const lower = plain.toLowerCase();

  a.texts++;
  if (plain.includes("?")) a.questions++;
  if (plain.includes("!")) a.exclaims++;
  if (plain !== text) a.links++;
  // Written in capitals: at least two words, no lowercase letter.
  const letters = plain.match(/\p{L}/gu)?.length ?? 0;
  if (letters >= 8 && /\p{L}\s+\p{L}/u.test(plain) && plain === plain.toUpperCase()) a.shouts++;
  const length = countWords(plain);
  if (length > a.longest) a.longest = length;

  for (const word of lower.match(WORD_RE) ?? []) {
    a.words++;
    if (word.length < 3) continue;
    if (STOP_WORDS.has(word) || STOP_WORDS.has(normalize(word))) continue;
    if (!isRealWord(word)) continue;
    bump(a.words_, word);
    bump(allWords, word);
  }

  for (const phrase of LOVE_NORMALIZED) a.love += countOccurrences(n, phrase);
  for (const phrase of GOOD_NIGHT_NORMALIZED) {
    if (n.includes(phrase.trim()) && countOccurrences(n, phrase.trim()) > 0) {
      a.goodNight++;
      break;
    }
  }
  a.laughs += (n.match(LAUGH_WORDS)?.length ?? 0) + (text.match(LAUGH_EMOJIS)?.length ?? 0);
}

function groupFacts(chat: ParsedChat, options: StatsOptions, from: number, to: number) {
  const nameToId = new Map<string, string>();
  chat.senders.forEach((name, i) => {
    const id = options.mapping[i];
    if (id) nameToId.set(name.toLowerCase(), id);
  });
  const inPeriod = (e: GroupEvent) => e.t >= from && e.t < to;
  const events = chat.events.filter(inPeriod);

  // Last membership event per person decides whether they're gone.
  const lastState = new Map<string, "in" | "out">();
  for (const e of chat.events) {
    if (e.t >= to) continue;
    const who = e.kind === "left" ? (e.target ?? e.actor) : e.kind === "joined" ? (e.target ?? e.actor) : null;
    if (!who) continue;
    for (const name of who.split(/,| et | and /).map((s) => s.trim().toLowerCase())) {
      const id = nameToId.get(name);
      if (id) lastState.set(id, e.kind === "left" ? "out" : "in");
    }
  }

  return {
    joined: events.filter((e) => e.kind === "joined").length,
    left: events.filter((e) => e.kind === "left").length,
    subjectChanges: events.filter((e) => e.kind === "subject").length,
    goneIds: [...lastState.entries()].filter(([, s]) => s === "out").map(([id]) => id),
  };
}
