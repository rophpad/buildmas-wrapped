import { BANK_MAX_CHOICES, withEvent } from "./bank";
import { DEVFEST_BLUE, DEVFEST_GREEN, DEVFEST_RED, DEVFEST_YELLOW } from "./conference";
import { DEVFEST_DEFINITION } from "./devfest";
import { draftDefinition, inkOn, isHex, type QuizDefinition, type QuizLayout, quizTheme, type QuizStep, stepProblem } from "./quiz";

/*
 * A wrap a business composes itself: its event, its colours and logo, and
 * three to six questions, taken from the bank (and reworded if it likes) or
 * written by itself. The draft keeps the questions as written, with
 * `{event}` in them; the quiz is made from it (composeDefinition).
 */

export type BuilderDraft = {
  event: string;
  year: string;
  colors: [string, string, string, string];
  /** A small PNG kept inline, or an uploaded image's URL. Empty: no logo. */
  logo: string;
  questions: QuizStep[];
  /**
   * "devfest": the business's own version of « Mon DevFest » (only for its
   * owners, see reserved_wraps). It keeps the DevFest wrap's badge, roles and
   * city question; the business changes its questions, colours, year and logo.
   */
  base?: "devfest";
};

export const BUILDER_MIN = 3;
export const BUILDER_MAX = 6;
export const EVENT_MAX = 40;

/** Colour sets to start from: one slide background each, the text colour follows. */
export const PALETTES: { name: string; colors: BuilderDraft["colors"] }[] = [
  { name: "WrapCraft", colors: ["#FF5C39", "#151334", "#FFC93C", "#2FD4A0"] },
  { name: "Tech", colors: ["#4285F4", "#EA4335", "#FBBC04", "#34A853"] },
  { name: "Savane", colors: ["#F4A300", "#C1272D", "#0B6E4F", "#1E1E1E"] },
  { name: "Lagune", colors: ["#00A6A6", "#1B2A49", "#F26B38", "#F5E6CC"] },
  { name: "Nuit", colors: ["#151334", "#7C6BFF", "#FF5C39", "#2A2759"] },
];

/** The layouts as a business reads them. */
export const BUILDER_LAYOUTS: { id: QuizLayout; label: string }[] = [
  { id: "word", label: "Réponse en grand" },
  { id: "power", label: "Profil (le cœur du badge)" },
  { id: "quote", label: "Bulle de phrase" },
  { id: "takeaway", label: "Sac à emporter" },
  { id: "mood", label: "Emoji géant" },
];

/** Layouts given in turn to the questions a business writes itself. */
const OWN_LAYOUTS: QuizLayout[] = ["word", "quote", "takeaway", "mood", "word", "quote"];

export const DEVFEST_COLORS: BuilderDraft["colors"] = [DEVFEST_BLUE, DEVFEST_RED, DEVFEST_YELLOW, DEVFEST_GREEN];

/** « Mon DevFest » as a draft, to edit it: "DevFest" in its texts becomes {event}. */
export function devfestDraft(): BuilderDraft {
  const generic = <T>(value: T): T => JSON.parse(JSON.stringify(value).replace(/DevFest/g, "{event}"));
  return { base: "devfest", event: DEVFEST_DEFINITION.event, year: DEVFEST_DEFINITION.year, colors: [...DEVFEST_COLORS], logo: "", questions: generic(DEVFEST_DEFINITION.questions) };
}

export function emptyDraft(questions: QuizStep[], year = new Date().getFullYear()): BuilderDraft {
  return { event: "", year: String(year), colors: [...PALETTES[0].colors], logo: "", questions };
}

/** A question the business writes itself, ready to fill in. Its key is new: its answers are counted under it. */
export function ownQuestion(index: number, key = `p${Math.random().toString(36).slice(2, 8)}`): QuizStep {
  return { key, title: "", head: "", emoji: "✨", layout: OWN_LAYOUTS[index % OWN_LAYOUTS.length], choices: [{ id: "r1", label: "", word: "", line: "" }] };
}

/** The question a business's own: trimmed, a slide title from the question when it has none, the big word from the answer. */
function tidy(step: QuizStep): QuizStep {
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const title = t(step.title);
  return {
    key: t(step.key),
    title,
    head: t(step.head) || title.replace(/\s*\?\s*$/, ""),
    emoji: t(step.emoji) || "✨",
    layout: step.layout,
    ...(t(step.badge) ? { badge: t(step.badge) } : {}),
    ...(step.open ? { open: { placeholder: t(step.open.placeholder), line: t(step.open.line) } } : {}),
    choices: (Array.isArray(step.choices) ? step.choices : []).slice(0, BANK_MAX_CHOICES).map((c) => ({
      id: t(c?.id),
      label: t(c?.label),
      word: t(c?.word) || t(c?.label),
      line: t(c?.line),
      ...(t(c?.emoji) ? { emoji: t(c.emoji) } : {}),
      ...(t(c?.short) ? { short: t(c.short) } : {}),
    })),
  };
}

