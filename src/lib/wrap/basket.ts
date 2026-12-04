import { formatNumber } from "@/lib/format";
import { big, body, card, headline, INNER, kicker, label, M, shape, sticker } from "./blocks";
import { cover, Deck, number, present, words } from "./manual";
import { STOCK } from "./stock";
import { THEME_FOR_TYPE } from "./themes";
import { CANVAS_W, type Element, type Wrap } from "./types";

/*
 * The basketball player's wrap, made from a quiz: no statistics to dig up, ten
 * questions answered with one tap each.
 *
 * Every answer does three things: it gives one slide its words, it adds
 * points to player profiles ("Le sniper", "Le mur"…) and it moves the four
 * ratings out of 99. Nothing is measured, so the wrap says so ("selon toi"):
 * teammates arguing with the card is the point.
 */

const YEAR = 2026;

type ProfileId = "sniper" | "mur" | "chef" | "pickpocket" | "fusee" | "artiste" | "sangfroid" | "touriste" | "couteau";
type RatingId = "tir" | "defense" | "passe" | "mental";

type Choice = {
  id: string;
  /** The answer, as offered in the quiz. */
  label: string;
  /** What the slide shows in big letters. */
  word: string;
  /** A pill under the word: the slide is then laid out like a figure. */
  unit?: string;
  line: string;
  profiles?: Partial<Record<ProfileId, number>>;
  ratings?: Partial<Record<RatingId, number>>;
};

type Question = {
  key: string;
  /** The question, as asked in the quiz. */
  title: string;
  /** Small label and headline of its slide; without them the answer has no slide of its own. */
  kick?: string;
  head?: string;
  /** A photo behind its slide. */
  photo?: string;
  choices: Choice[];
};

