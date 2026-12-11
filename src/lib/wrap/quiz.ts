import { badge, bigWord, type Header, mood, opening, power, quote, type Role, takeaway } from "./conference";
import { Deck } from "./manual";
import type { Swatch, Theme } from "./themes";
import { THEME_FOR_TYPE } from "./themes";
import type { ImageElement, Wrap } from "./types";
import { uid } from "./types";

/*
 * Event quizzes: a few one-tap questions (some also take the user's own
 * words), turned into poster slides and a badge. "Mon DevFest" is one; the
 * wraps made for a business on request are others, with their own questions,
 * colours and logo. A definition is plain data, so a custom one can be kept in
 * the database and edited from the admin page.
 */

export type QuizLayout = "word" | "power" | "quote" | "takeaway" | "mood";

export const QUIZ_LAYOUTS: { id: QuizLayout; label: string }[] = [
  { id: "word", label: "Grand mot" },
  { id: "power", label: "Profil (emoji en grand)" },
  { id: "quote", label: "Bulle de phrase" },
  { id: "takeaway", label: "Sac (ce qu'on ramène)" },
  { id: "mood", label: "Emoji géant" },
];

export type QuizChoice = {
  id: string;
  /** The answer, as offered in the quiz. */
  label: string;
  /** What the slide shows in big letters (on the profile question: the profile's name). */
  word: string;
  /** Takes the place of the question's emoji. */
  emoji?: string;
  line: string;
  /** Its line on the badge, when the question has one (the word otherwise). */
  short?: string;
};

export type QuizStep = {
  key: string;
  /** The question, as asked in the quiz. */
  title: string;
  /** Above the answer on its slide. */
  head: string;
  emoji: string;
  layout: QuizLayout;
  /** Answers vary from one person to the next: the quiz also takes the user's own words, with this sentence on the slide. */
  open?: { placeholder: string; line: string };
  /** The answer's row on the badge, under this label. */
  badge?: string;
  choices: QuizChoice[];
};

/** `backdrop`: the theme swatch behind the badge, in another colour than the role's so the badge stands out. */
export type QuizRole = Role & { id: string; backdrop: number };

export type QuizDefinition = {
  /** "devfest", or the id of a custom wrap. */
  id: string;
  type: "devfest" | "quiz";
  /** The wrap's title, also the quiz's heading. */
  title: string;
  /** Under the heading on the quiz's first screen. */
  intro: string;
  /** In giant letters on the cover. */
  cover: string;
  year: string;
  /** The event's name, on top of every slide and on the badge. */
  event: string;
  /** Asks where the event took place: the event's name becomes "{event} {place}". */
  place?: { label: string; placeholder: string };
  /** At the foot of the cover. "{event}" is replaced by the event's name. */
  coverLine: string;
  /** What was on the badge: not a slide of its own, it colours the cover and the badge. With one role, it is not asked. */
  roles: { title: string; options: QuizRole[] };
  questions: QuizStep[];
  /** The question whose answer is the profile, shown big on the badge, and the profile when it has no answer. */
  profile?: { key: string; label: string };
  fallback: { emoji: string; title: string; line: string };
  badge: { subtitle: string; footer: string };
  themeId: string;
  /** A custom wrap's own colours. */
  theme?: Theme;
  /** A custom wrap's logo, on the cover and the badge. */
  logo?: string;
};

/** `open`: the user may also type their own answer, kept as it is in `answers`. */
export type QuizQuestion = { key: string; title: string; options: { id: string; label: string }[]; open?: { placeholder: string } };

/** The longest answer a user may type. */
export const OPEN_MAX = 60;

export type QuizValues = {
  name: string;
  photo: string;
  /** Where the event took place, when the quiz asks. */
  place: string;
  /** Question key → chosen option id, or on an open question the user's own words. */
  answers: Record<string, string>;
};

export const emptyQuiz = (): QuizValues => ({ name: "", photo: "", place: "", answers: {} });

/** The screens of the quiz: the role (when there is a choice), then the questions. */
export function quizQuestions(def: QuizDefinition): QuizQuestion[] {
  const roles = def.roles.options.length > 1 ? [{ key: "role", title: def.roles.title, options: def.roles.options.map((r) => ({ id: r.id, label: r.label })) }] : [];
  return [
    ...roles,
    ...def.questions.map((q) => ({ key: q.key, title: q.title, options: q.choices.map((c) => ({ id: c.id, label: c.label })), ...(q.open ? { open: { placeholder: q.open.placeholder } } : {}) })),
  ];
}

