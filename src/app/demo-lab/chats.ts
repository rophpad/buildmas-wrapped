/*
 * Made-up WhatsApp exports (iPhone format, French), written the way WhatsApp
 * writes them, so that the example wraps go through the very same parser and
 * statistics as a real chat. Seeded: the same file comes out every time.
 */

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const pick = <T,>(r: Rand, list: readonly T[]): T => list[Math.floor(r() * list.length)];
const chance = (r: Rand, p: number) => r() < p;
const between = (r: Rand, lo: number, hi: number) => lo + r() * (hi - lo);
/** A log-normal delay, in seconds, around a median. */
const lag = (r: Rand, median: number, spread = 0.9) => median * Math.exp((r() + r() + r() - 1.5) * 2 * spread);

type Kind = "text" | "voice" | "photo" | "video" | "sticker" | "deleted";

export type Member = {
  name: string;
  /** Share of the messages. */
  weight: number;
  /** Typical wait before answering, in seconds. */
  reply: number;
  /** Hours of the day (0-23) where this person is more or less awake. */
  hours: number[];
  /** Odds of each kind of message (the rest is text). */
  media: Partial<Record<Exclude<Kind, "text">, number>>;
  /** Emojis added at the end of a message, and how often. */
  emojis: string[];
  emojiRate: number;
  /** Their own lines, on top of the shared ones. */
  lines: string[];
  /** Lines said in capitals, with exclamation marks. */
  shouts?: string[];
  shoutRate?: number;
  /** Links shared, and how often. */
  links?: string[];
  linkRate?: number;
  /** Odds a line becomes a question. */
  questionRate?: number;
};

export type ChatPlan = {
  seed: number;
  members: Member[];
  /** First and last day, "YYYY-MM-DD". */
  from: string;
  to: string;
  /** Messages per day on an ordinary day. */
  perDay: number;
  /** Day-by-day multiplier (1 by default). */
  boost: (date: string, weekday: number) => number;
  /** Probability a day has no message at all. */
  quietDays: number;
  /** Lines every member can say, by moment of the day. */
  shared: { morning: string[]; day: string[]; evening: string[]; night: string[]; any: string[] };
  /** Lines inserted at a given moment: [date, time, member index, text]. */
  scripted?: [string, string, number, string][];
  /** System lines (group events): [date, time, text]. */
  events?: [string, string, string][];
  /** Hours where conversations start. */
  startHours: number[];
};

const pad = (n: number, size = 2) => String(n).padStart(n < 0 ? 0 : size, "0");

const FILL = {
  food: ["du poisson braisé", "de l'attiéké", "des pâtes", "du riz sauce arachide", "de l'igname pilée", "une pizza", "du pain avec des œufs", "des alocos", "du poulet braisé"],
  place: ["Fidjrossè", "Akpakpa", "Cadjehoun", "Calavi", "Ganhi", "Ouidah", "Haie Vive", "Cotonou", "Jéricho"],
  time: ["20 h", "19 h 30", "18 h", "demain matin", "ce soir", "dans 10 minutes", "dans 5 minutes", "tout à l'heure"],
  day: ["demain", "samedi", "dimanche", "vendredi", "lundi", "ce week-end"],
};

function fill(r: Rand, text: string) {
  return text.replace(/\{(food|place|time|day|n)\}/g, (_, key: string) => (key === "n" ? String(2 + Math.floor(r() * 28)) : pick(r, FILL[key as keyof typeof FILL])));
}

function moment(hour: number): "morning" | "day" | "evening" | "night" {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 18) return "day";
  if (hour >= 18 && hour < 23) return "evening";
  return "night";
}

type Line = { t: number; who: number; kind: Kind | "event"; text: string };