const QUESTIONS: Question[] = [
  {
    key: "poste",
    title: "Ton poste ?",
    choices: [
      { id: "meneur", label: "Meneur", word: "Meneur", line: "", profiles: { chef: 2 }, ratings: { passe: 8 } },
      { id: "arriere", label: "Arrière", word: "Arrière", line: "", profiles: { sniper: 1, pickpocket: 1 }, ratings: { tir: 4 } },
      { id: "ailier", label: "Ailier", word: "Ailier", line: "", profiles: { fusee: 1, artiste: 1 } },
      { id: "interieur", label: "Intérieur", word: "Intérieur", line: "", profiles: { mur: 2, fusee: 1 }, ratings: { defense: 6 } },
      { id: "partout", label: "Je joue partout", word: "Partout", line: "", profiles: { couteau: 4 }, ratings: { tir: 2, defense: 2, passe: 2, mental: 2 } },
    ],
  },
  {
    key: "tir",
    title: "Tu marques plus à 3 points ou à 2 points ?",
    kick: "Le tir",
    head: "Ta zone",
    photo: STOCK.basket.ball,
    choices: [
      { id: "trois", label: "À 3 points", word: "3 pts", unit: "de loin", line: "Derrière la ligne, tu es chez toi. Même quand ça ne rentre pas.", profiles: { sniper: 4 }, ratings: { tir: 16 } },
      { id: "deux", label: "À 2 points", word: "2 pts", unit: "près du cercle", line: "Tu vas chercher tes points là où ça cogne. Le spectacle, c'est pour les autres.", profiles: { sangfroid: 1, fusee: 1 }, ratings: { tir: 10 } },
      { id: "zero", label: "Je ne marque pas, je défends", word: "0 pt", unit: "et alors ?", line: "Marquer, c'est pour ceux qui ne savent pas défendre.", profiles: { mur: 3 }, ratings: { tir: -12, defense: 10 } },
    ],
  },
  {
    key: "dunk",
    title: "Tu as dunké cette année ?",
    kick: "Le dunk",
    head: "Dunké cette année ?",
    photo: STOCK.basket.rim,
    choices: [
      { id: "match", label: "Oui, en match", word: "Oui", unit: "en match", line: "Devant témoins. La vidéo existe, et tout le monde l'a déjà reçue.", profiles: { fusee: 6 }, ratings: { mental: 4 } },
      { id: "entrainement", label: "Oui, à l'entraînement", word: "Oui", unit: "à l'entraînement", line: "Sans défenseur, sans arbitre, sans vidéo. Mais ça compte.", profiles: { fusee: 3 } },
      { id: "presque", label: "Presque", word: "Presque", unit: "à deux doigts", line: "Le cercle a tremblé. De peur ou de rire, on ne sait pas.", profiles: { fusee: 1 } },
      { id: "haut", label: "Le cercle est trop haut", word: "0", unit: "dunk", line: "Dunks cette année : 0. Le cercle reste invaincu." },
    ],
  },
  {
    key: "ballon",
    title: "Quand tu as le ballon ?",
    kick: "Balle en main",
    head: "Quand tu as le ballon",
    choices: [
      { id: "tire", label: "Je tire", word: "Tu tires", line: "Ouvert ou pas, c'est un détail. La passe est une option, pas une obligation.", profiles: { sniper: 2, sangfroid: 1 }, ratings: { tir: 8, passe: -6 } },
      { id: "passe", label: "Je passe", word: "Tu passes", line: "Tu fais briller les autres. Ils ne te remercient jamais assez.", profiles: { chef: 4 }, ratings: { passe: 20 } },
      { id: "dribble", label: "Je dribble tout le monde", word: "Tu dribbles", line: "Un défenseur, deux, trois… et parfois tes propres coéquipiers.", profiles: { artiste: 4 }, ratings: { passe: -8, tir: 2 } },
    ],
  },
  {
    key: "defense",
    title: "En défense ?",
    kick: "La défense",
    head: "En défense",
    choices: [
      { id: "colle", label: "Je colle mon joueur", word: "Une sangsue", line: "Ton joueur te retrouve jusque dans le vestiaire.", profiles: { mur: 4 }, ratings: { defense: 20 } },
      { id: "vole", label: "Je vole des ballons", word: "Mains rapides", line: "Le ballon change de propriétaire sans prévenir.", profiles: { pickpocket: 6 }, ratings: { defense: 16 } },
      { id: "contre", label: "Je contre", word: "Pas chez toi", line: "Tout ce qui monte au cercle redescend. Plus vite.", profiles: { mur: 4, fusee: 1 }, ratings: { defense: 18 } },
      { id: "regarde", label: "Je regarde", word: "Spectateur", line: "Tu as la meilleure place pour voir l'adversaire marquer.", profiles: { touriste: 3 }, ratings: { defense: -20 } },
    ],
  },
  {
    key: "lancers",
    title: "Tes lancers francs ?",
    kick: "Lancers francs",
    head: "Seul sur la ligne",
    choices: [
      { id: "rentre", label: "Ça rentre", word: "Ça rentre", line: "Seul sur la ligne, tu ne trembles pas. Enfin, selon toi.", profiles: { sniper: 1, sangfroid: 2 }, ratings: { tir: 10, mental: 6 } },
      { id: "moitie", label: "Une fois sur deux", word: "1/2", unit: "une fois sur deux", line: "Pile ou face. Tes coéquipiers retiennent leur souffle à chaque fois." },
      { id: "tabou", label: "On n'en parle pas", word: "Sujet sensible", line: "Lancers francs : on n'en parle pas. Donc on en parle.", profiles: { touriste: 1 }, ratings: { tir: -10, mental: -4 } },
    ],
  },
  {
    key: "clutch",
    title: "Dernière possession, match serré ?",
    kick: "Money time",
    head: "Dernière possession",
    choices: [
      { id: "tir", label: "Je prends le tir", word: "Donnez-moi la balle", line: "Match serré, dernière seconde : tu veux le ballon. Le résultat, on verra après.", profiles: { sangfroid: 5 }, ratings: { mental: 20 } },
      { id: "passe", label: "Je donne au meilleur", word: "Bon choix", line: "Tu connais tes limites. C'est rare, et c'est précieux.", profiles: { chef: 2 }, ratings: { mental: 6, passe: 6 } },
      { id: "cache", label: "Je me cache", word: "Introuvable", line: "À la dernière possession, tu refais tes lacets. Malin.", profiles: { touriste: 3 }, ratings: { mental: -20 } },
    ],
  },
  {
    key: "entrainement",
    title: "L'entraînement ?",
    kick: "L'entraînement",
    head: "Présence",
    photo: STOCK.basket.gym,
    choices: [
      { id: "toujours", label: "Toujours là", word: "Toujours là", line: "Premier arrivé, dernier parti. Le coach t'adore.", profiles: { couteau: 2 }, ratings: { mental: 10, defense: 4 } },
      { id: "parfois", label: "Quand je peux", word: "Quand tu peux", line: "Et tu peux… de temps en temps." },
      { id: "jamais", label: "« J'avais un empêchement »", word: "Un empêchement", line: "Chaque semaine, un nouvel empêchement. Quelle vie chargée.", profiles: { touriste: 4 }, ratings: { mental: -12 } },
    ],
  },
  {
    key: "geste",
    title: "Ton geste signature ?",
    kick: "Geste signature",
    head: "Ta spécialité",
    choices: [
      { id: "stepback", label: "Step-back", word: "Step-back", line: "Un pas en arrière, un tir, et tu regardes déjà le banc.", profiles: { sniper: 3 }, ratings: { tir: 6 } },
      { id: "crossover", label: "Crossover", word: "Crossover", line: "Des chevilles ont souffert cette année. Pas les tiennes.", profiles: { artiste: 4 } },
      { id: "floater", label: "Floater", word: "Floater", line: "Tout en douceur, par-dessus les grands.", profiles: { artiste: 1, sangfroid: 1 }, ratings: { tir: 5 } },
      { id: "aveugle", label: "Passe aveugle", word: "Passe aveugle", line: "Personne ne la voit venir. Parfois, même pas celui qui doit la recevoir.", profiles: { chef: 3, artiste: 1 }, ratings: { passe: 12 } },
      { id: "airball", label: "Air ball", word: "Air ball", line: "Ni le cercle, ni la planche. Un geste pur.", profiles: { touriste: 2 }, ratings: { tir: -12 } },
    ],
  },
  {
    key: "excuse",
    title: "Ton excuse préférée ?",
    kick: "Après la défaite",
    head: "Ton excuse préférée",
    choices: [
      { id: "arbitre", label: "L'arbitre", word: "L'arbitre", line: "Il a sifflé contre toi toute l'année. Tu as les preuves." },
      { id: "chaussures", label: "Mes chaussures", word: "Tes chaussures", line: "Avec une autre paire, c'était 30 points. Minimum." },
      { id: "ballon", label: "Le ballon glissait", word: "Le ballon glissait", line: "Étrangement, il ne glissait que dans tes mains." },
      { id: "echauffe", label: "Je n'étais pas échauffé", word: "Pas échauffé", line: "Il te faut trois quarts-temps pour te mettre en route. Dommage, il n'y en a que quatre." },
    ],
  },
];

