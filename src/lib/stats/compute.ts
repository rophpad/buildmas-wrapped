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
import { COMPLEX, Counter, DROP, foldTable, KEEP, Lexicon, letterTable, WORD_HASH, wordHash } from "./words";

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
const HOUR_MS = 3_600_000;
const REPLY_CAP_MS = 12 * 60 * 60 * 1000;
const SILENCE_MS = 6 * 60 * 60 * 1000;

export function dayKey(t: number) {
  return new Date(t).toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" of a day counted from 1970-01-01. */
function dayLabel(index: number) {
  return dayKey(index * DAY_MS);
}

function parseDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Median of several lists read as one. */
function median(...lists: number[][]) {
  let size = 0;
  for (const list of lists) size += list.length;
  if (!size) return null;
  // A typed array sorts numbers natively: no comparator called a million times.
  const sorted = new Float64Array(size);
  let at = 0;
  for (const list of lists) {
    sorted.set(list, at);
    at += list.length;
  }
  sorted.sort();
  const mid = size >> 1;
  return size % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** A counter kept in a map: found once, then incremented in place. */
type Tally = { n: number };

function bump(map: Map<string, Tally>, key: string) {
  const tally = map.get(key);
  if (tally) tally.n++;
  else map.set(key, { n: 1 });
}

/**
 * Offers one more candidate to a list of the n largest. The first offered wins
 * a tie: what sorting everything would give, without sorting tens of thousands
 * of words to keep ten.
 */
function offer(best: Counted[], n: number, label: string, value: number) {
  if (best.length === n && value <= best[n - 1].value) return;
  let at = best.length;
  while (at > 0 && best[at - 1].value < value) at--;
  best.splice(at, 0, { label, value });
  if (best.length > n) best.pop();
}

function top(map: Map<string, Tally>, n: number): Counted[] {
  const best: Counted[] = [];
  for (const [label, tally] of map) offer(best, n, label, tally.n);
  return best;
}

const NOT_ASCII = /[^\x00-\x7F]/;

/** Removes accents from a lowercase text (é → e) and unifies apostrophes. */
function unaccent(lower: string) {
  // Plain ASCII has no accent and only one odd apostrophe: nothing to decompose.
  if (!NOT_ASCII.test(lower)) return lower.includes("`") ? lower.replaceAll("`", "'") : lower;
  // Character by character where each one can be settled alone ("é" → "e"): nearly every message.
  const folds = foldTable();
  let out = "";
  let done = 0;
  for (let i = 0; i < lower.length; i++) {
    const fold = folds[lower.charCodeAt(i)];
    if (fold === KEEP) continue;
    if (fold === COMPLEX) return decompose(lower);
    out += lower.slice(done, i);
    if (fold !== DROP) out += String.fromCharCode(fold);
    done = i + 1;
  }
  return done ? out + lower.slice(done) : lower;
}

/** The full method, for scripts where a character cannot be settled alone (Korean, stacked marks…). */
function decompose(lower: string) {
  return lower
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2019\u2018`]/g, "'");
}

/** Lowercase without accents (é → e), apostrophes unified. */
export function normalize(text: string) {
  return unaccent(text.toLowerCase());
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
const GOOD_NIGHT_NORMALIZED = GOOD_NIGHT.map((phrase) => normalize(phrase).trim());

/** One pass that tells whether any of the phrases is there at all: most messages have none. */
function anyOf(phrases: string[]) {
  return new RegExp(phrases.map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"));
}
const LOVE_HINT = anyOf(LOVE_NORMALIZED);
const ILY_HINT = anyOf(ILY_NORMALIZED);
const GOOD_NIGHT_HINT = anyOf(GOOD_NIGHT_NORMALIZED);

type Acc = {
  id: string;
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
  emojis: Map<string, Tally>;
  /** Counts per word, the word being its number in the chat's lexicon. */
  words_: Counter;
  /** Days counted from 1970-01-01. */
  days: Set<number>;
  lastDay: number;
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

function emptyAcc(id: string): Acc {
  return {
    id,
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
    words_: new Counter(),
    days: new Set(),
    lastDay: NaN,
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

/** What the whole chat shares while it is read: each word and each emoji is judged once. */
type Shared = {
  /** Every word of three letters or more, numbered in the order met. */
  lexicon: Lexicon;
  /** Per word number: 1 when it is a word to rank, and its count in the chat. */
  ranked: number[];
  totals: number[];
  /** Every emoji as written → what it counts as, or null when it is not an emoji. */
  emojiSeen: Map<string, { label: string; love: boolean; tally: Tally } | null>;
  emojis: Map<string, Tally>;
  /** The last text read, lowercase and without accents. */
  normalized: string;
};

/** Computes every stat of a WhatsApp chat. Counting and parsing only. */
export function computeStats(chat: ParsedChat, options: StatsOptions): ChatStats {
  const from = parseDay(options.period.from);
  const to = parseDay(options.period.to) + DAY_MS; // inclusive end day
  const personIds = [...new Set(options.mapping.filter((id): id is string => !!id))];
  const acc = new Map(personIds.map((id) => [id, emptyAcc(id)]));
  // Sender → counters, settled once: a message then costs an array read, not a lookup by name.
  const bySender = options.mapping.map((id) => (id ? acc.get(id)! : null));

  /** Messages per day (days counted from 1970-01-01), in the order the days were met. */
  const perDay = new Map<number, Tally>();
  const perHour = new Array<number>(24).fill(0);
  const perWeekday = new Array<number>(7).fill(0);
  const shared: Shared = { lexicon: new Lexicon(), ranked: [], totals: [], emojiSeen: new Map(), emojis: new Map(), normalized: "" };

  let total = 0;
  let totalWords = 0;
  let firstILoveYou: { t: number; id: string } | null = null;

  let prev: Acc | null = null;
  let prevT = 0;
  let run = 0;
  let currentDay = NaN;
  let dayTally: Tally = { n: 0 };
  let weekday = 0;
  let morningTaken = false;
  let firstTaken = false;
  let morningDays = 0;

  const messages = chat.messages;
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const t = msg.t;
    if (t < from || t >= to) continue;
    const a = bySender[msg.s];
    if (!a) continue;
    // Times are wall clock stored as UTC: day and hour are plain arithmetic.
    const day = Math.floor(t / DAY_MS);
    const hour = Math.floor((t - day * DAY_MS) / HOUR_MS);

    total++;
    a.messages++;
    perHour[hour]++;

    // First message of the day (from 05:00) and first good morning (05:00–12:00).
    if (day !== currentDay) {
      // The day before ends with whoever wrote last.
      if (prev) prev.lastOfDay++;
      currentDay = day;
      morningTaken = false;
      firstTaken = false;
      weekday = (((day + 3) % 7) + 7) % 7; // 1970-01-01 was a Thursday; 0 = Monday
      const known = perDay.get(day);
      if (known) dayTally = known;
      else perDay.set(day, (dayTally = { n: 0 }));
    }
    dayTally.n++;
    if (a.lastDay !== day) {
      a.lastDay = day;
      a.days.add(day);
    }
    perWeekday[weekday]++;
    if (weekday >= 5) a.weekend++;
    if (hour >= 5) {
      if (hour < 8) a.early++;
      if (!firstTaken) {
        firstTaken = true;
        a.firstOfDay++;
      }
      if (hour < 12 && !morningTaken) {
        morningTaken = true;
        morningDays++;
        a.morningFirst++;
      }
    } else if (hour < 4) a.night++;

    if (prev) {
      const gap = t - prevT;
      // Reply speed: time since the other person's last message.
      if (prev !== a && gap >= 0 && gap <= REPLY_CAP_MS) a.replyGaps.push(gap);
      if (gap >= SILENCE_MS) a.restarts++;
    }
    run = prev === a ? run + 1 : 1;
    if (run > a.burst) a.burst = run;
    prev = a;
    prevT = t;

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
      totalWords += analyseText(msg.text, a, shared);
      if (!firstILoveYou && ILY_HINT.test(shared.normalized) && ILY_NORMALIZED.some((phrase) => countOccurrences(shared.normalized, phrase) > 0)) {
        firstILoveYou = { t, id: a.id };
      }
    }
  }

  if (prev) prev.lastOfDay++;

  // Streak: consecutive days where every person wrote at least once
  // (for groups of 3+, days where the group was active).
  const streakPeople = personIds.length <= 2 ? personIds.map((id) => acc.get(id)!) : [];
  let bestDays = 0;
  let bestFrom = 0;
  let bestTo = 0;
  let streak = 0;
  let runStart = 0;
  for (let t = from; t < to; t += DAY_MS) {
    const day = Math.round(t / DAY_MS);
    const ok = streakPeople.length ? streakPeople.every((a) => a.days.has(day)) : perDay.has(day);
    if (ok) {
      if (streak === 0) runStart = day;
      streak++;
      if (streak > bestDays) {
        bestDays = streak;
        bestFrom = runStart;
        bestTo = day;
      }
    } else {
      streak = 0;
    }
  }
  const best = bestDays ? { days: bestDays, from: dayLabel(bestFrom), to: dayLabel(bestTo) } : { days: 0, from: null, to: null };

  // The busiest day and month, the first met winning a tie. Days are named here, once each.
  const perMonth = new Map<string, number>();
  let busiestDay: Counted | null = null;
  for (const [day, tally] of perDay) {
    const label = dayLabel(day);
    if (!busiestDay || tally.n > busiestDay.value) busiestDay = { label, value: tally.n };
    const month = label.slice(0, 7);
    perMonth.set(month, (perMonth.get(month) ?? 0) + tally.n);
  }
  let busiestMonth: Counted | null = null;
  for (const [label, value] of perMonth) {
    if (!busiestMonth || value > busiestMonth.value) busiestMonth = { label, value };
  }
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

  const words = shared.lexicon.words;
  const people: PersonStats[] = personIds.map((id) => {
    const a = acc.get(id)!;
    const topWords: Counted[] = [];
    for (let i = 0; i < a.words_.keys.length; i++) offer(topWords, 5, words[a.words_.keys[i]], a.words_.counts[i]);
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
      topWords,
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

  const topWords: Counted[] = [];
  for (let id = 0; id < words.length; id++) if (shared.ranked[id]) offer(topWords, 10, words[id], shared.totals[id]);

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
    // Every reply belongs to someone: the chat's replies are everyone's, read together.
    medianReplyMs: median(...personIds.map((id) => acc.get(id)!.replyGaps)),
    longestStreak: best,
    nightMessages: sum((p) => p.nightMessages),
    topEmojis: top(shared.emojis, 10),
    topWords,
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

/** A word worth ranking: three letters or more, not a filler, not a noise. */
function isRanked(word: string) {
  return !STOP_WORDS.has(word) && !STOP_WORDS.has(normalize(word)) && isRealWord(word);
}

// An emoji is "©", "®" or sits at U+203C and above: without one of these there is nothing to look for.
const MAYBE_EMOJI = /[©®\u203C-\uFFFF]/;
const VARIATION = /\uFE0F/g;
const LOWERCASE = /[a-z]/;
const LETTER = /\p{L}/gu;
const TWO_WORDS = /\p{L}\s+\p{L}/u;
// A letter beyond U+FFFF (two characters in a string): rare, and read the slow way.
const ASTRAL_LETTER = /(?![\u0000-\uFFFF])\p{L}/u;

/** Counts one word of three letters or more, given as a stretch of a text. */
function countWord(text: string, start: number, end: number, hash: number, a: Acc, shared: Shared) {
  const id = shared.lexicon.find(text, start, end, hash);
  if (id === shared.ranked.length) {
    shared.ranked.push(isRanked(shared.lexicon.words[id]) ? 1 : 0);
    shared.totals.push(0);
  }
  if (!shared.ranked[id]) return;
  shared.totals[id]++;
  a.words_.add(id);
}

function readEmoji(written: string, shared: Shared) {
  const label = written.replace(VARIATION, "");
  if (NOT_EMOJI.has(label)) return null;
  let tally = shared.emojis.get(label);
  if (!tally) shared.emojis.set(label, (tally = { n: 0 }));
  return { label, love: LOVE_EMOJIS.some((love) => label.startsWith(love)), tally };
}

/**
 * Counts what one message holds, and returns its number of words (links included).
 * Runs once per message: everything that can be skipped for a plain message is.
 */
function analyseText(text: string, a: Acc, shared: Shared) {
  const rich = MAYBE_EMOJI.test(text);
  if (rich) {
    const found = text.match(EMOJI_RE);
    if (found) {
      for (const written of found) {
        let emoji = shared.emojiSeen.get(written);
        if (emoji === undefined) shared.emojiSeen.set(written, (emoji = readEmoji(written, shared)));
        if (!emoji) continue;
        a.emojiCount++;
        emoji.tally.n++;
        bump(a.emojis, emoji.label);
        if (emoji.love) a.love++;
      }
    }
  }

  const plain = text.includes("http") || text.includes("www.") ? text.replace(URL_RE, " ") : text;
  const lowerText = text.toLowerCase();
  const lower = plain === text ? lowerText : plain.toLowerCase();
  const n = unaccent(lowerText);
  shared.normalized = n;

  a.texts++;
  if (plain.includes("?")) a.questions++;
  if (plain.includes("!")) a.exclaims++;
  if (plain !== text) a.links++;
  // Written in capitals: at least two words, no lowercase letter.
  if (!LOWERCASE.test(plain) && plain === plain.toUpperCase() && TWO_WORDS.test(plain) && (plain.match(LETTER)?.length ?? 0) >= 8) a.shouts++;

  // The words, read in place: a run of letters is a word, hashed as it is walked.
  let count = 0;
  if (rich && ASTRAL_LETTER.test(lower)) {
    const words = lower.match(WORD_RE) ?? [];
    count = words.length;
    for (const word of words) {
      if (word.length < 3) continue;
      let hash = WORD_HASH;
      for (let k = 0; k < word.length; k++) hash = wordHash(hash, word.charCodeAt(k));
      countWord(word, 0, word.length, hash, a, shared);
    }
  } else {
    const letters = letterTable();
    const size = lower.length;
    let i = 0;
    while (i < size) {
      let c = lower.charCodeAt(i);
      if (!letters[c]) {
        i++;
        continue;
      }
      const start = i;
      let hash = WORD_HASH;
      do {
        hash = wordHash(hash, c);
        i++;
      } while (i < size && letters[(c = lower.charCodeAt(i))]);
      count++;
      if (i - start >= 3) countWord(lower, start, i, hash, a, shared);
    }
  }
  a.words += count;
  // Lowercasing keeps the words as they are, unless it made the text longer ("İ" becomes two characters).
  const length = lower.length === plain.length ? count : countWords(plain);
  if (length > a.longest) a.longest = length;

  if (LOVE_HINT.test(n)) {
    for (const phrase of LOVE_NORMALIZED) a.love += countOccurrences(n, phrase);
  }
  if (GOOD_NIGHT_HINT.test(n) && GOOD_NIGHT_NORMALIZED.some((phrase) => countOccurrences(n, phrase) > 0)) a.goodNight++;
  a.laughs += n.match(LAUGH_WORDS)?.length ?? 0;
  if (rich) a.laughs += text.match(LAUGH_EMOJIS)?.length ?? 0;

  return plain === text ? length : countWords(text);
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