/** The answer to each question: one of its choices, or on an open question the user's own words. */
function chosen(def: QuizDefinition, answers: Record<string, string>) {
  return def.questions.flatMap((question) => {
    const raw = answers[question.key] ?? "";
    const choice = question.choices.find((c) => c.id === raw);
    if (choice) return [{ question, choice }];
    const own = raw.trim().slice(0, OPEN_MAX);
    if (!question.open || !own) return [];
    return [{ question, choice: { id: "own", label: own, word: own, line: question.open.line, short: own } satisfies QuizChoice }];
  });
}

/**
 * What can be counted of a person's answers, for the organiser: the option
 * picked on each question. A typed answer counts as "own", never its words.
 */
export function answerIds(def: QuizDefinition, answers: Record<string, string>) {
  const out: { key: string; option: string }[] = [];
  const role = def.roles.options.find((r) => r.id === answers.role);
  if (role && def.roles.options.length > 1) out.push({ key: "role", option: role.id });
  for (const { question, choice } of chosen(def, answers)) out.push({ key: question.key, option: choice.id });
  return out;
}

/** The profile: the answer to the profile question. */
export function quizProfile(def: QuizDefinition, answers: Record<string, string>) {
  const question = def.profile ? def.questions.find((q) => q.key === def.profile!.key) : undefined;
  const pick = question?.choices.find((c) => c.id === answers[question.key]);
  return pick ? { emoji: pick.emoji ?? question!.emoji, title: pick.word, line: pick.line } : def.fallback;
}

/** "Lomé", "DevFest Lomé" or "devfest lomé 2026" → "DevFest Lomé", for an event called "DevFest". */
export function placeName(event: string, place: string) {
  const prefix = new RegExp(`^${event.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b\\s*`, "i");
  const where = place
    .trim()
    .replace(prefix, "")
    .replace(/\s*\b(19|20)\d{2}$/, "")
    .trim();
  return where ? `${event} ${where}` : event;
}

/** The logo, small, in the top corner of the cover. */
function logoOn(url: string, x: number, y: number, size: number): ImageElement {
  return { id: uid("e"), kind: "image", x, y, w: size, h: size, rotation: 0, url, mask: "rounded", border: null };
}

export function generateQuizWrap(input: { id: string; values: QuizValues; definition: QuizDefinition; themeId?: string }): Wrap {
  const def = input.definition;
  const v = input.values;
  const name = v.name.trim() || "Moi";
  const event = def.place ? placeName(def.event, v.place) : def.event;
  const role = def.roles.options.find((r) => r.id === v.answers.role) ?? def.roles.options[0];
  const picks = chosen(def, v.answers);
  const pick = (key: string) => picks.find((p) => p.question.key === key);
  const profile = quizProfile(def, v.answers);
  const deck = new Deck();
  const total = String(picks.length + 2).padStart(2, "0");
  const top = (): Header => ({ event, right: `${String(deck.slides.length + 1).padStart(2, "0")} / ${total}` });
  const t = def.type;

  // The first three slides are the free ones: the cover, then the first two answers.
  deck.add(`${t}/cover`, opening(top(), def.year, name, v.photo, role, def.coverLine.replace(/\{event\}/g, event), def.cover));
  if (def.logo) deck.slides[0].elements.push(logoOn(def.logo, 1080 - 72 - 150, 1610, 150));
  for (const { question, choice } of picks) {
    const icon = choice.emoji ?? question.emoji;
    const id = `${t}/${question.key}`;
    if (question.layout === "power") deck.add(id, power(top(), question.head, icon, choice.word, choice.line), 5000);
    else if (question.layout === "quote") deck.add(id, quote(top(), question.head, choice.word, choice.line));
    else if (question.layout === "takeaway") deck.add(id, takeaway(top(), question.head, choice.word, choice.line));
    else if (question.layout === "mood") deck.add(id, mood(top(), question.head, icon, choice.word, choice.line));
    else deck.add(id, bigWord(top(), question.head, choice.word, icon, choice.line));
  }

  // The badge: the answers line by line, then the profile.
  const rows: { label: string; value: string }[] = [];
  // A typed answer can be long: the badge keeps its first words.
  const fit = (value: string) => (value.length > 20 ? `${value.slice(0, 21).replace(/\s+\S*$/, "") || value.slice(0, 19)}…` : value);
  for (const question of def.questions) {
    const answer = pick(question.key)?.choice;
    const value = answer ? (answer.short ?? answer.word) : "";
    if (question.badge && value) rows.push({ label: question.badge, value: fit(value) });
  }
  deck.add(`${t}/badge`, badge(event, def.badge.subtitle, name, v.photo, role, rows.slice(0, 5), profile.title, profile.emoji, def.badge.footer, def.logo), 6000);
  deck.slides[deck.slides.length - 1].swatch = role.backdrop;

  if (def.profile) deck.fact("profile", def.profile.label, profile.title, profile.emoji);
  for (const { question, choice } of picks) if (question.key !== def.profile?.key) deck.fact(`answer.${question.key}`, question.head.toLowerCase(), choice.short ?? choice.word, choice.emoji ?? question.emoji);
  deck.data.attendee = [{ label: name, value: 1 }];
  deck.data.event = [{ label: event, value: 1 }];

  const now = new Date().toISOString();
  const theme = def.theme;
  return {
    version: 1,
    id: input.id,
    type: t,
    title: def.title,
    themeId: input.themeId ?? theme?.id ?? def.themeId ?? THEME_FOR_TYPE[t],
    ...(theme ? { theme } : {}),
    period: { from: `${def.year}-01-01`, to: `${def.year}-12-31` },
    people: [],
    stats: null,
    data: deck.data,
    facts: deck.facts,
    slides: deck.slides,
    createdAt: now,
    updatedAt: now,
  };
}