/** In this order when two profiles tie. */
const PROFILES: { id: ProfileId; emoji: string; title: string; line: string }[] = [
  { id: "sniper", emoji: "🎯", title: "Le sniper", line: "De loin, de très loin, sans hésiter. Quand ça rentre, tout le monde le sait." },
  { id: "mur", emoji: "🧱", title: "Le mur", line: "On ne passe pas. Tes adversaires préfèrent faire le tour." },
  { id: "chef", emoji: "🎼", title: "Le chef d'orchestre", line: "Tu vois le jeu avant les autres. Les points, tu les offres." },
  { id: "pickpocket", emoji: "🧤", title: "Le pickpocket", line: "Le ballon n'est en sécurité nulle part quand tu es dans le coin." },
  { id: "fusee", emoji: "🚀", title: "La fusée", line: "Le cercle te connaît personnellement." },
  { id: "artiste", emoji: "🎨", title: "L'artiste", line: "Avec toi, chaque action peut finir dans un best-of. Ou dans un bêtisier." },
  { id: "sangfroid", emoji: "🧊", title: "Le sang-froid", line: "Plus le match est serré, plus tu es calme. C'est presque inquiétant." },
  { id: "touriste", emoji: "🏖️", title: "Le touriste", line: "Tu viens pour l'ambiance, et l'ambiance te le rend bien." },
  { id: "couteau", emoji: "🧰", title: "Le couteau suisse", line: "Un peu de tout, partout, tout le temps. L'équipe ne sait pas faire sans toi." },
];

