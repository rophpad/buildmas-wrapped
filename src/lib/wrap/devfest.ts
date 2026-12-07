import { DEVFEST_BLUE, DEVFEST_GREEN, DEVFEST_RED, DEVFEST_YELLOW } from "./conference";
import { emptyQuiz, generateQuizWrap, placeName, type QuizDefinition, type QuizQuestion, type QuizRole, type QuizStep, quizProfile, quizQuestions } from "./quiz";
import type { Wrap } from "./types";

/*
 * "Mon DevFest": someone's DevFest in seven slides, to share the evening after.
 * Six questions, one tap each, nothing like the form organisers send after an
 * event: what was on your badge, first time or not, your super-power of the
 * day (which is your profile), the sentence you kept saying, what you take
 * home, and the day in one emoji. A few also take the user's own words.
 *
 * The last slide is the attendee's badge, with their answers on it. The quiz
 * engine (quiz.ts) makes the slides; this is its DevFest definition.
 */

const YEAR = 2026;
export const DEVFEST_TITLE = `Mon DevFest ${YEAR}`;

/** What was on your badge: not a slide of its own, it colours the cover and the badge. */
/** `backdrop`: the theme swatch behind the badge, in another colour than the role's so the badge stands out. */
const ROLES: QuizRole[] = [
  { id: "public", label: "Participant", color: DEVFEST_BLUE, ink: "#FFFFFF", icon: "🧑‍💻", backdrop: 2 },
  { id: "speaker", label: "Speaker", color: DEVFEST_RED, ink: "#FFFFFF", icon: "🎤", backdrop: 0 },
  { id: "orga", label: "Orga", color: DEVFEST_GREEN, ink: "#FFFFFF", icon: "🛠️", backdrop: 2 },
  { id: "benevole", label: "Bénévole", color: DEVFEST_YELLOW, ink: "#1E1E1E", icon: "🙌", backdrop: 0 },
  { id: "sponsor", label: "Sponsor", color: "#1E1E1E", ink: "#FFFFFF", icon: "🏷️", backdrop: 1 },
];

const ROLE_QUESTION = { key: "role", title: "Sur ton badge, il y avait écrit…" };

