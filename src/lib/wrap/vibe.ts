import { formatNumber } from "@/lib/format";
import { alert, answer, figure, graveyard, type Menu, meters, opening, profile as profileSlide, project, receipt } from "./bureau";
import { Deck } from "./manual";
import { THEME_FOR_TYPE } from "./themes";
import type { Wrap } from "./types";

/*
 * "Mon année de vibe coding": the year of someone who builds apps with AI. Made
 * from a quiz, like the basketball wrap: the projects of the year (what each
 * is for, how it is doing and why, picked from suggestions), then ten
 * questions answered with one tap ("Combien de clés API as-tu leakées ?").
 *
 * Every answer gives a slide its words, adds points to a profile ("Le serial-
 * lanceur", "Le pyromane"…) and moves four gauges out of 100. Nothing is
 * measured: the wrap is meant to be laughed at, then shared. Its last slide is
 * a till receipt of the year.
 */

const YEAR = 2026;
export const VIBE_TITLE = "Mon année de vibe coding";

type ProfileId = "serial" | "pyromane" | "chuchoteur" | "collectionneur" | "rentable" | "artisan" | "localhost" | "pyjama";
type GaugeId = "ship" | "securite" | "business" | "lucidite";

type Choice = {
  id: string;
  /** The answer, as offered in the quiz. */
  label: string;
  /** What the slide shows in big letters. */
  word: string;
  /** A button under the word: the slide is then laid out like a figure. */
  unit?: string;
  line: string;
  /** Its line on the receipt, when the question has one. */
  short?: string;
  profiles?: Partial<Record<ProfileId, number>>;
  gauges?: Partial<Record<GaugeId, number>>;
};

type Question = {
  key: string;
  /** The question, as asked in the quiz. */
  title: string;
  /** Menu bar and headline of its slide. */
  kick: string;
  head: string;
  /** The window's name on the slide. */
  file: string;
  emoji: string;
  /** Drawn as a warning box with these two buttons instead of a plain window. */
  alert?: [string, string];
  /** Its line on the receipt. */
  receipt?: string;
  choices: Choice[];
};