/** Below this, no profile stands out: the player does a bit of everything. */
const PROFILE_MIN = 5;

const RATINGS: { id: RatingId; label: string }[] = [
  { id: "tir", label: "Tir" },
  { id: "defense", label: "Défense" },
  { id: "passe", label: "Passe" },
  { id: "mental", label: "Mental" },
];
const RATING_BASE = 62;
const RATING_MIN = 35;
const RATING_MAX = 99;

/* ------------------------------------------------------------------ */
/* The quiz, as the create screen shows it                              */
/* ------------------------------------------------------------------ */

export type QuizQuestion = { key: string; title: string; options: { id: string; label: string }[] };

export type BasketValues = {
  name: string;
  team: string;
  /** Jersey number. */
  number: string;
  photo: string;
  /** Optional real figures, for players who know them. */
  games: string;
  best: string;
  against: string;
  /** Question key → chosen option id. */
  answers: Record<string, string>;
};

export const BASKET_QUIZ: QuizQuestion[] = QUESTIONS.map((q) => ({ key: q.key, title: q.title, options: q.choices.map((c) => ({ id: c.id, label: c.label })) }));

export const emptyBasket = (): BasketValues => ({ name: "", team: "", number: "", photo: "", games: "", best: "", against: "", answers: {} });

/** A filled example, shown on the home page. */
export const BASKET_SAMPLE: BasketValues = {
  name: "Ismaël",
  team: "les Requins de Cotonou",
  number: "7",
  photo: "",
  games: "24",
  best: "31",
  against: "Porto-Novo",
  answers: { poste: "arriere", tir: "trois", dunk: "presque", ballon: "tire", defense: "vole", lancers: "moitie", clutch: "tir", entrainement: "toujours", geste: "stepback", excuse: "arbitre" },
};

/* ------------------------------------------------------------------ */
/* From answers to a profile and ratings                                */
/* ------------------------------------------------------------------ */

function chosen(answers: Record<string, string>) {
  return QUESTIONS.flatMap((question) => {
    const choice = question.choices.find((c) => c.id === answers[question.key]);
    return choice ? [{ question, choice }] : [];
  });
}

function wholeNumber(raw: string) {
  const n = Number(raw.replace(/[^\d]/g, ""));
  return raw.trim() && Number.isFinite(n) && n > 0 ? n : null;
}

export type BasketResult = {
  profile: { id: ProfileId; emoji: string; title: string; line: string };
  ratings: { id: RatingId; label: string; value: number }[];
  /** The average of the four ratings. */
  overall: number;
};

export function basketResult(answers: Record<string, string>): BasketResult {
  const picks = chosen(answers).map((pick) => pick.choice);
  const points = (id: ProfileId) => picks.reduce((n, c) => n + (c.profiles?.[id] ?? 0), 0);
  const best = PROFILES.reduce((top, p) => (points(p.id) > points(top.id) ? p : top), PROFILES[0]);
  const profile = points(best.id) >= PROFILE_MIN ? best : PROFILES.find((p) => p.id === "couteau")!;
  const ratings = RATINGS.map((rating) => {
    const raw = RATING_BASE + picks.reduce((n, c) => n + (c.ratings?.[rating.id] ?? 0), 0);
    return { ...rating, value: Math.max(RATING_MIN, Math.min(RATING_MAX, raw)) };
  });
  return { profile, ratings, overall: Math.round(ratings.reduce((n, r) => n + r.value, 0) / ratings.length) };
}

/* ------------------------------------------------------------------ */
/* The slides                                                           */
/* ------------------------------------------------------------------ */

/** The player card: one line per rating, with its figure and a gauge filled out of 99. */
function ratingRows(ratings: BasketResult["ratings"], y = 700, height = 680): Element[] {
  const gap = 24;
  const rowH = Math.floor((height - gap * (ratings.length - 1)) / ratings.length);
  const barX = M + 540;
  const barW = INNER - 540 - 44;
  const barH = 30;
  return ratings.flatMap((rating, i) => {
    const top = y + i * (rowH + gap);
    const barY = Math.round(top + (rowH - barH) / 2);
    return [
      card(M, top, INNER, rowH, "$card", "in"),
      big(String(rating.value), top + rowH / 2 - 62, 124, "$cardInk", M + 30, 190),
      { ...label(rating.label, M + 236, Math.round(top + rowH / 2 - 38), 290, 66, "$cardInk", "left"), font: "$display" as const, oneLine: true },
      shape("rect", barX, barY, barW, barH, "$bg"),
      shape("rect", barX, barY, Math.round((barW * rating.value) / RATING_MAX), barH, "$accent"),
    ];
  });
}