export function makeChat(plan: ChatPlan): string {
  const r = seeded(plan.seed);
  const lines: Line[] = [];
  const from = Date.UTC(+plan.from.slice(0, 4), +plan.from.slice(5, 7) - 1, +plan.from.slice(8, 10));
  const to = Date.UTC(+plan.to.slice(0, 4), +plan.to.slice(5, 7) - 1, +plan.to.slice(8, 10));
  const total = plan.members.reduce((sum, m) => sum + m.weight, 0);
  const startHours = plan.startHours;
  const startTotal = startHours.reduce((a, b) => a + b, 0);

  const hourOf = (weights: number[], sum: number) => {
    let x = r() * sum;
    for (let h = 0; h < 24; h++) {
      x -= weights[h];
      if (x <= 0) return h;
    }
    return 23;
  };

  const who = (hour: number, not?: number) => {
    const weights = plan.members.map((m, i) => (i === not ? 0 : m.weight * (0.15 + m.hours[hour])));
    const sum = weights.reduce((a, b) => a + b, 0);
    let x = r() * sum;
    for (let i = 0; i < weights.length; i++) {
      x -= weights[i];
      if (x <= 0) return i;
    }
    return 0;
  };

  const kindOf = (member: Member): Kind => {
    let x = r();
    for (const [kind, odds] of Object.entries(member.media) as [Kind, number][]) {
      x -= odds;
      if (x <= 0) return kind;
    }
    return "text";
  };

  const textOf = (member: Member, hour: number): string => {
    const m = moment(hour);
    let text: string;
    const x = r();
    if (member.shouts && chance(r, member.shoutRate ?? 0)) text = pick(r, member.shouts);
    else if (member.links && chance(r, member.linkRate ?? 0)) text = pick(r, member.links);
    else if (x < 0.34) text = pick(r, plan.shared[m]);
    else if (x < 0.62) text = pick(r, member.lines);
    else text = pick(r, plan.shared.any);
    text = fill(r, text);
    if (member.questionRate && !text.endsWith("?") && !text.endsWith("!") && !/^https?:/.test(text) && chance(r, member.questionRate * 0.25)) text = `${text} ?`;
    if (chance(r, member.emojiRate) && !/^https?:/.test(text)) text = `${text} ${pick(r, member.emojis)}`;
    return text;
  };

  for (let day = from, index = 0; day <= to; day += 86_400_000, index++) {
    const date = new Date(day);
    const key = date.toISOString().slice(0, 10);
    const weekday = (date.getUTCDay() + 6) % 7;
    const boost = plan.boost(key, weekday);
    if (boost <= 0 || (boost <= 1 && chance(r, plan.quietDays))) continue;
    const noisy = Math.exp((r() + r() - 1) * 0.55);
    let left = Math.max(2, Math.round(plan.perDay * boost * noisy));
    while (left > 0) {
      const size = Math.min(left, 2 + Math.floor(r() * r() * 26));
      left -= size;
      let hour = hourOf(startHours, startTotal);
      let minute = Math.floor(r() * 60);
      let second = Math.floor(r() * 60);
      let t = day + hour * 3_600_000 + minute * 60_000 + second * 1000;
      let current = who(hour);
      for (let i = 0; i < size; i++) {
        hour = Math.floor((t - day) / 3_600_000);
        if (hour > 23) break;
        const member = plan.members[current];
        const kind = kindOf(member);
        lines.push({ t, who: current, kind, text: kind === "text" ? textOf(member, hour) : "" });
        // Someone keeps writing a little, or the other answers.
        if (chance(r, 0.34)) t += Math.round(lag(r, 12, 0.6)) * 1000 + 2000;
        else {
          const next = who(hour, current);
          t += Math.round(lag(r, plan.members[next].reply, 0.9)) * 1000 + 3000;
          current = next;
        }
      }
    }
  }

  for (const [date, time, index, text] of plan.scripted ?? []) {
    const t = Date.parse(`${date}T${time}:00Z`);
    lines.push({ t, who: index, kind: "text", text });
  }
  for (const [date, time, text] of plan.events ?? []) lines.push({ t: Date.parse(`${date}T${time}:00Z`), who: -1, kind: "event", text });

  lines.sort((a, b) => a.t - b.t);

  const out: string[] = [];
  let serial = 1;
  for (const line of lines) {
    const d = new Date(line.t);
    const stamp = `[${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}]`;
    const file = (label: string, ext: string) => `${pad(serial++, 8)}-${label}-${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}-${pad(d.getUTCHours())}-${pad(d.getUTCMinutes())}-${pad(d.getUTCSeconds())}.${ext}`;
    if (line.kind === "event") {
      out.push(`${stamp} ${line.text}`);
      continue;
    }
    const name = plan.members[line.who].name;
    let body: string;
    if (line.kind === "text") body = line.text;
    else if (line.kind === "voice") body = `‎<pièce jointe : ${file("AUDIO", "opus")}>`;
    else if (line.kind === "photo") body = `‎<pièce jointe : ${file("PHOTO", "jpg")}>`;
    else if (line.kind === "video") body = `‎<pièce jointe : ${file("VIDEO", "mp4")}>`;
    else if (line.kind === "sticker") body = `‎<pièce jointe : ${file("STICKER", "webp")}>`;
    else body = "Ce message a été supprimé";
    out.push(`${stamp} ${name}: ${body}`);
  }
  return out.join("\n");
}

/** Weights by hour of the day, from a list of [fromHour, toHour, weight]. */
export function hours(base: number, ranges: [number, number, number][]) {
  const result = new Array<number>(24).fill(base);
  for (const [a, b, w] of ranges) for (let h = a; h <= b; h++) result[h % 24] = w;
  return result;
}