const QUESTIONS: QuizStep[] = [
  {
    key: "premiere",
    title: "Première fois au DevFest ?",
    head: "Ton DevFest, c'était…",
    emoji: "🎟️",
    layout: "word",
    badge: "Statut",
    choices: [
      { id: "oui", label: "Oui, toute première fois", word: "Ta première fois", emoji: "🐣", line: "Bienvenue dans la famille. Tu ne repartiras pas indemne.", short: "1re fois" },
      { id: "habitue", label: "Non, je suis un habitué", word: "Comme d'hab'", emoji: "🔁", line: "Tu connais le chemin, les meilleures places et l'heure exacte du café.", short: "habitué" },
      { id: "og", label: "J'étais là à la toute première", word: "Depuis le début", emoji: "🦖", line: "Tu as connu le DevFest quand il tenait dans une seule salle. Respect, l'ancien.", short: "depuis le début" },
    ],
  },
  {
    key: "pouvoir",
    title: "Ton super-pouvoir du jour ?",
    head: "Ton super-pouvoir du jour",
    emoji: "⚡",
    layout: "power",
    badge: "Super-pouvoir",
    choices: [
      { id: "notes", label: "Prendre des notes plus vite que le speaker", word: "Le scribe", emoji: "✍️", line: "Tes notes sont meilleures que les slides. Le speaker te les a demandées.", short: "les notes" },
      { id: "prises", label: "Trouver toutes les prises électriques", word: "Le chasseur de prises", emoji: "🔌", line: "Batterie à 100 % toute la journée. Les autres te regardaient avec envie.", short: "les prises" },
      { id: "goodies", label: "Repartir avec tous les goodies", word: "Le collectionneur", emoji: "🎁", line: "Trois t-shirts, douze stickers, une gourde. Ton sac a fait plus de stands que toi.", short: "les goodies" },
      { id: "parler", label: "Parler à absolument tout le monde", word: "Le networker", emoji: "🤝", line: "Arrivé seul, reparti avec quarante contacts et un nouveau groupe WhatsApp.", short: "parler à tous" },
      { id: "buffet", label: "Être premier au buffet", word: "Le sprinter du buffet", emoji: "🥐", line: "Personne n'a jamais atteint les croissants aussi vite. Personne.", short: "le buffet" },
      { id: "scene", label: "Tenir la scène", word: "La star de la scène", emoji: "🎤", line: "Micro en main, slides prêtes, démo qui marche (presque). Respect.", short: "la scène" },
    ],
  },
  {
    key: "phrase",
    title: "Ta phrase de la journée ?",
    head: "Ta phrase de la journée",
    emoji: "💬",
    layout: "quote",
    open: { placeholder: "On fait une photo ?", line: "Tu l'as répétée toute la journée. Elle est à toi maintenant." },
    choices: [
      { id: "slides", label: "« Tu partages tes slides ? »", word: "Tu partages tes slides ?", line: "Tu les demanderas, tu les recevras, tu ne les ouvriras jamais." },
      { id: "wifi", label: "« C'est quoi le mot de passe du wifi ? »", word: "C'est quoi le mot de passe du wifi ?", line: "Tu l'as demandé à six personnes. Il était écrit juste derrière toi." },
      { id: "linkedin", label: "« On se connecte sur LinkedIn ? »", word: "On se connecte sur LinkedIn ?", line: "Ton réseau a pris 30 % en une journée. Ton profil n'était même pas à jour." },
      { id: "tshirt", label: "« Il reste des t-shirts en M ? »", word: "Il reste des t-shirts en M ?", line: "Non. Il reste du XXL. Il reste toujours du XXL." },
      { id: "ia", label: "« Mais du coup, l'IA va nous remplacer ? »", word: "Mais du coup, l'IA va nous remplacer ?", line: "Personne n'a su répondre. Le débat a duré jusqu'au déjeuner." },
    ],
  },
  {
    key: "ramene",
    title: "Une chose que tu ramènes à la maison ?",
    head: "Ce que tu ramènes à la maison",
    emoji: "🛍️",
    layout: "takeaway",
    badge: "Je ramène",
    open: { placeholder: "Une idée de projet pour lundi", line: "Noté. Tu vas la ressortir en réunion dès lundi." },
    choices: [
      { id: "idee", label: "Une idée de projet", word: "Une idée de projet", line: "Elle est géniale. Tu commences ce week-end. Ou le suivant.", short: "une idée" },
      { id: "contacts", label: "Plein de nouveaux contacts", word: "Plein de nouveaux contacts", line: "Des inconnus le matin, des amis le soir.", short: "des contacts" },
      { id: "motivation", label: "Une motivation à bloc", word: "Une motivation à bloc", line: "Tu rentres, tu ouvres ton éditeur, tu codes jusqu'à 2 h. Au moins ce soir.", short: "la motivation" },
      { id: "tshirt", label: "Un t-shirt trop grand", word: "Un t-shirt XXL", line: "Il te servira de pyjama jusqu'au prochain DevFest.", short: "un t-shirt XXL" },
      { id: "syndrome", label: "La certitude que je ne sais rien", word: "La certitude que je ne sais rien", line: "Le syndrome de l'imposteur est venu aussi. Il est reparti plus léger.", short: "de l'humilité" },
    ],
  },
  {
    key: "emoji",
    title: "Ton DevFest en un emoji ?",
    head: "Ton DevFest en un emoji",
    emoji: "✨",
    layout: "mood",
    badge: "Humeur",
    choices: [
      { id: "cerveau", label: "🤯 Cerveau en surchauffe", word: "Cerveau en surchauffe", emoji: "🤯", line: "Trop d'infos, pas assez de place. Une semaine pour tout digérer.", short: "en surchauffe" },
      { id: "feu", label: "🔥 En feu", word: "En feu", emoji: "🔥", line: "Une journée en feu, du premier talk au dernier selfie.", short: "en feu" },
      { id: "mains", label: "🤝 Que des rencontres", word: "Que des rencontres", emoji: "🤝", line: "Plus de mains serrées en un jour qu'en un an.", short: "sociable" },
      { id: "pizza", label: "🍕 Bien mangé", word: "Bien mangé", emoji: "🍕", line: "Les talks étaient bons. Le déjeuner, encore meilleur.", short: "rassasié" },
      { id: "fusee", label: "🚀 Prêt à décoller", word: "Prêt à décoller", emoji: "🚀", line: "De quoi lancer trois projets. Attache ta ceinture.", short: "au décollage" },
      { id: "dodo", label: "😴 Épuisé mais heureux", word: "Épuisé mais heureux", emoji: "😴", line: "Tu dors dans le bus du retour. Ça valait le coup.", short: "épuisé, heureux" },
    ],
  },
];