export function generateBasketWrap(input: { id: string; values: BasketValues; themeId?: string }): Wrap {
  const v = input.values;
  const name = v.name.trim() || "Mon année basket";
  const team = v.team.trim();
  const jersey = v.number.replace(/[^\d]/g, "").slice(0, 2);
  const picks = chosen(v.answers);
  const poste = picks.find((pick) => pick.question.key === "poste")?.choice.word ?? "";
  const result = basketResult(v.answers);
  const photos = STOCK.basket;
  const deck = new Deck();

  // The first three slides are the free ones: the cover, then the two answers people laugh at first.
  const badge = [jersey && `#${jersey}`, poste].filter(Boolean).join(" · ");
  deck.add("basket/cover", cover(`Saison ${YEAR}`, name, "arch", "star", v.photo || photos.hoop, badge, team ? `Ta saison ${YEAR} avec ${team}, selon toi.` : `Ta saison ${YEAR}, selon toi.`));

  for (const { question, choice } of picks) {
    if (!question.kick || !question.head) continue;
    const elements = choice.unit ? number(question.kick, question.head, choice.word, choice.unit, choice.line) : words(question.kick, question.head, choice.word, choice.line);
    if (question.photo) deck.photo(`basket/${question.key}`, elements, question.photo);
    else deck.add(`basket/${question.key}`, elements);
  }

  const games = wholeNumber(v.games);
  const best = wholeNumber(v.best);
  if (games) {
    deck.add("basket/games", number("La saison", "Tu as joué", formatNumber(games), games > 1 ? "matchs" : "match", "Et tu as tout donné. Enfin, presque tout.", "🏀"));
    deck.fact("games", games > 1 ? "matchs joués" : "match joué", formatNumber(games), "🏀");
  }
  if (best) {
    const against = v.against.trim();
    deck.add("basket/best", number("Match de l'année", "Ton record", formatNumber(best), best > 1 ? "points" : "point", against ? `Contre ${against}. Ils s'en souviennent encore.` : "En un seul match. Tu en parles encore.", "🔥"));
    deck.fact("best", "points, ton record", formatNumber(best), "🔥");
  }

  const { profile } = result;
  deck.add(
    "basket/profile",
    present([
      kicker("Ton profil"),
      headline("Cette année, tu es"),
      card(M, 720, INNER, 600, "$accent", "out"),
      sticker(`emoji:${profile.emoji}`, CANVAS_W / 2 - 130, 780, 260),
      big(profile.title, 1100, 150, "$accentInk", M + 60, INNER - 120),
      body(profile.line),
    ]),
    5000,
  );
  deck.fact("profile", "ton profil", profile.title, profile.emoji);

  deck.add(
    "basket/card",
    present([
      kicker(`Ta carte ${YEAR}`),
      headline("Tes notes"),
      ...ratingRows(result.ratings),
      body(`Note générale : ${result.overall} sur 99. Selon toi.`),
    ]),
    5000,
  );
  result.ratings.forEach((rating) => deck.fact(`rating.${rating.id}`, `${rating.label.toLowerCase()}, sur 99`, String(rating.value), "⭐"));
  deck.fact("overall", "note générale, sur 99", String(result.overall), "🏆");

  deck.photo(
    "basket/closing",
    present([kicker(name), headline("Fais mieux.", 600, 230, 420), body("Envoie ta carte à un coéquipier. Pas d'accord avec tes notes ? Qu'il fasse les siennes.", 1240, 56, 380)]),
    photos.court,
  );

  const now = new Date().toISOString();
  return {
    version: 1,
    id: input.id,
    type: "basket",
    title: name.slice(0, 80),
    themeId: input.themeId ?? THEME_FOR_TYPE.basket,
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