/* ------------------------------------------------------------------ */
/* A custom wrap's colours                                              */
/* ------------------------------------------------------------------ */

const HEX = /^#[0-9a-f]{6}$/i;

export function isHex(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

/** Dark or white text, whichever reads better on this colour. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return light > 0.36 ? "#1E1E1E" : "#FFFFFF";
}

/**
 * A theme from four colours, laid out like the DevFest one: each colour edge
 * to edge in turn, the next one as the big round shape, white cards, and an
 * off-white slide.
 */
export function quizTheme(id: string, name: string, colors: [string, string, string, string]): Theme {
  const swatch = (bg: string, accent: string): Swatch => ({ bg, ink: inkOn(bg), accent, accentInk: inkOn(accent), card: "#FFFFFF", cardInk: "#1E1E1E" });
  return {
    id,
    name,
    hint: "Les couleurs de votre événement",
    look: "flat",
    fonts: { display: "outfit", body: "onest" },
    uppercase: false,
    swatches: [...colors.map((color, i) => swatch(color, colors[(i + 2) % 4])), swatch("#F0F0F0", colors[0])],
    palette: colors,
    pattern: "none",
    stickers: ["emoji:🎤", "emoji:🎉", "emoji:✨", "emoji:🚀", "sparkle", "star"],
  };
}

/* ------------------------------------------------------------------ */
/* From a business's request to a quiz                                  */
/* ------------------------------------------------------------------ */

export type QuizRequest = { event: string; questions: { title: string; answers: string[]; open: boolean }[]; colors: string[]; logoUrl: string };

/** Layouts given in turn to a request's questions: the second one is the profile. */
const ORDER: QuizLayout[] = ["word", "power", "quote", "takeaway", "mood", "word"];

/**
 * A first quiz from what the business sent, for the admin to finish: the
 * sentences under each answer, the emojis and the badge labels are theirs to
 * write before publishing.
 */
export function draftDefinition(id: string, request: QuizRequest, year = new Date().getFullYear()): QuizDefinition {
  const event = request.event.trim() || "Mon événement";
  const colors = request.colors.filter(isHex);
  const four = (colors.length >= 4 ? colors.slice(0, 4) : ["#FF5C39", "#151334", "#FFC93C", "#2FD4A0"]) as [string, string, string, string];
  const themeId = `custom:${id}`;
  const questions: QuizStep[] = request.questions.slice(0, 6).map((q, i) => {
    const head = q.title.replace(/\s*\?\s*$/, "").trim();
    return {
      key: `q${i + 1}`,
      title: q.title.trim(),
      head,
      emoji: "✨",
      layout: ORDER[i] ?? "word",
      ...(q.open ? { open: { placeholder: "Ta réponse", line: "" } } : {}),
      ...(i < 4 ? { badge: head.split(/\s+/).slice(0, 2).join(" ") } : {}),
      choices: q.answers.slice(0, 5).map((answer, j) => ({ id: `r${j + 1}`, label: answer, word: answer, line: "" })),
    };
  });
  const n = questions.length;
  return {
    id,
    type: "quiz",
    title: `Mon ${event}`,
    intro: `${n} questions, un tap chacune. Ton ${event} en ${n + 2} slides, prêt à partager.`,
    cover: `Mon\n${event}`,
    year: String(year),
    event,
    coverLine: "Ma journée au {event}.",
    roles: { title: "Tu étais là en tant que…", options: [{ id: "public", label: "Participant", color: four[0], ink: inkOn(four[0]), icon: "🎟️", backdrop: 2 }] },
    questions,
    ...(questions[1] ? { profile: { key: questions[1].key, label: "ton profil" } } : {}),
    fallback: { emoji: "🧭", title: "Le curieux", line: "Un peu de tout, et c'était parfait." },
    badge: { subtitle: String(year), footer: "Merci d'être venu. À l'année prochaine !" },
    themeId,
    theme: quizTheme(themeId, event, four),
    ...(request.logoUrl ? { logo: request.logoUrl } : {}),
  };
}

const LAYOUTS = new Set(QUIZ_LAYOUTS.map((l) => l.id));
const str = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.length <= max;

/** What is wrong with one question of a quiz (or of the question bank), or null. */
export function stepProblem(value: unknown): string | null {
  if (!value || typeof value !== "object") return "Question vide.";
  const q = value as QuizStep;
  if (!str(q.key, 30) || q.key === "role") return `Question ${q.key ?? "?"} : clé manquante ou "role".`;
  if (!str(q.title, 120) || !str(q.head, 120) || !str(q.emoji, 16)) return `Question ${q.key} : title, head et emoji sont requis.`;
  if (!LAYOUTS.has(q.layout)) return `Question ${q.key} : layout inconnu (${[...LAYOUTS].join(", ")}).`;
  if (q.open && (typeof q.open.placeholder !== "string" || typeof q.open.line !== "string")) return `Question ${q.key} : open demande placeholder et line.`;
  if (q.badge !== undefined && typeof q.badge !== "string") return `Question ${q.key} : badge doit être un texte.`;
  if (!Array.isArray(q.choices) || (!q.choices.length && !q.open)) return `Question ${q.key} : des réponses, ou une réponse libre.`;
  const ids = new Set<string>();
  for (const c of q.choices) {
    if (!str(c?.id, 30) || c.id === "own" || ids.has(c.id)) return `Question ${q.key} : réponse sans id, en double ou "own".`;
    ids.add(c.id);
    if (!str(c.label, 90) || !str(c.word, 90) || typeof c.line !== "string") return `Question ${q.key}, réponse ${c.id} : label, word et line sont requis.`;
  }
  return null;
}

/** What is wrong with a quiz edited by hand, or null when it can be published. */
export function definitionProblem(value: unknown): string | null {
  if (!value || typeof value !== "object") return "Ce n'est pas un objet.";
  const d = value as QuizDefinition;
  if (d.type !== "quiz") return 'type doit valoir "quiz".';
  for (const key of ["id", "title", "intro", "cover", "year", "event", "coverLine", "themeId"] as const) if (!str(d[key], 200)) return `${key} manque ou est trop long.`;
  if (!Array.isArray(d.roles?.options) || !d.roles.options.length) return "Il faut au moins un rôle.";
  for (const r of d.roles.options) if (!str(r.id, 30) || !str(r.label, 30) || !isHex(r.color) || !isHex(r.ink) || typeof r.backdrop !== "number") return `Rôle ${r.id ?? "?"} : id, label, color, ink (#RRGGBB) et backdrop sont requis.`;
  if (!Array.isArray(d.questions) || d.questions.length < 1 || d.questions.length > 8) return "Il faut de 1 à 8 questions.";
  const keys = new Set<string>();
  for (const q of d.questions) {
    if (keys.has(q?.key)) return `Question ${q.key} : clé en double.`;
    const problem = stepProblem(q);
    if (problem) return problem;
    keys.add(q.key);
  }
  if (d.profile && !keys.has(d.profile.key)) return "profile.key ne correspond à aucune question.";
  if (!str(d.fallback?.title, 60) || !str(d.fallback?.emoji, 16)) return "fallback : title et emoji sont requis.";
  if (typeof d.badge?.subtitle !== "string" || typeof d.badge?.footer !== "string") return "badge : subtitle et footer sont requis.";
  if (d.theme && (d.theme.id !== d.themeId || !Array.isArray(d.theme.swatches) || d.theme.palette?.length !== 4)) return "theme : son id doit être themeId, avec 4 couleurs.";
  return null;
}

/** Answers to show a quiz's slides in the admin preview: the first choice of each question. */
export function sampleValues(def: QuizDefinition): QuizValues {
  const answers: Record<string, string> = { role: def.roles.options[0]?.id ?? "" };
  for (const q of def.questions) answers[q.key] = q.choices[0]?.id ?? (q.open ? "Une réponse à moi" : "");
  return { name: "Kossi", photo: "", place: "", answers };
}