/** The draft as sent by the builder, checked and tidied, or what is wrong with it (in the business's words). */
export function checkDraft(value: unknown): BuilderDraft | string {
  if (!value || typeof value !== "object") return "Le Wrap n'a pas pu être lu.";
  const d = value as BuilderDraft;
  const event = typeof d.event === "string" ? d.event.trim() : "";
  if (!event) return "Indiquez le nom de votre événement.";
  if (event.length > EVENT_MAX) return `Le nom de l'événement fait ${EVENT_MAX} caractères au plus.`;
  const year = typeof d.year === "string" && /^\d{4}$/.test(d.year.trim()) ? d.year.trim() : "";
  if (!year) return "Indiquez l'année (par exemple 2026).";
  if (!Array.isArray(d.colors) || d.colors.length !== 4 || !d.colors.every(isHex)) return "Choisissez quatre couleurs.";
  if (!Array.isArray(d.questions) || d.questions.length < BUILDER_MIN) return `Ajoutez au moins ${BUILDER_MIN} questions.`;
  if (d.questions.length > BUILDER_MAX) return `${BUILDER_MAX} questions au plus : le Wrap doit rester court.`;
  const questions = d.questions.map(tidy);
  const keys = new Set<string>();
  for (const [i, q] of questions.entries()) {
    const n = `Question ${i + 1}`;
    if (!/^[a-z0-9]{1,30}$/i.test(q.key) || keys.has(q.key)) return `${n} : rechargez la page et réessayez.`;
    keys.add(q.key);
    if (!q.title) return `${n} : écrivez la question.`;
    if (q.choices.some((c) => !c.label)) return `${n} : une réponse est vide. Remplissez-la ou retirez-la.`;
    if (!q.choices.length && !q.open) return `${n} : ajoutez des réponses, ou acceptez une réponse libre.`;
    if (stepProblem(withEvent(q, event))) return `${n} : un texte est trop long (120 caractères pour la question, 90 pour une réponse).`;
  }
  return { event, year, colors: d.colors.map((c) => c.toUpperCase()) as BuilderDraft["colors"], logo: typeof d.logo === "string" ? d.logo : "", questions, ...(d.base === "devfest" ? { base: "devfest" as const } : {}) };
}

/** The quiz a link opens, made from the draft: the event's name in every text, the profile from the first "profile" question. */
export function composeDefinition(id: string, draft: BuilderDraft): QuizDefinition {
  if (draft.base === "devfest") return composeDevfest(id, draft);
  const base = draftDefinition(id, { event: draft.event, questions: [], colors: draft.colors, logoUrl: draft.logo }, Number(draft.year));
  const questions = draft.questions.map((q) => withEvent(q, draft.event));
  const profile = questions.find((q) => q.layout === "power") ?? questions[1];
  const n = questions.length;
  const rest: QuizDefinition = { ...base };
  delete rest.profile;
  return {
    ...rest,
    intro: `${n} questions, un tap chacune. Ton ${draft.event} en ${n + 2} slides, prêt à partager.`,
    questions,
    ...(profile ? { profile: { key: profile.key, label: "ton profil" } } : {}),
  };
}

/**
 * The business's « Mon DevFest »: the DevFest wrap (its roles, badge and city
 * question) with the business's questions, year and logo. In the DevFest
 * colours it keeps the DevFest look; in others, the roles take them too.
 */
function composeDevfest(id: string, draft: BuilderDraft): QuizDefinition {
  const d = DEVFEST_DEFINITION;
  const event = draft.event;
  const own = (text: string) => text.replace(/DevFest/g, event);
  const questions = draft.questions.map((q) => withEvent(q, event));
  const profile = questions.find((q) => q.key === d.profile?.key) ?? questions.find((q) => q.layout === "power") ?? questions[1];
  const devfestColors = draft.colors.every((c, i) => c.toUpperCase() === DEVFEST_COLORS[i].toUpperCase());
  const themeId = devfestColors ? d.themeId : `custom:${id}`;
  const n = questions.length;
  return {
    ...d,
    title: `Mon ${event} ${draft.year}`,
    intro: `${n} questions, un tap chacune. Ton ${event} en ${n + 2} slides, prêt à partager.`,
    cover: `Mon\n${event}`,
    year: draft.year,
    event,
    ...(d.place ? { place: { ...d.place, label: own(d.place.label) } } : {}),
    roles: devfestColors ? d.roles : { ...d.roles, options: d.roles.options.map((r, i) => ({ ...r, color: draft.colors[i % 4], ink: inkOn(draft.colors[i % 4]) })) },
    questions,
    profile: profile ? { key: profile.key, label: d.profile?.label ?? "ton profil" } : undefined,
    badge: { subtitle: `${draft.year} · accès toutes salles`, footer: own(d.badge.footer) },
    themeId,
    ...(devfestColors ? {} : { theme: quizTheme(themeId, event, draft.colors) }),
    ...(draft.logo ? { logo: draft.logo } : {}),
  };
}