export const DEVFEST_DEFINITION: QuizDefinition = {
  id: "devfest",
  type: "devfest",
  title: DEVFEST_TITLE,
  intro: "Six questions, un tap chacune. Ton DevFest en 7 slides, prêt à partager.",
  cover: "Mon\nDevFest",
  year: String(YEAR),
  event: "DevFest",
  place: { label: "La ville de ton DevFest", placeholder: "Lomé" },
  coverLine: "Ma journée au {event}. Sans démo live, promis.",
  roles: { title: ROLE_QUESTION.title, options: ROLES },
  questions: QUESTIONS,
  profile: { key: "pouvoir", label: "ton super-pouvoir" },
  // With no super-power picked.
  fallback: { emoji: "🧭", title: "Le curieux", line: "Un talk, un stand, un café, un selfie : tu as goûté à tout." },
  badge: { subtitle: `${YEAR} · accès toutes salles`, footer: "Valable jusqu'au prochain DevFest. Café illimité." },
  themeId: "devfest",
};

/* ------------------------------------------------------------------ */
/* The quiz, as the create screen shows it                              */
/* ------------------------------------------------------------------ */

export type { QuizQuestion };
export { OPEN_MAX } from "./quiz";

export type DevfestValues = {
  name: string;
  photo: string;
  /** The city of the DevFest ("Lomé"), or its whole name. */
  city: string;
  /** Question key → chosen option id, or on an open question the user's own words. */
  answers: Record<string, string>;
};

export const DEVFEST_QUIZ: QuizQuestion[] = quizQuestions(DEVFEST_DEFINITION);

export const emptyDevfest = (): DevfestValues => ({ name: "", photo: "", city: "", answers: {} });

/** A filled example, shown on the home page. */
export const DEVFEST_SAMPLE: DevfestValues = {
  name: "Kossi",
  photo: "",
  city: "Lomé",
  answers: { role: "public", premiere: "oui", pouvoir: "prises", phrase: "wifi", ramene: "Faire tourner un modèle d'IA sur mon téléphone", emoji: "feu" },
};

/** The attendee's profile: their super-power of the day. */
export function devfestProfile(answers: Record<string, string>) {
  return quizProfile(DEVFEST_DEFINITION, answers);
}

/** "Lomé", "DevFest Lomé" or "devfest lomé 2026" → "DevFest Lomé". */
export function eventName(city: string) {
  return placeName("DevFest", city);
}

export function generateDevfestWrap(input: { id: string; values: DevfestValues; themeId?: string }): Wrap {
  const { city, ...rest } = input.values;
  return generateQuizWrap({ id: input.id, values: { ...emptyQuiz(), ...rest, place: city }, definition: DEVFEST_DEFINITION, themeId: input.themeId });
}
