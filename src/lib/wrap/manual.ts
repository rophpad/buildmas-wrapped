import { dayName, formatNumber, MONTH_INITIALS } from "@/lib/format";
import type { Counted } from "@/lib/stats/compute";
import { big, body, card, chart, headline, hero, INNER, kicker, M, portrait, rows, slide, sticker, tag } from "./blocks";
import { farewell, figure, memory, note, opening, poster, roll, tally, tiles, two } from "./collage";
import * as enseigne from "./enseigne";
import { STOCK } from "./stock";
import { THEME_FOR_TYPE } from "./themes";
import type { Element, Fact, Slide, TextElement, Wrap } from "./types";

/*
 * Wraps made from a form instead of a chat: "Sur mesure", "Mon entreprise",
 * "Notre 2026", "Mon organisation" and "Mon année à moi". Each has a form
 * description (`FORMS`)
 * and a builder that turns the answers into slides. Nothing here guesses or
 * writes for the user: the slides only show what was typed.
 */

export type ManualKind = "custom" | "business" | "couple_manual" | "organisation" | "solo";
export type Row = Record<string, string>;
export type FormValues = Record<string, string | Row[]>;

type Column = { key: string; kind: "text" | "number" | "textarea" | "photo"; label: string; placeholder?: string };
export type Field =
  | { key: string; kind: "text" | "textarea" | "number" | "date" | "photo"; label: string; placeholder?: string; hint?: string; required?: boolean; maxLength?: number }
  | { key: string; kind: "list"; label: string; hint?: string; columns: Column[]; max: number; addLabel: string; suggestions?: Row[] }
  | { key: string; kind: "months"; label: string; hint?: string };
export type FormSpec = {
  kind: ManualKind;
  title: string;
  intro: string;
  sections: { title: string; text?: string; fields: Field[] }[];
  /** A filled example: shown on the home page, and behind "Voir un exemple". */
  sample: FormValues;
};

const YEAR = 2026;
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const photoUrl = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;

/* ------------------------------------------------------------------ */
/* Reading answers                                                      */
/* ------------------------------------------------------------------ */

function str(values: FormValues, key: string) {
  const raw = values[key];
  return typeof raw === "string" ? raw.trim() : "";
}

