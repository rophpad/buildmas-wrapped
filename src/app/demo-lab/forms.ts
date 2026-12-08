import type { BasketValues } from "@/lib/wrap/basket";
import type { FormValues } from "@/lib/wrap/manual";
import type { VibeValues } from "@/lib/wrap/vibe";
import { COUPLE_NAMES, ME } from "./people";

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;

/** Mon année de vibe coding: the real repositories of the account, with made-up fates. */
export const VIBE: VibeValues = {
  name: ME.name,
  photo: ME.avatar,
  projects: [
    { name: "WrapCraft", pitch: "Ton année en stories, depuis WhatsApp et GitHub", status: "vivant", reason: "Les gens l'adorent", link: "wrapcraft.buildmas.xyz" },
    { name: "Pitchcam", pitch: "Des vidéos qui claquent, sans trac devant la caméra", status: "zombie", reason: "J'ai oublié de l'éteindre", link: "" },
    { name: "Managent", pitch: "Une passerelle MCP sécurisée pour tes outils d'IA", status: "pivot", reason: "Il a changé de nom trois fois", link: "" },
    { name: "Dashu", pitch: "Parle à ta base de données en langage naturel", status: "localhost", reason: "J'ai eu une meilleure idée", link: "" },
    { name: "DailyBread", pitch: "Commander son pain en ligne, livré chaud", status: "mort", reason: "Ça existait déjà (en mieux)", link: "" },
    { name: "Lenni", pitch: "Ton copilote de carrière, version IA", status: "mort", reason: "Plus de crédits d'IA", link: "" },
  ],
  answers: { projets: "trop", utilisateurs: "potes", cles: "possible", prompt: "refais", code: "casse", prod: "vendredi", domaines: "avant", revenus: "abo", facture: "loyer", soiree: "public" },
  started: "",
  domains: "",
};

/** Basketteur: a quiz, answered with one tap each. */
export const BASKET: BasketValues = {
  name: ME.name,
  team: "les Builders de Calavi",
  number: "10",
  photo: "",
  games: "27",
  best: "34",
  against: "Porto-Novo",
  answers: { poste: "meneur", tir: "trois", dunk: "presque", ballon: "passe", defense: "vole", lancers: "moitie", clutch: "tir", entrainement: "parfois", geste: "stepback", excuse: "echauffe" },
};

/** Mon année à moi. */
export const SOLO: FormValues = {
  name: ME.name,
  word: "Shipper",
  photo: ME.avatar,
  books: "9",
  bestBook: "The Bitcoin Standard, Saifedean Ammous",
  bookNote: "Lu en trois semaines, relu en novembre.",
  films: "27",
  bestFilm: "Dahomey, Mati Diop",
  filmNote: "Vu à Cotonou, dans une salle qui commentait tout.",
  series: "Silicon Valley",
  trips: [
    { place: "Ouidah", when: "février" },
    { place: "Lomé", when: "avril" },
    { place: "Accra", when: "août" },
    { place: "Natitingou", when: "décembre" },
  ],
  tripMemory: "Le coucher de soleil sur la route des esclaves, à Ouidah, sans parler pendant dix minutes.",
  tripPhoto: "/photos/solo-trips.jpg",
  workouts: "64",
  sport: "Course à pied",
  record: "5 km en 27 minutes",
  counts: [
    { value: "412", label: "cafés", note: "Dont la moitié après minuit." },
    { value: "62", label: "dépôts GitHub", note: "Un seul est vraiment fini." },
  ],
  song: "Rush, Ayra Starr",
  proud: "J'ai lancé un produit en deux jours, puis je l'ai fait vivre.",
  wish: "Un projet qui dure plus de trois mois.",
};

/** Sur mesure: WrapCraft's own story, from its git history. */
export const CUSTOM: FormValues = {
  title: "WrapCraft, les 48 premières heures",
  subtitle: "Le journal de bord d'un builder",
  photo: "",
  cards: [
    { question: "Premier commit", answer: "4 décembre 2026", detail: "Un jeudi soir, avec une seule idée : ton année en stories." },
    { question: "Commits en deux jours", answer: "20", detail: "Dont un qui s'appelle « Fix dead share links »." },
    { question: "Noms essayés", answer: "4", detail: "Wrap, Wrapper, WrapBuilder, puis WrapCraft. Le dernier est resté." },
    { question: "Types de Wrap", answer: "10", detail: "Couple, groupe, GitHub, basket, vibe coding, entreprise…" },
    { question: "Messages lus par l'IA", answer: "0", detail: "Tout est calculé sur le téléphone. Personne ne lit ta discussion." },
    { question: "Prix de départ", answer: "600 FCFA", detail: "Payable en Mobile Money. Pas de compte pour créer." },
  ],
  closing: "Merci d'avoir testé. À vous de jouer.",
};