const QUESTIONS: Question[] = [
  {
    key: "projets",
    title: "Combien de projets as-tu commencés cette année ?",
    kick: "Projets",
    head: "Projets commencés",
    file: "~/projets",
    emoji: "📁",
    receipt: "Projets commencés",
    choices: [
      { id: "un", label: "Un seul, et je vais le finir", word: "1", unit: "un seul projet", line: "Un seul projet, mené jusqu'au bout. Tu es une légende. Ou un menteur.", short: "1", profiles: { artisan: 3 }, gauges: { ship: -4, lucidite: 10 } },
      { id: "quelques", label: "Entre 2 et 5", word: "2 à 5", unit: "projets", line: "Assez pour avoir un préféré. Pas assez pour avoir honte.", short: "2 à 5", gauges: { ship: 6 } },
      { id: "dizaine", label: "Une dizaine", word: "~10", unit: "projets", line: "Dix idées géniales. Dix dossiers « final-v2 ». Dix.", short: "~10", profiles: { serial: 3 }, gauges: { ship: 10 } },
      { id: "weekend", label: "Un par week-end", word: "52", unit: "un par week-end", line: "Le samedi tu lances, le dimanche tu abandonnes, le lundi tu recommences.", short: "52", profiles: { serial: 6 }, gauges: { ship: 18, lucidite: -8 } },
      { id: "trop", label: "J'ai arrêté de compter", word: "Trop", unit: "j'ai arrêté de compter", line: "Ton dossier Projets a besoin de son propre dossier Projets.", short: "trop", profiles: { serial: 5, collectionneur: 1 }, gauges: { ship: 14, lucidite: -12 } },
    ],
  },
  {
    key: "utilisateurs",
    title: "Combien d'utilisateurs, en tout ?",
    kick: "Utilisateurs",
    head: "Tes utilisateurs",
    file: "analytics.exe",
    emoji: "👥",
    receipt: "Utilisateurs",
    choices: [
      { id: "moi", label: "C'est moi", word: "C'est moi", line: "Utilisateur n°1 et premier fan. Tu t'es même laissé un avis cinq étoiles.", short: "moi", profiles: { localhost: 3 }, gauges: { business: -12 } },
      { id: "maman", label: "Au moins un : ma mère", word: "Ma mère", line: "Elle ne sait pas à quoi ça sert, mais elle l'ouvre tous les jours. Pour toi.", short: "1 (ma mère)", gauges: { business: -6 } },
      { id: "potes", label: "Mes potes, par pitié", word: "Tes potes", line: "Ils se sont inscrits pour te faire plaisir. Aucun ne s'est reconnecté.", short: "3 potes", gauges: { business: -2 } },
      { id: "centaine", label: "Une centaine, je crois", word: "~100", unit: "utilisateurs, je crois", line: "Une centaine de vrais humains. Enfin, tu crois : tu n'as pas mis d'analytics.", short: "~100", profiles: { rentable: 2 }, gauges: { business: 10 } },
      { id: "bots", label: "Des milliers (de bots)", word: "10 000", unit: "dont 9 990 bots", line: "Ta courbe d'inscriptions est magnifique. Tes utilisateurs s'appellent tous « asdf ».", short: "10 000 (bots)", profiles: { pyromane: 1 }, gauges: { business: 4, securite: -6 } },
      { id: "clients", label: "Des vrais clients qui paient", word: "Des clients", line: "Des gens paient pour ton truc. Avec de l'argent. Du vrai.", short: "des vrais", profiles: { rentable: 5 }, gauges: { business: 20 } },
    ],
  },
  {
    key: "cles",
    title: "Combien de clés API as-tu leakées ?",
    kick: "Sécurité",
    head: "Clés API leakées",
    file: "Avertissement",
    emoji: "🔑",
    alert: ["Ignorer", "Ignorer quand même"],
    receipt: "Clés API leakées",
    choices: [
      { id: "saispas", label: "Je ne sais même pas", word: "Aucune idée", line: "Tu ne sais pas combien. C'est déjà une réponse.", short: "aucune idée", profiles: { pyromane: 3 }, gauges: { securite: -14 } },
      { id: "possible", label: "Attends, on peut leak des clés ?", word: "On peut ?", line: "Tu viens d'apprendre que c'était possible. Va vérifier ton GitHub. Maintenant.", short: "« on peut ? »", profiles: { pyromane: 4 }, gauges: { securite: -20, lucidite: -6 } },
      { id: "front", label: "Elles sont dans le front, c'est grave ?", word: "Dans le front", line: "Ta clé est en clair dans le navigateur, pour tout le monde. Quelle générosité.", short: "toutes (front)", profiles: { pyromane: 5 }, gauges: { securite: -24 } },
      { id: "une", label: "Une seule, sur GitHub, en public", word: "Une seule", line: "Un commit, quarante secondes, une facture surprise. Un classique.", short: "1 (publique)", profiles: { pyromane: 2 }, gauges: { securite: -10, lucidite: 4 } },
      { id: "zero", label: "Zéro, je suis un pro", word: "Zéro", line: "Aucune clé dans le code. Tes variables d'environnement sont rangées comme une cuisine de chef.", short: "0", profiles: { artisan: 4 }, gauges: { securite: 20 } },
    ],
  },
  {
    key: "prompt",
    title: "Ton prompt le plus utilisé ?",
    kick: "Prompts",
    head: "Ton prompt préféré",
    file: "historique.txt",
    emoji: "💬",
    receipt: "Prompt préféré",
    choices: [
      { id: "fix", label: "« Fix it »", word: "Fix it", line: "Deux mots, aucun contexte, une confiance totale.", short: "« fix it »", profiles: { chuchoteur: 3 }, gauges: { lucidite: -4 } },
      { id: "marche", label: "« Ça marche pas »", word: "Ça marche pas", line: "Tu l'as écrit 1 400 fois. L'IA aussi commence à en avoir marre.", short: "« ça marche pas »", profiles: { chuchoteur: 2, pyromane: 1 } },
      { id: "joli", label: "« Rends-le plus joli »", word: "Plus joli", line: "Plus joli, plus moderne, plus « premium ». L'IA a mis des dégradés partout.", short: "« plus joli »", profiles: { chuchoteur: 2 } },
      { id: "refais", label: "« Refais tout, en mieux »", word: "Refais tout", line: "Tu ne corriges pas un bug : tu recommences le projet. Encore.", short: "« refais tout »", profiles: { serial: 2, chuchoteur: 1 }, gauges: { ship: 4, lucidite: -4 } },
      { id: "stp", label: "« S'il te plaît… »", word: "Stp", line: "Tu dis merci et s'il te plaît à l'IA. Le jour où elle prendra le pouvoir, tu seras épargné.", short: "« stp »", profiles: { chuchoteur: 4 }, gauges: { lucidite: 6 } },
    ],
  },
  {
    key: "code",
    title: "Tu lis le code que l'IA écrit ?",
    kick: "Le code",
    head: "Tu lis le code ?",
    file: "app.tsx",
    emoji: "👀",
    choices: [
      { id: "jamais", label: "Jamais", word: "Jamais", line: "Tu acceptes tout, les yeux fermés. Ton projet est une boîte noire, et tu en es fier.", profiles: { chuchoteur: 3, pyromane: 1 }, gauges: { securite: -8, lucidite: -6 } },
      { id: "casse", label: "Quand ça casse", word: "Quand ça casse", line: "Le code, tu le découvres à 3 h du matin, le jour où tout tombe.", profiles: { pyromane: 1 }, gauges: { lucidite: 2 } },
      { id: "ligne", label: "Ligne par ligne", word: "Ligne par ligne", line: "Tu relis tout. L'IA écrit, toi tu corriges ses fautes. Respect.", profiles: { artisan: 5 }, gauges: { securite: 12, ship: -8, lucidite: 10 } },
      { id: "quel", label: "Quel code ?", word: "Quel code ?", line: "Pour toi, le code, c'est ce qui se passe derrière le bouton « Accepter ».", profiles: { chuchoteur: 4 }, gauges: { securite: -10, lucidite: -10 } },
    ],
  },
  {
    key: "prod",
    title: "Le jour où la prod est tombée ?",
    kick: "Incident",
    head: "La prod est tombée",
    file: "Erreur 500",
    emoji: "🔥",
    alert: ["Réessayer", "Pleurer"],
    choices: [
      { id: "ia", label: "J'ai demandé à l'IA de réparer", word: "« Répare »", line: "Elle a réparé. Et cassé deux autres trucs. Mais elle a réparé.", profiles: { chuchoteur: 2 } },
      { id: "rollback", label: "J'ai rollback en pleurant", word: "Rollback", line: "Retour à la version d'hier, une larme sur la joue. Personne n'a rien vu.", profiles: { artisan: 1 }, gauges: { lucidite: 6 } },
      { id: "personne", label: "Personne n'a remarqué", word: "Personne", line: "La prod est restée par terre trois jours. Aucun utilisateur ne s'est plaint. Et pour cause.", profiles: { localhost: 2 }, gauges: { business: -6 } },
      { id: "pasdeprod", label: "Je n'ai pas de prod", word: "Pas de prod", line: "Pas de prod, pas de panne. Tout tourne sur localhost:3000, et c'est très bien comme ça.", profiles: { localhost: 5 }, gauges: { ship: -10 } },
      { id: "vendredi", label: "Je déploie le vendredi soir", word: "Vendredi 23 h", line: "Tu déploies le vendredi soir. Tu vis dangereusement, et ton week-end aussi.", profiles: { pyromane: 4 }, gauges: { securite: -6, ship: 8 } },
    ],
  },
  {
    key: "domaines",
    title: "Combien de noms de domaine achetés pour rien ?",
    kick: "Domaines",
    head: "Domaines achetés",
    file: "registrar.com",
    emoji: "🌐",
    receipt: "Noms de domaine",
    choices: [
      { id: "zero", label: "Zéro, je suis raisonnable", word: "0", unit: "domaine pour rien", line: "Tu attends d'avoir un projet pour acheter le domaine. Une logique implacable.", short: "0", profiles: { artisan: 2 }, gauges: { lucidite: 8 } },
      { id: "quelques", label: "2 ou 3", word: "3", unit: "domaines", line: "Trois domaines, un seul site. Les deux autres attendent leur heure.", short: "3" },
      { id: "dizaine", label: "Une dizaine, ils expirent bientôt", word: "~10", unit: "domaines", line: "Le registrar te connaît par ton prénom. Les rappels de renouvellement arrivent.", short: "~10", profiles: { collectionneur: 5 }, gauges: { business: -6 } },
      { id: "avant", label: "J'achète le .com avant d'avoir l'idée", word: ".com", unit: "d'abord, l'idée après", line: "Le nom est parfait, le logo est prêt. Il ne manque que le produit.", short: "trop", profiles: { collectionneur: 6, serial: 1 }, gauges: { lucidite: -8 } },
    ],
  },
  {
    key: "revenus",
    title: "Combien ça t'a rapporté ?",
    kick: "Revenus",
    head: "Ce que ça rapporte",
    file: "stripe.exe",
    emoji: "💸",
    receipt: "Revenus",
    choices: [
      { id: "zero", label: "0 €", word: "0 €", line: "Zéro euro. Mais une expérience inestimable, comme on dit sur LinkedIn.", short: "0 €", gauges: { business: -10 } },
      { id: "cafe", label: "De quoi payer un café", word: "1 café", line: "Un client, un café. Tu l'as bu en regardant ton tableau de bord.", short: "1 café", gauges: { business: -2 } },
      { id: "abo", label: "Ça rembourse mon abonnement à l'IA", word: "L'abo IA", line: "L'IA se paie elle-même. Toi, pas encore.", short: "l'abo IA", profiles: { rentable: 2 }, gauges: { business: 6 } },
      { id: "negatif", label: "Moins que mes factures", word: "Négatif", line: "Plus tu as d'utilisateurs, plus tu perds d'argent. Tu as inventé le business model à l'envers.", short: "négatif", gauges: { business: -14 } },
      { id: "mrr", label: "Un vrai revenu chaque mois", word: "Un vrai MRR", line: "De l'argent tous les mois. Tu dis « MRR » en soirée, et pour une fois c'est vrai.", short: "un vrai MRR", profiles: { rentable: 6 }, gauges: { business: 22 } },
    ],
  },
  {
    key: "facture",
    title: "Ta facture d'IA ?",
    kick: "Factures",
    head: "Ta facture d'IA",
    file: "facture.pdf",
    emoji: "🧾",
    receipt: "Facture d'IA",
    choices: [
      { id: "gratuit", label: "Je jongle entre les plans gratuits", word: "0 €", unit: "et douze comptes", line: "Un compte gratuit, puis un autre, puis un autre. C'est un métier.", short: "0 € (12 comptes)", gauges: { business: 4 } },
      { id: "loyer", label: "Plus que mon loyer", word: "> loyer", line: "Ton IA coûte plus cher que ton appartement. Elle mériterait d'y habiter.", short: "> ton loyer", profiles: { chuchoteur: 2 }, gauges: { business: -8 } },
      { id: "regarde", label: "Je préfère ne pas regarder", word: "???", unit: "on ne regarde pas", line: "Toi, tu ne regardes pas. Ta banque, si.", short: "on ne regarde pas", profiles: { pyromane: 1 }, gauges: { lucidite: -6 } },
      { id: "boite", label: "C'est ma boîte qui paie", word: "Ta boîte", line: "Ton entreprise paie. Elle croit que tu travailles sur le projet du client.", short: "ta boîte", gauges: { business: 6 } },
    ],
  },
  {
    key: "soiree",
    title: "En soirée, tu dis que tu fais quoi ?",
    kick: "En soirée",
    head: "En soirée, tu dis",
    file: "bio.txt",
    emoji: "🥂",
    choices: [
      { id: "fondateur", label: "« Je suis fondateur »", word: "Fondateur", line: "Fondateur, CEO, CTO et seul salarié. Tu as même un logo.", profiles: { serial: 2 } },
      { id: "secret", label: "« Je bosse sur un truc, je ne peux pas en parler »", word: "Top secret", line: "Tu ne peux pas en parler. Surtout parce que tu ne sais pas encore ce que c'est.", profiles: { localhost: 2 } },
      { id: "public", label: "« Je build in public »", word: "Build in public", line: "Tu publies tout. Tes abonnés connaissent ton chiffre d'affaires mieux que toi.", profiles: { rentable: 1, serial: 1 } },
      { id: "pause", label: "« Je fais une pause dans la tech »", word: "Une pause", line: "Une pause de trois jours. Puis une nouvelle idée, à 2 h du matin.", gauges: { lucidite: 6 } },
      { id: "ia", label: "« Je fais de l'IA »", word: "De l'IA", line: "Tu fais de l'IA. Comprendre : tu parles à une IA, toute la journée.", profiles: { chuchoteur: 2 } },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Projects                                                             */
/* ------------------------------------------------------------------ */

type Status = { id: string; label: string; stamp: string; emoji: string; alive: boolean; profiles: Partial<Record<ProfileId, number>> };

const STATUSES: Status[] = [
  { id: "vivant", label: "En ligne, des gens l'utilisent", stamp: "En vie", emoji: "🟢", alive: true, profiles: { rentable: 2 } },
  { id: "zombie", label: "En ligne, mais personne ne vient", stamp: "Zombie", emoji: "🧟", alive: true, profiles: { localhost: 1 } },
  { id: "pivot", label: "Il a pivoté (quatre fois)", stamp: "Pivot", emoji: "🔄", alive: true, profiles: { serial: 1 } },
  { id: "vendu", label: "Vendu ! Si, si.", stamp: "Vendu", emoji: "💰", alive: true, profiles: { rentable: 4 } },
  { id: "localhost", label: "Jamais sorti de localhost", stamp: "Localhost", emoji: "🏠", alive: false, profiles: { localhost: 3 } },
  { id: "mort", label: "Mort et enterré", stamp: "R.I.P.", emoji: "🪦", alive: false, profiles: { serial: 2 } },
];

const STAMP_ALIVE = "#1E9E57";
const STAMP_DEAD = "#E5372B";

/** Suggested reasons, as offered under a project; each reads as a sentence on its slide. */
const REASONS: { label: string; line: string; alive: boolean }[] = [
  { label: "Les gens l'adorent", line: "Les gens l'adorent. Si, si, des vrais gens.", alive: true },
  { label: "Ça marche, je n'y touche plus", line: "Ça marche. Personne n'y touche. Surtout pas toi.", alive: true },
  { label: "Ma mère l'utilise tous les jours", line: "Ta mère l'utilise tous les jours. Elle compte pour mille.", alive: true },
  { label: "Il paie mes factures", line: "Il paie tes factures. Respect.", alive: true },
  { label: "J'ai oublié de l'éteindre", line: "Tu as oublié de l'éteindre. Il tourne tout seul, comme un grand.", alive: true },
  { label: "J'ai eu une meilleure idée", line: "Une meilleure idée est arrivée. Comme chaque semaine.", alive: false },
  { label: "La facture d'hébergement", line: "La facture d'hébergement a gagné.", alive: false },
  { label: "L'IA a tout cassé", line: "L'IA a tout cassé, et personne ne sait réparer.", alive: false },
  { label: "Plus de crédits d'IA", line: "Plus de crédits, plus de projet. Paix à son code.", alive: false },
  { label: "Ça existait déjà (en mieux)", line: "Quelqu'un l'avait déjà fait. En mieux. Et gratuit.", alive: false },
  { label: "La flemme", line: "La flemme. Simple, honnête.", alive: false },
];

export type VibeProject = {
  name: string;
  /** What it is for, in a few words. */
  pitch: string;
  /** A status id. */
  status: string;
  /** A suggested reason's label, or the user's own words. */
  reason: string;
  link: string;
};

export const VIBE_STATUSES = STATUSES.map(({ id, label, emoji, alive }) => ({ id, label, emoji, alive }));

/** The reasons to offer for a project, after its status: what fits a living project, or a dead one. */
export function reasonsFor(status: string) {
  const alive = STATUSES.find((s) => s.id === status)?.alive;
  return REASONS.filter((r) => alive === undefined || r.alive === alive).map((r) => r.label);
}

export const MAX_PROJECTS = 6;

/* ------------------------------------------------------------------ */
/* Profiles and gauges                                                  */
/* ------------------------------------------------------------------ */

/** In this order when two profiles tie. */
const PROFILES: { id: ProfileId; emoji: string; title: string; line: string }[] = [
  { id: "serial", emoji: "🚀", title: "Le serial-lanceur", line: "Une idée le lundi, un nom de domaine le mardi, un nouveau projet le mercredi." },
  { id: "pyromane", emoji: "🔥", title: "Le pyromane", line: "Clés leakées, prod en feu, et toi au milieu, calme. Trop calme." },
  { id: "chuchoteur", emoji: "🪄", title: "Le chuchoteur d'IA", line: "Tu ne codes pas, tu négocies. Et l'IA finit toujours par céder." },
  { id: "collectionneur", emoji: "🌐", title: "Le collectionneur de domaines", line: "Des noms parfaits pour des projets qui n'existent pas encore." },
  { id: "rentable", emoji: "💸", title: "L'indie hacker rentable", line: "Des vrais clients, des vrais euros. Les autres te détestent un peu." },
  { id: "artisan", emoji: "🧐", title: "L'artisan", line: "Tu relis tout, tu testes tout. L'IA a un peu peur de toi." },
  { id: "localhost", emoji: "🏠", title: "Le roi du localhost", line: "Tes projets sont magnifiques. Sur ton ordinateur." },
  { id: "pyjama", emoji: "🛌", title: "Le fondateur en pyjama", line: "Un peu de tout, beaucoup d'ambition, et le pyjama comme tenue de travail." },
];

/** Below this, no profile stands out. */
const PROFILE_MIN = 6;

const GAUGES: { id: GaugeId; label: string }[] = [
  { id: "ship", label: "Vitesse de ship" },
  { id: "securite", label: "Sécurité" },
  { id: "business", label: "Business" },
  { id: "lucidite", label: "Lucidité" },
];
const GAUGE_BASE = 50;
const GAUGE_MIN = 3;
const GAUGE_MAX = 99;

/* ------------------------------------------------------------------ */
/* The quiz, as the create screen shows it                              */
/* ------------------------------------------------------------------ */

export type QuizQuestion = { key: string; title: string; options: { id: string; label: string }[] };

export type VibeValues = {
  name: string;
  photo: string;
  projects: VibeProject[];
  /** Question key → chosen option id. */
  answers: Record<string, string>;
  /** Optional real figures, for those who know them. */
  started: string;
  domains: string;
};

export const VIBE_QUIZ: QuizQuestion[] = QUESTIONS.map((q) => ({ key: q.key, title: q.title, options: q.choices.map((c) => ({ id: c.id, label: c.label })) }));

export const emptyProject = (): VibeProject => ({ name: "", pitch: "", status: "", reason: "", link: "" });

export const emptyVibe = (): VibeValues => ({ name: "", photo: "", projects: [emptyProject()], answers: {}, started: "", domains: "" });

/** A filled example, shown on the home page. */
export const VIBE_SAMPLE: VibeValues = {
  name: "Kossi",
  photo: "",
  projects: [
    { name: "FacturePro", pitch: "Des factures en un clic pour les freelances", status: "vivant", reason: "Il paie mes factures", link: "facturepro.app" },
    { name: "TontineBot", pitch: "Gérer la tontine du quartier sur WhatsApp", status: "zombie", reason: "Ma mère l'utilise tous les jours", link: "" },
    { name: "Uber pour chèvres", pitch: "Livrer des chèvres pour la Tabaski", status: "mort", reason: "La facture d'hébergement", link: "" },
    { name: "CryptoMaman", pitch: "Expliquer le bitcoin à ma mère", status: "localhost", reason: "J'ai eu une meilleure idée", link: "" },
    { name: "Todo n°14", pitch: "Une liste de tâches (encore)", status: "mort", reason: "Ça existait déjà (en mieux)", link: "" },
  ],
  answers: { projets: "dizaine", utilisateurs: "maman", cles: "possible", prompt: "marche", code: "quel", prod: "vendredi", domaines: "avant", revenus: "abo", facture: "loyer", soiree: "fondateur" },
  started: "",
  domains: "",
};

/* ------------------------------------------------------------------ */
/* From answers to a profile and gauges                                 */
/* ------------------------------------------------------------------ */

function chosen(answers: Record<string, string>) {
  return QUESTIONS.flatMap((question) => {
    const choice = question.choices.find((c) => c.id === answers[question.key]);
    return choice ? [{ question, choice }] : [];
  });
}

function wholeNumber(raw: string) {
  const n = Number(raw.replace(/[^\d]/g, ""));
  return raw.trim() && Number.isFinite(n) && n >= 0 ? n : null;
}

const named = (projects: VibeProject[]) => projects.filter((p) => p.name.trim());
const statusOf = (project: VibeProject) => STATUSES.find((s) => s.id === project.status);

export type VibeResult = {
  profile: { id: ProfileId; emoji: string; title: string; line: string };
  gauges: { id: GaugeId; label: string; value: number }[];
};

export function vibeResult(values: Pick<VibeValues, "answers" | "projects">): VibeResult {
  const picks = chosen(values.answers).map((pick) => pick.choice);
  const statuses = named(values.projects).flatMap((p) => statusOf(p) ?? []);
  const points = (id: ProfileId) => picks.reduce((n, c) => n + (c.profiles?.[id] ?? 0), 0) + statuses.reduce((n, s) => n + (s.profiles[id] ?? 0), 0);
  const best = PROFILES.reduce((top, p) => (points(p.id) > points(top.id) ? p : top), PROFILES[0]);
  const profile = points(best.id) >= PROFILE_MIN ? best : PROFILES.find((p) => p.id === "pyjama")!;
  const gauges = GAUGES.map((gauge) => {
    const raw = GAUGE_BASE + picks.reduce((n, c) => n + (c.gauges?.[gauge.id] ?? 0), 0);
    return { ...gauge, value: Math.max(GAUGE_MIN, Math.min(GAUGE_MAX, raw)) };
  });
  return { profile, gauges };
}

/* ------------------------------------------------------------------ */
/* The slides                                                           */
/* ------------------------------------------------------------------ */

/** "https://www.facturepro.app/x" → "facturepro.app/x". */
function bareLink(raw: string) {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "")
    .slice(0, 40);
}

const slug = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24) || "projet";

const plural = (count: number, one: string, many: string) => (count > 1 ? many : one);

export function generateVibeWrap(input: { id: string; values: VibeValues; themeId?: string }): Wrap {
  const v = input.values;
  const name = v.name.trim() || "Vibe coder";
  const projects = named(v.projects).slice(0, MAX_PROJECTS);
  const picks = chosen(v.answers);
  const pick = (key: string) => picks.find((p) => p.question.key === key);
  const result = vibeResult(v);
  const deck = new Deck();
  const bar = (left: string): Menu => ({ left, right: String(YEAR) });

  const started = wholeNumber(v.started);
  const domains = wholeNumber(v.domains);

  /** A quiz answer's slide; a real figure, when given, takes the place of the answer's word. */
  const quizSlide = (key: string, real?: { value: number; one: string; many: string } | null) => {
    const p = pick(key);
    if (!p) return;
    const { question, choice } = p;
    const menu = bar(question.kick);
    if (real) {
      deck.add(`vibe/${key}`, figure(menu, question.head, question.file, formatNumber(real.value), plural(real.value, real.one, real.many), choice.line));
    } else if (question.alert) {
      deck.add(`vibe/${key}`, alert(menu, question.head, question.file, choice.word, question.emoji, question.alert, choice.line));
    } else if (choice.unit) {
      deck.add(`vibe/${key}`, figure(menu, question.head, question.file, choice.word, choice.unit, choice.line));
    } else {
      deck.add(`vibe/${key}`, answer(menu, question.head, question.file, choice.word, question.emoji, choice.line));
    }
  };

  // The first three slides are the free ones: the cover, then the two answers people laugh at first.
  deck.add("vibe/cover", opening(bar("Fichier  Édition  Vibe"), VIBE_TITLE, name, v.photo, `Ton année ${YEAR} à coder avec l'IA. Compilée sans un seul test.`));
  quizSlide("projets", started !== null ? { value: started, one: "projet commencé", many: "projets commencés" } : null);
  quizSlide("utilisateurs");

  projects.forEach((p, i) => {
    const status = statusOf(p);
    const reason = p.reason.trim();
    const line = REASONS.find((r) => r.label === reason)?.line ?? (reason ? `Pourquoi ? ${reason}` : "");
    const link = bareLink(p.link);
    deck.add(
      "vibe/project",
      project(
        bar(`Projet ${i + 1} sur ${projects.length}`),
        p.name.trim(),
        link || `~/projets/${slug(p.name)}`,
        p.pitch.trim(),
        status ? { word: status.stamp, icon: status.emoji, color: status.alive ? STAMP_ALIVE : STAMP_DEAD } : { word: "En cours", icon: "🚧", color: STAMP_ALIVE },
        link,
        line,
      ),
    );
  });

  const dead = projects.filter((p) => statusOf(p)?.alive === false);
  const alive = projects.filter((p) => statusOf(p)?.alive);
  // Kept with the wrap's data (1 = still alive): what a credit is tied to includes the projects, not only the answers.
  if (projects.length) deck.data.projects = projects.map((p) => ({ label: p.name.trim(), value: statusOf(p)?.alive ? 1 : 0 }));
  deck.data.coder = [{ label: name, value: 1 }];
  if (dead.length) {
    deck.add(
      "vibe/graveyard",
      graveyard(
        bar("Corbeille"),
        "Le cimetière",
        dead.map((p) => p.name.trim()),
        dead.length > 1 ? `${dead.length} projets nous ont quittés cette année. Paix à leur code.` : "Un projet nous a quittés cette année. Paix à son code.",
      ),
    );
  }

  for (const key of ["cles", "prompt", "code", "prod"]) quizSlide(key);
  quizSlide("domaines", domains !== null ? { value: domains, one: "domaine acheté", many: "domaines achetés" } : null);
  for (const key of ["revenus", "facture", "soiree"]) quizSlide(key);

  const { profile } = result;
  deck.add("vibe/profile", profileSlide(bar("Profil"), "Cette année, tu es", profile.emoji, profile.title, profile.line), 5000);
  deck.fact("profile", "ton profil", profile.title, profile.emoji);

  deck.add("vibe/stats", meters(bar("Moniteur d'activité"), "Tes stats", result.gauges, "Mesuré avec précision. Par personne."), 5000);
  result.gauges.forEach((gauge) => deck.fact(`gauge.${gauge.id}`, `${gauge.label.toLowerCase()}, sur 100`, `${gauge.value} %`, "📊"));

  // The receipt: what was counted, line by line, then the profile as the total.
  const rows: { label: string; value: string }[] = [];
  const add = (label: string, value: string) => value && rows.push({ label, value });
  const short = (key: string) => pick(key)?.choice.short ?? "";
  add("Projets commencés", started !== null ? formatNumber(started) : short("projets") || (projects.length ? String(projects.length) : ""));
  if (projects.length) {
    add("Encore en vie", String(alive.length));
    add("Au cimetière", String(dead.length));
  }
  add("Utilisateurs", short("utilisateurs"));
  add("Clés API leakées", short("cles"));
  add("Noms de domaine", domains !== null ? formatNumber(domains) : short("domaines"));
  add("Revenus", short("revenus"));
  add("Facture d'IA", short("facture"));
  add("Prompt préféré", short("prompt"));
  deck.add("vibe/receipt", receipt(bar("Imprimer"), "TICKET DE CAISSE", `${name} · vibe coder · ${YEAR}`, rows.slice(0, 10), profile.title, profile.emoji, "Ni repris, ni échangé, ni testé."), 6000);

  if (started !== null) deck.fact("started", plural(started, "projet commencé", "projets commencés"), formatNumber(started), "📁");
  if (projects.length) {
    deck.fact("alive", "projets encore en vie", String(alive.length), "🟢");
    deck.fact("dead", "projets au cimetière", String(dead.length), "🪦");
  }
  if (domains !== null) deck.fact("domains", plural(domains, "domaine acheté", "domaines achetés"), formatNumber(domains), "🌐");

  const now = new Date().toISOString();
  return {
    version: 1,
    id: input.id,
    type: "vibe",
    title: VIBE_TITLE,
    themeId: input.themeId ?? THEME_FOR_TYPE.vibe,
    period: { from: `${YEAR}-01-01`, to: `${YEAR}-12-31` },
    people: [],
    stats: null,
    data: deck.data,
    facts: deck.facts,
    slides: deck.slides,
    createdAt: now,
    updatedAt: now,
  };
}