function toNumber(raw: string | undefined) {
  if (!raw?.trim()) return null;
  const n = Number(raw.replace(/[\s  ]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** A number typed by the user, formatted; anything else is kept as typed. */
function shown(raw: string) {
  const n = toNumber(raw);
  return n === null ? raw.trim() : formatNumber(n);
}

function list(values: FormValues, key: string, needs: string) {
  const raw = values[key];
  return Array.isArray(raw) ? raw.filter((row) => row[needs]?.trim()) : [];
}

/* ------------------------------------------------------------------ */
/* Slide templates                                                      */
/* ------------------------------------------------------------------ */

export const present = (elements: (Element | null | false | "" | undefined)[]) => elements.filter(Boolean) as Element[];

export function cover(kick: string, title: string, mask: "circle" | "arch" | "blob", stickerId: string, url: string, note: string, text: string) {
  return present([
    kicker(kick),
    headline(title, 300, 170, 300),
    ...portrait(mask, stickerId, url, 660, mask === "arch" ? 500 : 540),
    note && tag(note, 1275, 54),
    text && body(text, 1440, 50, 270),
  ]);
}

export function number(kick: string, title: string, value: string, unit: string, text: string, emoji?: string) {
  return present([
    kicker(kick),
    headline(title),
    hero(value, unit ? 760 : 820, 320),
    unit && tag(unit, 1140),
    emoji && sticker(`emoji:${emoji}`, 110, 650, 150, -6),
    text && body(text),
  ]);
}

/** Words on a colored card, roughly centered whatever their length. */
export function words(kick: string, title: string, value: string, text: string) {
  const top = 720;
  const height = 600;
  const width = INNER - 120;
  let inner: TextElement;
  if (value.length <= 14) {
    inner = big(value, top + height / 2 - 110, 220, "$accentInk", M + 60, width);
  } else {
    const size = value.length <= 40 ? 104 : value.length <= 90 ? 80 : value.length <= 160 ? 64 : 52;
    const lines = Math.max(1, Math.ceil((value.length * size * 0.52) / width));
    const estimated = Math.min(height - 100, lines * size * 1.15);
    inner = {
      ...big(value, Math.round(top + (height - estimated) / 2), size, "$accentInk", M + 60, width),
      oneLine: false,
      lineHeight: 1.15,
      fitH: height - 100,
    };
  }
  return present([kicker(kick), headline(title), card(M, top, INNER, height, "$accent", "out"), inner, text && body(text)]);
}

export function listing(kick: string, title: string, items: { value?: string; label: string }[], text: string) {
  return present([kicker(kick), headline(title), ...rows(items, 700, text ? 680 : 960), text && body(text)]);
}

export function ranking(kick: string, title: string, dataKey: string, text: string) {
  return present([kicker(kick), headline(title), chart("ranking", dataKey, M, 700, INNER, 680), text && body(text)]);
}

export function bars(kick: string, title: string, dataKey: string, text: string) {
  return present([
    kicker(kick),
    headline(title, 300, 200),
    card(M, 700, INNER, 680, "$card", "in"),
    chart("bar", dataKey, M + 50, 740, INNER - 100, 600, ["$cardInk", "$cardInk", "$cardInk"]),
    text && body(text),
  ]);
}

export function closing(kick: string, title: string, stickerId: string, url: string, text: string) {
  return present([kicker(kick), headline(title, 300, 200), ...portrait("circle", stickerId, url, 700, 540), text && body(text, 1340, 54, 380)]);
}

export class Deck {
  slides: Slide[] = [];
  data: Record<string, Counted[]> = {};
  facts: Fact[] = [];
  add(templateId: string, elements: Element[], durationMs = 4500) {
    this.slides.push(slide(templateId, this.slides.length, elements, durationMs));
  }
  /** A slide over a photo that fills it (its text then turns white, see SlideStage). */
  photo(templateId: string, elements: Element[], backdrop: string, durationMs = 4500) {
    this.add(templateId, elements, durationMs);
    this.slides[this.slides.length - 1].background.imageUrl = backdrop;
  }
  fact(key: string, label: string, value: string, emoji: string) {
    if (value) this.facts.push({ key, label, value, emoji });
  }
}

/* ------------------------------------------------------------------ */
/* Sur mesure                                                           */
/* ------------------------------------------------------------------ */

function buildCustom(v: FormValues, deck: Deck) {
  const title = str(v, "title") || "Notre année";
  const cards = list(v, "cards", "question");
  deck.add("custom/cover", cover(`Wrap ${YEAR}`, title, "arch", "sparkle", str(v, "photo"), str(v, "subtitle"), str(v, "intro")));
  cards.forEach((row, i) => {
    const kick = `${String(i + 1).padStart(2, "0")} / ${String(cards.length).padStart(2, "0")}`;
    const answer = shown(row.answer ?? "");
    const detail = row.detail?.trim() ?? "";
    if (row.photo) deck.add("custom/photo", cover(kick, row.question.trim(), "arch", "heart", row.photo, answer, detail));
    else if (!answer) deck.add("custom/words", words(kick, row.question.trim(), detail || "…", ""));
    else if (answer.length <= 12) deck.add("custom/number", number(kick, row.question.trim(), answer, "", detail));
    else deck.add("custom/words", words(kick, row.question.trim(), answer, detail));
    if (answer) deck.fact(`card.${i}`, row.question.trim(), answer, "✨");
  });
  deck.add("custom/closing", closing("Fin", `À ${YEAR + 1} !`, "emoji:🥂", "", str(v, "closing") || `C'était notre ${YEAR}.`));
  return title;
}

/* ------------------------------------------------------------------ */
/* Mon entreprise                                                       */
/* ------------------------------------------------------------------ */

function buildBusiness(v: FormValues, deck: Deck) {
  const name = str(v, "name") || "Mon entreprise";
  const clients = toNumber(str(v, "clients"));
  const orders = toNumber(str(v, "orders"));
  const team = toNumber(str(v, "team"));
  const best = str(v, "bestSeller");
  const bestCount = toNumber(str(v, "bestSellerCount"));
  const products = list(v, "products", "name")
    .map((row) => ({ label: row.name.trim(), value: toNumber(row.sales) ?? 0 }))
    .sort((a, b) => b.value - a.value);
  const months = (Array.isArray(v.months) ? v.months : []).map((row) => toNumber(row.value) ?? 0);

  // Stock photos go with the figures and the thanks; the cover stays the business's own (its logo or photo).
  const photos = STOCK.business;
  const tag = String(YEAR);
  // Photos sit on one side, then the other.
  const flip = () => deck.slides.length % 2 === 0;
  deck.add("business/cover", enseigne.opening("Bilan", tag, name, str(v, "tagline"), str(v, "photo"), `Notre année ${YEAR}, en chiffres. Et c'est grâce à vous.`));
  if (clients) {
    deck.add("business/clients", enseigne.figure("Clients", tag, "Vous étiez", formatNumber(clients), "clients", `Merci à chacun de vous pour votre confiance en ${YEAR}.`, photos.clients, flip()));
    deck.fact("clients", "clients", formatNumber(clients), "🙏");
  }
  if (orders) {
    const perDay = orders / 365;
    const rhythm = perDay >= 1 ? `Soit ${formatNumber(perDay)} par jour, toute l'année.` : `Soit ${formatNumber(orders / 52)} par semaine, toute l'année.`;
    deck.add("business/orders", enseigne.figure("Commandes", tag, "Ensemble, on a servi", formatNumber(orders), "commandes", rhythm, photos.orders, flip()));
    deck.fact("orders", "commandes", formatNumber(orders), "📦");
  }
  if (best) {
    deck.add("business/best", enseigne.words("Best-seller", tag, "Votre préféré", best, bestCount ? `Vendu ${formatNumber(bestCount)} fois en ${YEAR}.` : "Le produit que vous avez le plus choisi."));
  }
  if (products.length >= 2) {
    deck.data.products = products.slice(0, 5);
    deck.add("business/products", enseigne.ranking("Top produits", tag, "Vos favoris", "products", `${products[0].label} arrive en tête.`));
  }
  if (months.length === 12 && months.some((n) => n > 0)) {
    deck.data.months = months.map((value, i) => ({ label: MONTH_INITIALS[i], value }));
    const top = months.indexOf(Math.max(...months));
    deck.add("business/months", enseigne.bars("Notre mois record", tag, MONTHS[top], "months", `En ${MONTHS[top]}, on a battu tous nos records : ${formatNumber(months[top])}.`));
  }
  if (team) {
    deck.add("business/team", enseigne.figure("L'équipe", tag, "Derrière chaque commande", formatNumber(team), team > 1 ? "personnes" : "personne", "Une équipe qui a tout donné cette année.", photos.team, flip()));
    deck.fact("team", "personnes dans l'équipe", formatNumber(team), "💪");
  }
  if (str(v, "thanks")) deck.add("business/thanks", enseigne.words("Merci", tag, "Un mot pour vous", str(v, "thanks"), ""));
  if (str(v, "teaser")) deck.add("business/teaser", enseigne.words(String(YEAR + 1), tag, "Et l'année prochaine ?", str(v, "teaser"), "On vous en dit plus très vite."));
  deck.add("business/closing", enseigne.farewell("Merci !", photos.thanks, `Rendez-vous en ${YEAR + 1}`));
  return name;
}

/* ------------------------------------------------------------------ */
/* Notre 2026 (couple, sans WhatsApp)                                   */
/* ------------------------------------------------------------------ */

function buildCouple(v: FormValues, deck: Deck) {
  const a = str(v, "nameA") || "Toi";
  const b = str(v, "nameB") || "Moi";
  const title = `${a} & ${b}`;
  const since = /^\d{4}-\d{2}-\d{2}$/.test(str(v, "since")) ? str(v, "since") : "";
  const days = since ? Math.max(0, Math.floor((Date.now() - new Date(`${since}T00:00:00`).getTime()) / 86_400_000)) : 0;
  const counts = list(v, "counts", "label").filter((row) => row.value?.trim());
  const moments = list(v, "moments", "text");

  deck.add("duo/cover", cover(`Notre ${YEAR}`, title, "arch", "heart", str(v, "photo"), days ? `${formatNumber(days)} jours ensemble` : "", `Notre année ${YEAR}, rien que pour nous.`));
  if (days) {
    deck.add("duo/since", number("Nous deux", "Ensemble depuis", formatNumber(days), "jours", `Depuis le ${dayName(since)} ${since.slice(0, 4)}. Et ça continue.`, "💞"));
    deck.fact("days", "jours ensemble", formatNumber(days), "💞");
  }
  counts.slice(0, 5).forEach((row, i) => {
    deck.add("duo/count", number(`${YEAR} en chiffres`, row.title?.trim() || "Cette année", shown(row.value), row.label.trim(), row.note?.trim() ?? ""));
    deck.fact(`count.${i}`, row.label.trim(), shown(row.value), "✨");
  });
  if (str(v, "memory") || str(v, "memoryPhoto")) {
    const memory = str(v, "memory");
    if (str(v, "memoryPhoto")) deck.add("duo/memory", cover("Souvenir", "Notre plus beau souvenir", "arch", "heart", str(v, "memoryPhoto"), "", memory));
    else deck.add("duo/memory", words("Souvenir", "Notre plus beau souvenir", memory, ""));
  }
  if (str(v, "place")) deck.add("duo/place", words("Notre endroit", "Là où on se retrouve", str(v, "place"), "Notre endroit à nous."));
  if (str(v, "song")) deck.add("duo/song", words("Notre chanson", "La bande-son de l'année", str(v, "song"), "À écouter encore une fois, ensemble."));
  if (moments.length >= 2) {
    deck.add("duo/moments", listing("Top moments", `Nos moments ${YEAR}`, moments.map((row) => ({ label: row.text.trim() })), ""));
  }
  if (str(v, "wish")) deck.add("duo/wish", words(String(YEAR + 1), "Pour l'année prochaine", str(v, "wish"), ""));
  deck.add("duo/closing", closing(title, `À ${YEAR + 1} !`, "emoji:🥂", "", "Encore une année à deux. La meilleure reste à venir."));
  return title;
}

/* ------------------------------------------------------------------ */
/* Mon organisation                                                     */
/* ------------------------------------------------------------------ */

function buildOrganisation(v: FormValues, deck: Deck) {
  const name = str(v, "name") || "Notre communauté";
  const members = toNumber(str(v, "members"));
  const events = toNumber(str(v, "events"));
  const funds = toNumber(str(v, "funds"));
  const event = str(v, "event");
  const attendance = toNumber(str(v, "attendance"));
  const figures = list(v, "figures", "label").filter((row) => row.value?.trim());
  const highlights = list(v, "highlights", "text");
  const people = list(v, "people", "name");

  deck.add("org/cover", cover(`Bilan ${YEAR}`, name, "circle", "eyes", str(v, "photo"), str(v, "kind"), `Notre année ${YEAR}, ensemble.`));
  if (members) {
    deck.add("org/members", number("La communauté", "Nous sommes", formatNumber(members), "membres", `Et chacun a compté en ${YEAR}.`, "🙌"));
    deck.fact("members", "membres", formatNumber(members), "🙌");
  }
  if (events) {
    deck.add("org/events", number("Activités", "On s'est retrouvés", formatNumber(events), "fois", `${formatNumber(events)} rencontres, réunions et événements cette année.`, "📅"));
    deck.fact("events", "événements", formatNumber(events), "📅");
  }
  if (event) {
    deck.add("org/event", words("Temps fort", "Le moment de l'année", event, attendance ? `${formatNumber(attendance)} personnes étaient là.` : "Un moment que personne n'oubliera."));
  }
  if (funds) {
    deck.add("org/funds", number("Générosité", "Ensemble, on a réuni", formatNumber(funds), "FCFA", str(v, "fundsUse") || "Merci pour chaque contribution.", "💛"));
    deck.fact("funds", "FCFA réunis", formatNumber(funds), "💛");
  }
  if (figures.length) {
    deck.add("org/figures", listing("En chiffres", `Notre ${YEAR}`, figures.map((row) => ({ value: shown(row.value), label: row.label.trim() })), ""));
    figures.forEach((row, i) => deck.fact(`figure.${i}`, row.label.trim(), shown(row.value), "✨"));
  }
  if (highlights.length >= 2) {
    deck.add("org/highlights", listing("Temps forts", "Ce qu'on retient", highlights.map((row) => ({ label: row.text.trim() })), ""));
  }
  if (str(v, "thanks")) deck.add("org/thanks", words("Merci", "Un mot pour vous", str(v, "thanks"), ""));
  deck.add("org/closing", closing(name, `À ${YEAR + 1} !`, "heart", "", "Merci d'avoir fait vivre cette année."));

  // One card per member, made to be exported and sent to each of them.
  people.slice(0, 20).forEach((row) => {
    deck.add(
      "org/member",
      present([
        kicker(name),
        headline(row.name.trim(), 300, 150, 280),
        ...portrait("circle", "eyes", row.photo ?? "", 640, 520),
        row.role?.trim() && tag(row.role.trim(), 1210, 54),
        body(row.note?.trim() || `Merci pour ton année ${YEAR} avec nous.`, 1400, 50, 310),
      ]),
    );
  });
  return name;
}

/* ------------------------------------------------------------------ */
/* Mon année à moi                                                      */
/* ------------------------------------------------------------------ */

/** How often something happened, from its count over the year. Empty when it is too rare to say. */
function pace(count: number) {
  if (count >= 52) return `Soit ${formatNumber(count / 52)} par semaine, toute l'année.`;
  if (count >= 12) return `Soit ${formatNumber(count / 12)} par mois, toute l'année.`;
  return "";
}

const plural = (count: number, one: string, many: string) => (count > 1 ? many : one);

/** One person's year, told by themselves: what they read, watched, visited, and how much they moved. */
function buildSolo(v: FormValues, deck: Deck) {
  const name = str(v, "name") || "Moi";
  const books = toNumber(str(v, "books"));
  const films = toNumber(str(v, "films"));
  const workouts = toNumber(str(v, "workouts"));
  const sport = str(v, "sport");
  const trips = list(v, "trips", "place");
  const counts = list(v, "counts", "label").filter((row) => row.value?.trim());

  // Every photo is a numbered print: the person's own on the cover and the travel memory, a stock one on each of the four figures.
  const photos = STOCK.solo;
  let prints = 0;
  // What the year was made of, as a row of round icons under the sentences.
  const made = [books && "📚", films && "🎬", str(v, "series") && "📺", trips.length > 0 && "✈️", workouts && "💪", str(v, "song") && "🎧"].filter(Boolean) as string[];
  // Cards lean one way, then the other.
  const lean = () => deck.slides.length % 2 === 1;
  const word = str(v, "word");
  deck.add("solo/cover", opening("Mon année", String(YEAR), name, two(++prints), str(v, "photo"), word ? { label: "Mon mot", word } : null));

  if (books) {
    deck.add("solo/books", figure("Lecture", "J'ai lu", `${formatNumber(books)} ${plural(books, "livre", "livres")}`, "📚", photos.books, ++prints, pace(books)));
    deck.fact("books", plural(books, "livre lu", "livres lus"), formatNumber(books), "📚");
  }
  if (str(v, "bestBook")) deck.add("solo/book", poster("Coup de cœur", "Mon livre", "de l'année", str(v, "bestBook"), "📖", str(v, "bookNote"), lean()));

  if (films) {
    deck.add("solo/films", figure("Écrans", "J'ai regardé", `${formatNumber(films)} ${plural(films, "film", "films")}`, "🎬", photos.films, ++prints, pace(films)));
    deck.fact("films", plural(films, "film vu", "films vus"), formatNumber(films), "🎬");
  }
  if (str(v, "bestFilm")) deck.add("solo/film", poster("Coup de cœur", "Mon film", "de l'année", str(v, "bestFilm"), "🍿", str(v, "filmNote"), lean()));
  if (str(v, "series")) deck.add("solo/series", poster("Série", "La série que", "j'ai dévorée", str(v, "series"), "📺", "", lean()));

  if (trips.length === 1) {
    const when = trips[0].when?.trim();
    deck.add("solo/trips", figure(when ? `Voyage · ${when}` : "Voyage", "Mon voyage", trips[0].place.trim(), "✈️", photos.trips, ++prints, ""));
  } else if (trips.length >= 2) {
    const more = trips.length > 5 ? `Et ${trips.length - 5} de plus.` : "";
    const places = trips.map((row) => (row.when?.trim() ? `${row.place.trim()} · ${row.when.trim()}` : row.place.trim()));
    deck.add("solo/trips", roll("Voyages", "Mes voyages", `${trips.length} destinations`, places, photos.trips, more));
  }
  if (trips.length) deck.fact("trips", plural(trips.length, "destination", "destinations"), formatNumber(trips.length), "✈️");
  if (str(v, "tripMemory") || str(v, "tripPhoto")) {
    const told = str(v, "tripMemory");
    if (str(v, "tripPhoto")) deck.add("solo/trip", memory("Souvenir", "Mon plus", "beau voyage", str(v, "tripPhoto"), told, ++prints));
    else deck.add("solo/trip", note("Souvenir", "Mon plus", "beau voyage", told, "🌅", made));
  }

  if (workouts) {
    deck.add("solo/sport", figure(sport || "Sport", "J'ai bougé", `${formatNumber(workouts)} ${plural(workouts, "séance", "séances")}`, "💪", photos.sport, ++prints, pace(workouts)));
    deck.fact("workouts", plural(workouts, "séance de sport", "séances de sport"), formatNumber(workouts), "💪");
  }
  if (str(v, "record")) deck.add("solo/record", poster("Record", "Mon record", "de l'année", str(v, "record"), "🏆", "", lean()));

  counts.slice(0, 4).forEach((row, i) => {
    deck.add("solo/count", tally(`${YEAR} en chiffres`, row.title?.trim() || "Et aussi", shown(row.value), row.label.trim(), row.note?.trim() ?? ""));
    deck.fact(`count.${i}`, row.label.trim(), shown(row.value), "✨");
  });
  if (str(v, "song")) deck.add("solo/song", poster("Musique", "Ma chanson", "de l'année", str(v, "song"), "🎧", "", lean()));
  if (str(v, "proud")) deck.add("solo/proud", note("Fierté", "Ce que", "je retiens", str(v, "proud"), "✨", made));

  // The whole year on one slide, the one to share: only with two figures or more.
  const recap = [
    books && { value: formatNumber(books), label: plural(books, "livre", "livres") },
    films && { value: formatNumber(films), label: plural(films, "film", "films") },
    trips.length > 0 && { value: formatNumber(trips.length), label: plural(trips.length, "voyage", "voyages") },
    workouts && { value: formatNumber(workouts), label: plural(workouts, "séance de sport", "séances de sport") },
  ].filter(Boolean) as { value: string; label: string }[];
  if (recap.length >= 2) deck.add("solo/recap", tiles(name, `Mon ${YEAR}`, "en bref", recap));

  if (str(v, "wish")) deck.add("solo/wish", note(String(YEAR + 1), "Pour l'année", "prochaine", str(v, "wish"), "🎯", made));
  deck.add("solo/closing", farewell("C'était", `mon ${YEAR}`, `À ${YEAR + 1} !`, "🥂"));
  return name;
}

/* ------------------------------------------------------------------ */
/* Entry point                                                          */
/* ------------------------------------------------------------------ */

const BUILDERS: Record<ManualKind, (values: FormValues, deck: Deck) => string> = {
  custom: buildCustom,
  business: buildBusiness,
  couple_manual: buildCouple,
  organisation: buildOrganisation,
  solo: buildSolo,
};

export function generateManualWrap(input: { id: string; kind: ManualKind; values: FormValues; themeId?: string }): Wrap {
  const deck = new Deck();
  const title = BUILDERS[input.kind](input.values, deck);
  const now = new Date().toISOString();
  return {
    version: 1,
    id: input.id,
    type: input.kind,
    title: title.slice(0, 80),
    themeId: input.themeId ?? THEME_FOR_TYPE[input.kind],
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

/* ------------------------------------------------------------------ */
/* Forms                                                                */
/* ------------------------------------------------------------------ */

const emptyMonths = (): Row[] => Array.from({ length: 12 }, () => ({ value: "" }));

export const FORMS: Record<ManualKind, FormSpec> = {
  custom: {
    kind: "custom",
    title: "Votre Wrap sur mesure",
    intro: "Posez vos questions, donnez vos réponses. Chaque question devient une slide.",
    sections: [
      {
        title: "La couverture",
        fields: [
          { key: "title", kind: "text", label: "Titre", placeholder: "Les inséparables", required: true, maxLength: 40 },
          { key: "subtitle", kind: "text", label: "Sous-titre (facultatif)", placeholder: "Notre amitié en 2026", maxLength: 40 },
          { key: "photo", kind: "photo", label: "Photo de couverture (facultatif)" },
        ],
      },
      {
        title: "Vos questions",
        text: "Une réponse courte (un chiffre, un mot) s'affiche en très grand. Une réponse longue s'affiche sur une carte.",
        fields: [
          {
            key: "cards",
            kind: "list",
            label: "Questions",
            max: 20,
            addLabel: "Ajouter une question",
            columns: [
              { key: "question", kind: "text", label: "Question ou titre", placeholder: "Notre meilleur souvenir" },
              { key: "answer", kind: "text", label: "Réponse", placeholder: "Le voyage à Ouidah" },
              { key: "detail", kind: "textarea", label: "Une phrase en plus (facultatif)", placeholder: "On en rit encore." },
              { key: "photo", kind: "photo", label: "Photo" },
            ],
            suggestions: [
              { question: "Notre meilleur souvenir" },
              { question: "Fous rires cette année" },
              { question: "La chanson de l'année" },
              { question: "Le voyage de l'année" },
              { question: "Notre résolution 2027" },
            ],
          },
        ],
      },
      { title: "Le mot de la fin", fields: [{ key: "closing", kind: "textarea", label: "Dernière slide (facultatif)", placeholder: "Merci pour cette année. On recommence ?", maxLength: 160 }] },
    ],
    sample: {
      title: "Les inséparables",
      subtitle: "Notre amitié en 2026",
      photo: photoUrl("photo-1529156069898-49953e39b3ac"),
      cards: [
        { question: "Fous rires cette année", answer: "1 204", detail: "Environ. On a arrêté de compter en mars." },
        { question: "Le voyage de l'année", answer: "Grand-Popo, en août", detail: "Trois jours, zéro réseau, que du bonheur.", photo: photoUrl("photo-1511632765486-a01980e01a18") },
        { question: "La phrase de l'année", answer: "« On dit 5 minutes, on arrive dans 1 heure »", detail: "Signé : toujours la même." },
        { question: "Soirées ensemble", answer: "47", detail: "Et pas une seule de trop." },
        { question: "Notre résolution 2027", answer: "Partir enfin à Dakar", detail: "" },
      ],
      closing: "Merci pour cette année. On recommence ?",
    },
  },

  business: {
    kind: "business",
    title: "Le bilan de votre entreprise",
    intro: "Remerciez vos clients avec vos chiffres de l'année. Remplissez ce que vous avez : les cases vides sont ignorées.",
    sections: [
      {
        title: "Votre entreprise",
        fields: [
          { key: "name", kind: "text", label: "Nom", placeholder: "Chez Mariam", required: true, maxLength: 40 },
          { key: "tagline", kind: "text", label: "Activité ou slogan (facultatif)", placeholder: "Mode wax à Cotonou", maxLength: 40 },
          { key: "photo", kind: "photo", label: "Logo ou photo (facultatif)" },
        ],
      },
      {
        title: "Vos chiffres",
        fields: [
          { key: "clients", kind: "number", label: "Clients servis", placeholder: "1284" },
          { key: "orders", kind: "number", label: "Commandes ou ventes", placeholder: "3912" },
          { key: "team", kind: "number", label: "Personnes dans l'équipe", placeholder: "6" },
        ],
      },
      {
        title: "Vos produits",
        fields: [
          { key: "bestSeller", kind: "text", label: "Votre best-seller", placeholder: "La robe Awa", maxLength: 60 },
          { key: "bestSellerCount", kind: "number", label: "Nombre de ventes du best-seller", placeholder: "412" },
          {
            key: "products",
            kind: "list",
            label: "Top produits (facultatif)",
            max: 5,
            addLabel: "Ajouter un produit",
            columns: [
              { key: "name", kind: "text", label: "Produit", placeholder: "Ensemble bogolan" },
              { key: "sales", kind: "number", label: "Ventes", placeholder: "280" },
            ],
          },
        ],
      },
      {
        title: "Mois par mois",
        fields: [{ key: "months", kind: "months", label: "Ventes par mois (facultatif)", hint: "Astuce : copiez 12 cases d'un tableur et collez-les dans « Janv. »." }],
      },
      {
        title: "Vos mots",
        fields: [
          { key: "thanks", kind: "textarea", label: "Message de remerciement", placeholder: "Merci de nous avoir fait confiance cette année.", maxLength: 200 },
          { key: "teaser", kind: "text", label: "Une annonce pour 2027 (facultatif)", placeholder: "Une deuxième boutique à Calavi", maxLength: 80 },
        ],
      },
    ],
    sample: {
      name: "Chez Mariam",
      tagline: "Mode wax à Cotonou",
      photo: photoUrl("photo-1531123897727-8f129e1688ce"),
      clients: "1284",
      orders: "3912",
      team: "6",
      bestSeller: "La robe Awa",
      bestSellerCount: "412",
      products: [
        { name: "Robe Awa", sales: "412" },
        { name: "Ensemble bogolan", sales: "280" },
        { name: "Chemise Koffi", sales: "233" },
        { name: "Sac en wax", sales: "190" },
        { name: "Foulard", sales: "154" },
      ],
      months: [180, 210, 260, 240, 300, 280, 310, 420, 290, 330, 410, 682].map((n) => ({ value: String(n) })),
      thanks: "Merci de nous avoir fait confiance. Chaque commande nous a fait grandir.",
      teaser: "Une deuxième boutique à Calavi",
    },
  },

  couple_manual: {
    kind: "couple_manual",
    title: "Notre 2026",
    intro: "Pas besoin de WhatsApp : racontez votre année à deux avec vos dates, vos chiffres et vos photos.",
    sections: [
      {
        title: "Vous deux",
        fields: [
          { key: "nameA", kind: "text", label: "Prénom", placeholder: "Aïcha", required: true, maxLength: 20 },
          { key: "nameB", kind: "text", label: "Prénom", placeholder: "Rodrigue", required: true, maxLength: 20 },
          { key: "since", kind: "date", label: "Ensemble depuis le (facultatif)" },
          { key: "photo", kind: "photo", label: "Une photo de vous deux (facultatif)" },
        ],
      },
      {
        title: "Votre année en chiffres",
        text: "Un chiffre par slide. Par exemple : 14 restaurants, 3 voyages, 52 films.",
        fields: [
          {
            key: "counts",
            kind: "list",
            label: "Chiffres",
            max: 5,
            addLabel: "Ajouter un chiffre",
            columns: [
              { key: "value", kind: "text", label: "Chiffre", placeholder: "14" },
              { key: "label", kind: "text", label: "Quoi ?", placeholder: "restaurants" },
              { key: "note", kind: "text", label: "Une phrase (facultatif)", placeholder: "Et toujours le même plat." },
            ],
            suggestions: [{ label: "restaurants" }, { label: "voyages" }, { label: "films regardés" }, { label: "disputes vite oubliées" }],
          },
        ],
      },
      {
        title: "Vos souvenirs",
        fields: [
          { key: "memory", kind: "textarea", label: "Votre plus beau souvenir", placeholder: "Le coucher de soleil à Grand-Popo.", maxLength: 180 },
          { key: "memoryPhoto", kind: "photo", label: "Photo du souvenir (facultatif)" },
          { key: "place", kind: "text", label: "Votre endroit", placeholder: "La plage de Fidjrossè", maxLength: 60 },
          { key: "song", kind: "text", label: "Votre chanson", placeholder: "Calm Down, Rema", maxLength: 60 },
          {
            key: "moments",
            kind: "list",
            label: "Vos meilleurs moments (facultatif)",
            max: 5,
            addLabel: "Ajouter un moment",
            columns: [{ key: "text", kind: "text", label: "Moment", placeholder: "Le mariage de Sènan" }],
          },
          { key: "wish", kind: "textarea", label: "Un souhait pour 2027", placeholder: "Notre premier appartement.", maxLength: 160 },
        ],
      },
    ],
    sample: {
      nameA: "Aïcha",
      nameB: "Rodrigue",
      since: "2021-08-14",
      photo: photoUrl("photo-1516589178581-6cd7833ae3b2"),
      counts: [
        { value: "14", label: "restaurants", note: "Et toujours le même plat pour Rodrigue." },
        { value: "3", label: "voyages", note: "Ouidah, Lomé, Grand-Popo." },
        { value: "52", label: "films regardés", note: "Dont 40 où Aïcha s'est endormie." },
      ],
      memory: "Le coucher de soleil à Grand-Popo, le soir de notre anniversaire.",
      memoryPhoto: photoUrl("photo-1522673607200-164d1b6ce486"),
      place: "La plage de Fidjrossè",
      song: "Calm Down, Rema",
      moments: [{ text: "Le mariage de Sènan" }, { text: "La surprise d'anniversaire" }, { text: "Le road trip à Lomé" }, { text: "Notre premier Noël chez nous" }],
      wish: "Notre premier appartement, et beaucoup de dimanches tranquilles.",
    },
  },

  organisation: {
    kind: "organisation",
    title: "L'année de votre organisation",
    intro: "Église, école, association, club : le bilan de la communauté, et une carte à offrir à chaque membre.",
    sections: [
      {
        title: "Votre organisation",
        fields: [
          { key: "name", kind: "text", label: "Nom", placeholder: "Chorale Les Étoiles", required: true, maxLength: 40 },
          { key: "kind", kind: "text", label: "Type (facultatif)", placeholder: "Association", maxLength: 30 },
          { key: "photo", kind: "photo", label: "Logo ou photo de groupe (facultatif)" },
        ],
      },
      {
        title: "Votre année",
        fields: [
          { key: "members", kind: "number", label: "Nombre de membres", placeholder: "86" },
          { key: "events", kind: "number", label: "Événements ou rencontres", placeholder: "24" },
          { key: "event", kind: "text", label: "Le temps fort de l'année", placeholder: "Le concert de Noël", maxLength: 60 },
          { key: "attendance", kind: "number", label: "Personnes présentes ce jour-là", placeholder: "1200" },
          { key: "funds", kind: "number", label: "Fonds réunis, en FCFA (facultatif)", placeholder: "2450000" },
          { key: "fundsUse", kind: "text", label: "À quoi ont-ils servi ? (facultatif)", placeholder: "De quoi rénover la salle de répétition.", maxLength: 100 },
        ],
      },
      {
        title: "Chiffres et temps forts",
        fields: [
          {
            key: "figures",
            kind: "list",
            label: "Autres chiffres (facultatif)",
            max: 5,
            addLabel: "Ajouter un chiffre",
            columns: [
              { key: "value", kind: "text", label: "Chiffre", placeholder: "12" },
              { key: "label", kind: "text", label: "Quoi ?", placeholder: "nouveaux membres" },
            ],
          },
          {
            key: "highlights",
            kind: "list",
            label: "Ce qu'on retient (facultatif)",
            max: 5,
            addLabel: "Ajouter un temps fort",
            columns: [{ key: "text", kind: "text", label: "Temps fort", placeholder: "La sortie à Ganvié" }],
          },
          { key: "thanks", kind: "textarea", label: "Message aux membres", placeholder: "Merci pour votre engagement toute l'année.", maxLength: 200 },
        ],
      },
      {
        title: "Une carte par membre",
        text: "Chaque personne ajoutée ici reçoit sa propre slide, à exporter et à lui envoyer.",
        fields: [
          {
            key: "people",
            kind: "list",
            label: "Membres (facultatif)",
            max: 20,
            addLabel: "Ajouter un membre",
            columns: [
              { key: "name", kind: "text", label: "Prénom", placeholder: "Fifamè" },
              { key: "role", kind: "text", label: "Rôle ou titre", placeholder: "Soprano, 3 ans parmi nous" },
              { key: "note", kind: "text", label: "Un mot pour cette personne", placeholder: "Toujours la première arrivée." },
              { key: "photo", kind: "photo", label: "Photo" },
            ],
          },
        ],
      },
    ],
    sample: {
      name: "Chorale Les Étoiles",
      kind: "Association",
      photo: photoUrl("photo-1529156069898-49953e39b3ac"),
      members: "86",
      events: "24",
      event: "Le concert de Noël",
      attendance: "1200",
      funds: "2450000",
      fundsUse: "De quoi rénover la salle de répétition.",
      figures: [
        { value: "12", label: "nouveaux membres" },
        { value: "48", label: "répétitions" },
        { value: "5", label: "villes visitées" },
      ],
      highlights: [{ text: "La sortie à Ganvié" }, { text: "Le concert de Noël" }, { text: "La journée des familles" }],
      thanks: "Merci pour votre engagement, votre temps et vos voix toute l'année.",
      people: [
        { name: "Fifamè", role: "Soprano, 3 ans parmi nous", note: "Toujours la première arrivée.", photo: photoUrl("photo-1494790108377-be9c29b29330") },
        { name: "Bio", role: "Chef de chœur", note: "Merci pour ta patience et ton oreille.", photo: photoUrl("photo-1507003211169-0a1dd7228f2d") },
      ],
    },
  },

  solo: {
    kind: "solo",
    title: "Votre année à vous",
    intro: "Vos livres, vos films, vos voyages, votre sport. Remplissez ce que vous voulez : les cases vides sont ignorées.",
    sections: [
      {
        title: "Vous",
        fields: [
          { key: "name", kind: "text", label: "Prénom ou surnom", placeholder: "Inès", required: true, maxLength: 30 },
          { key: "word", kind: "text", label: "Votre année en un mot (facultatif)", placeholder: "Recommencer", maxLength: 30 },
          { key: "photo", kind: "photo", label: "Une photo de vous (facultatif)" },
        ],
      },
      {
        title: "Livres",
        fields: [
          { key: "books", kind: "number", label: "Livres lus", placeholder: "12" },
          { key: "bestBook", kind: "text", label: "Votre livre de l'année", placeholder: "Les Impatientes, Djaïli Amadou Amal", maxLength: 80 },
          { key: "bookNote", kind: "text", label: "Une phrase sur ce livre (facultatif)", placeholder: "Lu en deux nuits.", maxLength: 100 },
        ],
      },
      {
        title: "Films et séries",
        fields: [
          { key: "films", kind: "number", label: "Films vus", placeholder: "34" },
          { key: "bestFilm", kind: "text", label: "Votre film de l'année", placeholder: "Dahomey, Mati Diop", maxLength: 80 },
          { key: "filmNote", kind: "text", label: "Une phrase sur ce film (facultatif)", placeholder: "Vu deux fois au cinéma.", maxLength: 100 },
          { key: "series", kind: "text", label: "La série que vous avez dévorée", placeholder: "Blood & Water", maxLength: 60 },
        ],
      },
      {
        title: "Voyages",
        fields: [
          {
            key: "trips",
            kind: "list",
            label: "Vos destinations",
            hint: "Une ville, un pays, un week-end : tout compte.",
            max: 8,
            addLabel: "Ajouter une destination",
            columns: [
              { key: "place", kind: "text", label: "Où ?", placeholder: "Grand-Popo" },
              { key: "when", kind: "text", label: "Quand ? (facultatif)", placeholder: "août" },
            ],
          },
          { key: "tripMemory", kind: "textarea", label: "Votre plus beau souvenir de voyage", placeholder: "Le lever du soleil sur la lagune.", maxLength: 180 },
          { key: "tripPhoto", kind: "photo", label: "Photo de ce voyage (facultatif)" },
        ],
      },
      {
        title: "Sport",
        fields: [
          { key: "workouts", kind: "number", label: "Séances de sport", placeholder: "96" },
          { key: "sport", kind: "text", label: "Quel sport ? (facultatif)", placeholder: "Salle de sport", maxLength: 30 },
          { key: "record", kind: "text", label: "Votre record de l'année", placeholder: "10 km en 58 minutes", maxLength: 80 },
        ],
      },
      {
        title: "Et aussi",
        text: "Tout ce qui a compté et qui n'entre pas dans une case.",
        fields: [
          {
            key: "counts",
            kind: "list",
            label: "D'autres chiffres (facultatif)",
            max: 4,
            addLabel: "Ajouter un chiffre",
            columns: [
              { key: "value", kind: "text", label: "Chiffre", placeholder: "7" },
              { key: "label", kind: "text", label: "Quoi ?", placeholder: "concerts" },
              { key: "note", kind: "text", label: "Une phrase (facultatif)", placeholder: "Dont un sous la pluie." },
            ],
            suggestions: [{ label: "concerts" }, { label: "nouveaux restaurants" }, { label: "plats cuisinés pour la première fois" }, { label: "siestes assumées" }],
          },
          { key: "song", kind: "text", label: "Votre chanson de l'année", placeholder: "Calm Down, Rema", maxLength: 60 },
          { key: "proud", kind: "textarea", label: "Ce que vous retenez de cette année", placeholder: "J'ai enfin osé changer de travail.", maxLength: 180 },
          { key: "wish", kind: "textarea", label: "Un souhait pour 2027", placeholder: "Courir un semi-marathon.", maxLength: 160 },
        ],
      },
    ],
    sample: {
      name: "Inès",
      word: "Recommencer",
      photo: photoUrl("photo-1494790108377-be9c29b29330"),
      books: "12",
      bestBook: "Les Impatientes, Djaïli Amadou Amal",
      bookNote: "Lu en deux nuits, relu en novembre.",
      films: "34",
      bestFilm: "Dahomey, Mati Diop",
      filmNote: "Vu deux fois au cinéma.",
      series: "Blood & Water",
      trips: [
        { place: "Grand-Popo", when: "février" },
        { place: "Lomé", when: "avril" },
        { place: "Abidjan", when: "août" },
        { place: "Natitingou", when: "décembre" },
      ],
      tripMemory: "Le lever du soleil sur la lagune, à Grand-Popo.",
      tripPhoto: photoUrl("photo-1511632765486-a01980e01a18"),
      workouts: "96",
      sport: "Salle de sport",
      record: "10 km en 58 minutes",
      counts: [{ value: "7", label: "concerts", note: "Dont un sous la pluie." }],
      song: "Calm Down, Rema",
      proud: "J'ai enfin osé changer de travail.",
      wish: "Courir un semi-marathon.",
    },
  },
};

export function emptyValues(spec: FormSpec): FormValues {
  const values: FormValues = {};
  for (const section of spec.sections) {
    for (const field of section.fields) {
      if (field.kind === "months") values[field.key] = emptyMonths();
      else if (field.kind === "list") values[field.key] = [Object.fromEntries(field.columns.map((c) => [c.key, ""]))];
      else values[field.key] = "";
    }
  }
  return values;
}

/** The example without its stock photos, to pre-fill a form. */
export function exampleValues(spec: FormSpec): FormValues {
  const values = emptyValues(spec);
  for (const [key, value] of Object.entries(spec.sample)) {
    if (typeof value === "string") values[key] = value.startsWith("https://images.unsplash.com") ? "" : value;
    else values[key] = value.map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => k !== "photo")));
  }
  return values;
}

export const MONTH_LABELS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