/** Mon entreprise: Buildmas, with made-up but realistic figures. */
export const BUSINESS: FormValues = {
  name: "Buildmas",
  tagline: "Studio de produits IA, Cotonou",
  photo: "/photos/business-team.jpg",
  clients: "148",
  orders: "1980",
  team: "5",
  bestSeller: "Pack WrapCraft, 15 crédits",
  bestSellerCount: "604",
  products: [
    { name: "Pack WrapCraft, 15 crédits", sales: "604" },
    { name: "Pack WrapCraft, 5 crédits", sales: "497" },
    { name: "Site vitrine express", sales: "211" },
    { name: "Audit IA en 48 h", sales: "96" },
    { name: "Atelier vibe coding", sales: "58" },
  ],
  months: [70, 85, 98, 110, 126, 140, 150, 168, 185, 210, 290, 348].map((n) => ({ value: String(n) })),
  thanks: "Merci à nos clients, aux étudiants qui ont testé nos produits et aux builders qui nous ont fait confiance dès le premier jour.",
  teaser: "WrapCraft en anglais dès février",
};

/** Notre 2026: the couple of the WhatsApp chat, without WhatsApp (made up). */
export const COUPLE: FormValues = {
  nameA: COUPLE_NAMES.a,
  nameB: COUPLE_NAMES.b,
  since: "2022-02-14",
  photo: photo("photo-1516589178581-6cd7833ae3b2"),
  counts: [
    { value: "23", label: "restaurants", note: "Et toujours le même poisson braisé." },
    { value: "4", label: "voyages", note: "Ouidah, Lomé, Accra, Grand-Popo." },
    { value: "61", label: "films regardés", note: "Dont 38 où Arnaud a ouvert son ordinateur." },
  ],
  memory: "Le coucher de soleil à Grand-Popo, le soir de notre anniversaire.",
  memoryPhoto: photo("photo-1522673607200-164d1b6ce486"),
  place: "La plage de Fidjrossè",
  song: "Calm Down, Rema",
  moments: [{ text: "Le mariage de Sènan" }, { text: "La surprise d'anniversaire" }, { text: "Le road trip à Lomé" }, { text: "Notre premier Noël chez nous" }],
  wish: "Un dimanche entier sans ordinateur. Promis.",
};

/** Mon organisation: a community of developers (made up). */
export const ORGANISATION: FormValues = {
  name: "Builders Bénin",
  kind: "Communauté de développeurs",
  photo: photo("photo-1529156069898-49953e39b3ac"),
  members: "312",
  events: "18",
  event: "Le hackathon de décembre",
  attendance: "240",
  funds: "3200000",
  fundsUse: "Douze bourses pour des étudiants, et une connexion pour la salle.",
  figures: [
    { value: "46", label: "projets lancés" },
    { value: "9", label: "meetups" },
    { value: "5", label: "villes" },
  ],
  highlights: [{ text: "Le hackathon de décembre" }, { text: "Le premier meetup à Parakou" }, { text: "Douze bourses distribuées" }],
  thanks: "Merci à toutes celles et ceux qui ont construit avec nous, le week-end comme la nuit.",
  people: [
    { name: "Fifamè", role: "Organise tout depuis 2 ans", note: "Sans elle, rien n'aurait lieu.", photo: photo("photo-1494790108377-be9c29b29330") },
    { name: "Bio", role: "Mentor, 40 revues de code", note: "Merci pour ta patience et ton œil.", photo: photo("photo-1507003211169-0a1dd7228f2d") },
    { name: "Dossou", role: "Premier contributeur open source", note: "Sa première pull request a été acceptée en mars.", photo: "" },
  ],
};

/**
 * Marketing: one major AI milestone a year, 2019 → 2026, then a bet on 2027.
 * Checked against the news of the time (2026: a trend, not a model name).
 */
export const AI_TIMELINE: FormValues = {
  title: "8 ans d'IA en stories",
  subtitle: "De GPT-2 aux agents, 2019 → 2026",
  photo: "",
  cards: [
    { question: "2019", answer: "GPT-2", detail: "OpenAI juge son IA qui écrit des textes trop convaincante pour la publier d'un coup." },
    { question: "2020", answer: "GPT-3", detail: "175 milliards de paramètres. L'IA écrit, traduit et code à partir de quelques exemples." },
    { question: "2021", answer: "DALL·E", detail: "Une phrase suffit : l'IA dessine l'image. « Un fauteuil en forme d'avocat » devient culte." },
    { question: "2022", answer: "ChatGPT", detail: "Lancé le 30 novembre. Un million d'utilisateurs en cinq jours." },
    { question: "2023", answer: "GPT-4", detail: "L'IA comprend les images et réussit l'examen du barreau américain. Claude, Gemini et Llama entrent dans la course." },
    { question: "2024", answer: "2 prix Nobel", detail: "Physique pour les réseaux de neurones, chimie pour AlphaFold, qui prédit la forme des protéines." },
    { question: "2025", answer: "DeepSeek R1", detail: "Une IA chinoise en accès libre rivalise avec les meilleures pour bien moins cher. Nvidia perd 600 milliards de dollars en un jour." },
    { question: "2026", answer: "Agents IA", detail: "L'IA ne fait plus que répondre : elle agit. Des agents codent, cherchent et bouclent des tâches entières, seuls, pendant des heures." },
    { question: "2027, la suite", answer: "Des collègues IA ?", detail: "Notre pari : des équipes d'agents, des robots qui sortent des labos, et des découvertes signées par une IA." },
  ],
  closing: "Ton année aussi mérite son Wrap. Crée le tien sur WrapCraft.",
};
