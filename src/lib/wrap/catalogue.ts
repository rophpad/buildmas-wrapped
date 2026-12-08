import type { WrapType } from "./types";

export type CatalogueEntry = {
  type: WrapType;
  title: string;
  pitch: string;
  source: string;
  slides: string;
  /** Soft background + icon color, Tailwind classes. */
  tint: string;
  href: string;
};

/** The wraps anyone can make. Event wraps (DevFest…) are not here: they open from an organiser's link, see EVENT_WRAPS. */
export const CATALOGUE: CatalogueEntry[] = [
  {
    type: "couple",
    title: "Couple",
    pitch: "Qui écrit le plus, le premier « je t'aime », vos emojis… Votre année à deux.",
    source: "Discussion WhatsApp",
    slides: "10 à 15 slides",
    tint: "bg-pink text-ink",
    href: "/creer/whatsapp?type=couple",
  },
  {
    type: "group",
    title: "Groupe WhatsApp",
    pitch: "Famille, amis, promo : le classement des bavards et les Wrap Awards.",
    source: "Groupe WhatsApp",
    slides: "10 à 14 slides",
    tint: "bg-sun text-ink",
    href: "/creer/whatsapp?type=group",
  },
  {
    type: "github",
    title: "GitHub",
    pitch: "Votre année de code sans filtre : séries, commits de nuit, duel entre devs, et la part de l'IA.",
    source: "Nom d'utilisateur GitHub",
    slides: "8 à 14 slides",
    tint: "bg-ink text-white",
    href: "/creer/github",
  },
  {
    type: "basket",
    title: "Basketteur",
    pitch: "Dix questions, une minute : ton profil de joueur, tes notes sur 99 et ton excuse préférée.",
    source: "Quiz en 10 questions",
    slides: "13 à 15 slides",
    tint: "bg-brand-soft text-brand-deep",
    href: "/creer/basket",
  },
  {
    type: "vibe",
    title: "Mon année de vibe coding",
    pitch: "Tes projets faits avec l'IA, ceux qui vivent, ceux qui sont morts, tes clés leakées et ton ticket de caisse de l'année.",
    source: "Quiz en 10 questions",
    slides: "14 à 22 slides",
    tint: "bg-violet text-white",
    href: "/creer/vibe-coder",
  },
  {
    type: "solo",
    title: "Mon année à moi",
    pitch: "Vos livres, vos films, vos voyages, vos séances de sport : votre année, racontée par vous.",
    source: "Formulaire",
    slides: "6 à 16 slides",
    tint: "bg-violet text-white",
    href: "/creer/mon-annee",
  },
  {
    type: "custom",
    title: "Sur mesure",
    pitch: "Vos questions, vos réponses : une amitié, un voyage, une équipe, un bébé.",
    source: "Vos questions",
    slides: "1 slide par question",
    tint: "bg-mint text-ink",
    href: "/creer/sur-mesure",
  },
  {
    type: "business",
    title: "Mon entreprise",
    pitch: "« Merci pour 2026 » : vos clients, vos commandes, votre best-seller.",
    source: "Formulaire",
    slides: "8 à 10 slides",
    tint: "bg-violet text-ink",
    href: "/creer/entreprise",
  },
  {
    type: "couple_manual",
    title: "Notre 2026",
    pitch: "Sans WhatsApp : vos dates, vos photos, vos souvenirs.",
    source: "Formulaire",
    slides: "8 à 10 slides",
    tint: "bg-brand text-white",
    href: "/creer/notre-annee",
  },
  {
    type: "organisation",
    title: "Mon organisation",
    pitch: "Église, école, association : l'année de la communauté + une carte par membre.",
    source: "Formulaire + liste",
    slides: "8 à 10 slides + cartes",
    tint: "bg-sky text-ink",
    href: "/creer/organisation",
  },
];

/** Wraps made for events: only an organiser with a Pro pass can open them, through a link, for its public. */
export const EVENT_WRAPS: { type: WrapType; title: string }[] = [{ type: "devfest", title: "Mon DevFest" }];
