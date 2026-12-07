import type { BackgroundPattern, ColorValue, FontKey, FontValue, WrapType } from "./types";

export type Swatch = {
  bg: string;
  ink: string;
  accent: string;
  accentInk: string;
  card: string;
  cardInk: string;
};

export type Theme = {
  id: string;
  name: string;
  /** One line shown in the theme picker. */
  hint: string;
  /**
   * "chat" draws message bubbles, a chat header and an input bar (the WhatsApp
   * style); "code" draws a window title bar (the GitHub styles).
   */
  look: "flat" | "chat" | "code";
  /** The signature at the foot is drawn over the slide, on a pill: for styles whose shapes run off the bottom edge. */
  markOnTop?: boolean;
  fonts: { display: FontKey; body: FontKey };
  /** Headlines in capitals. */
  uppercase: boolean;
  /** Slides cycle through these color sets. */
  swatches: Swatch[];
  /** Extra colors for charts and the color picker. */
  palette: [string, string, string, string];
  pattern: BackgroundPattern;
  stickers: string[];
};

const sw = (bg: string, ink: string, accent: string, accentInk: string, card: string, cardInk: string): Swatch => ({ bg, ink, accent, accentInk, card, cardInk });

export const THEMES: Theme[] = [
  {
    id: "whatsapp",
    name: "WhatsApp",
    hint: "Bulles, coches bleues, fond de discussion",
    look: "chat",
    fonts: { display: "outfit", body: "inter" },
    uppercase: false,
    swatches: [
      sw("#EFEAE2", "#111B21", "#D9FDD3", "#111B21", "#FFFFFF", "#111B21"),
      sw("#25D366", "#0A2E1D", "#D9FDD3", "#111B21", "#FFFFFF", "#111B21"),
      sw("#0B141A", "#E9EDEF", "#005C4B", "#E9EDEF", "#202C33", "#E9EDEF"),
      sw("#075E54", "#FFFFFF", "#D9FDD3", "#111B21", "#FFFFFF", "#111B21"),
    ],
    palette: ["#25D366", "#53BDEB", "#FFD279", "#FF7A90"],
    pattern: "chat",
    stickers: ["ticks", "bubble", "heart", "emoji:😂", "emoji:🙏", "emoji:🎙️"],
  },
  {
    id: "github",
    name: "GitHub",
    hint: "Fond sombre, carrés verts, police de code",
    look: "code",
    fonts: { display: "mono", body: "inter" },
    uppercase: false,
    swatches: [
      sw("#0D1117", "#E6EDF3", "#39D353", "#04260F", "#161B22", "#E6EDF3"),
      sw("#238636", "#FFFFFF", "#FFFFFF", "#116329", "#0D1117", "#E6EDF3"),
      sw("#161B22", "#E6EDF3", "#A371F7", "#12082B", "#0D1117", "#E6EDF3"),
      sw("#F6F8FA", "#1F2328", "#1F883D", "#FFFFFF", "#FFFFFF", "#1F2328"),
    ],
    palette: ["#39D353", "#A371F7", "#58A6FF", "#F78166"],
    pattern: "cells",
    stickers: ["sparkle", "star", "emoji:🔥", "emoji:☕", "emoji:🐛", "emoji:🚀"],
  },
  {
    id: "cyborg",
    name: "Cyborg",
    hint: "Violet et cyan, l'ère de l'IA",
    look: "code",
    fonts: { display: "mono", body: "inter" },
    uppercase: false,
    swatches: [
      sw("#0E0B1F", "#F1EEFF", "#B388FF", "#170B36", "#1B1638", "#F1EEFF"),
      sw("#6D28D9", "#FFFFFF", "#22D3EE", "#06202B", "#170B36", "#F1EEFF"),
      sw("#06202B", "#E6FBFF", "#22D3EE", "#06202B", "#0B3140", "#E6FBFF"),
      sw("#F1EEFF", "#170B36", "#6D28D9", "#FFFFFF", "#FFFFFF", "#170B36"),
    ],
    palette: ["#B388FF", "#22D3EE", "#FF6AD5", "#D6FF3C"],
    pattern: "cells",
    stickers: ["emoji:🤖", "sparkle", "emoji:⚡", "emoji:🧠", "star", "emoji:✨"],
  },
  {
    id: "studio",
    name: "Studio",
    hint: "Formes rondes, rose et citron vert",
    look: "flat",
    fonts: { display: "outfit", body: "outfit" },
    uppercase: false,
    swatches: [
      sw("#C72C98", "#FFFFFF", "#FF9BE9", "#5B1049", "#FF9BE9", "#5B1049"),
      sw("#B9E501", "#0B5A3A", "#F2F2E7", "#0E9F5F", "#F2F2E7", "#0E9F5F"),
      sw("#8E3FB5", "#FFFFFF", "#FF9BE9", "#4A1466", "#FF9BE9", "#4A1466"),
      sw("#F4F0E6", "#351447", "#C72C98", "#FFFFFF", "#FFFFFF", "#351447"),
    ],
    palette: ["#FF9BE9", "#B9E501", "#0E9F5F", "#D494FF"],
    pattern: "waves",
    stickers: ["flower", "eyes", "heart", "sparkle", "squiggle", "star"],
  },
  {
    id: "vitrine",
    name: "Vitrine",
    hint: "Noir, blanc, gros chiffres",
    look: "flat",
    fonts: { display: "unbounded", body: "inter" },
    uppercase: true,
    swatches: [
      sw("#0B0B0B", "#FFFFFF", "#23C16B", "#0B0B0B", "#1E1E1E", "#FFFFFF"),
      sw("#FFFFFF", "#0B0B0B", "#0B0B0B", "#FFFFFF", "#F0F0F0", "#0B0B0B"),
      sw("#FF6A3D", "#0B0B0B", "#0B0B0B", "#FFFFFF", "#FFFFFF", "#0B0B0B"),
      sw("#A78BFA", "#0B0B0B", "#0B0B0B", "#FFFFFF", "#FFFFFF", "#0B0B0B"),
      sw("#1E7BFF", "#0B0B0B", "#FFFFFF", "#0B0B0B", "#FFFFFF", "#0B0B0B"),
    ],
    palette: ["#23C16B", "#FF6A3D", "#A78BFA", "#1E7BFF"],
    pattern: "none",
    stickers: ["eyes", "star", "bolt", "sparkle", "burst", "heart"],
  },
  {
    id: "parquet",
    name: "Parquet",
    hint: "Orange ballon, noir, lettres de maillot",
    look: "flat",
    fonts: { display: "anton", body: "inter" },
    uppercase: true,
    swatches: [
      sw("#111111", "#FFFFFF", "#FF7A1A", "#111111", "#FFFFFF", "#111111"),
      sw("#FF7A1A", "#111111", "#111111", "#FFFFFF", "#FFFFFF", "#111111"),
      sw("#F3E9DA", "#111111", "#FF7A1A", "#111111", "#111111", "#FFFFFF"),
      sw("#1F3FA8", "#FFFFFF", "#FFC531", "#111111", "#FFFFFF", "#111111"),
    ],
    palette: ["#FF7A1A", "#FFC531", "#1F3FA8", "#111111"],
    pattern: "lines",
    stickers: ["emoji:🏀", "emoji:🔥", "emoji:🏆", "star", "bolt", "eyes"],
  },
  {
    id: "album",
    name: "Album",
    hint: "Pastels, photos encadrées, étiquettes",
    look: "flat",
    fonts: { display: "anton", body: "outfit" },
    uppercase: true,
    swatches: [
      sw("#FFD3E4", "#1A1A1A", "#1A1A1A", "#FFD3E4", "#FFF8EE", "#1A1A1A"),
      sw("#B9F2C8", "#1A1A1A", "#FF5C39", "#FFFFFF", "#FFF8EE", "#1A1A1A"),
      sw("#FFE27A", "#1A1A1A", "#7C5CFF", "#FFFFFF", "#FFF8EE", "#1A1A1A"),
      sw("#C9B8FF", "#1A1A1A", "#1A1A1A", "#C9B8FF", "#FFF8EE", "#1A1A1A"),
      sw("#FF6B4A", "#1A1A1A", "#FFF8EE", "#1A1A1A", "#FFF8EE", "#1A1A1A"),
    ],
    palette: ["#FF6B4A", "#7C5CFF", "#22B573", "#FFC93C"],
    pattern: "none",
    stickers: ["heart", "flower", "star", "eyes", "sparkle", "squiggle"],
  },
  {
    id: "communaute",
    name: "Communauté",
    hint: "Couleurs franches, lettres rondes",
    look: "flat",
    fonts: { display: "fredoka", body: "fredoka" },
    uppercase: false,
    swatches: [
      sw("#F47B20", "#FFFFFF", "#FFFFFF", "#D85C0A", "#FFFFFF", "#3B2A1A"),
      sw("#F283B6", "#FFFFFF", "#F4581F", "#FFFFFF", "#FFFFFF", "#4A1531"),
      sw("#3F9B56", "#FFFFFF", "#FFD23F", "#1E4D2B", "#FFFFFF", "#1E4D2B"),
      sw("#3B6FE0", "#FFFFFF", "#FFD23F", "#1B2F66", "#FFFFFF", "#1B2F66"),
      sw("#FFD23F", "#3B2A1A", "#F47B20", "#FFFFFF", "#FFFFFF", "#3B2A1A"),
    ],
    palette: ["#F47B20", "#FFD23F", "#3F9B56", "#3B6FE0"],
    pattern: "blobs",
    stickers: ["eyes", "bubble", "bolt", "flower", "heart", "star"],
  },
  {
    id: "pop",
    name: "Pop",
    hint: "Violet, jaune, orange, menthe",
    look: "flat",
    fonts: { display: "outfit", body: "outfit" },
    uppercase: false,
    swatches: [
      sw("#A55EFF", "#14061F", "#14061F", "#FFFFFF", "#FFFFFF", "#14061F"),
      sw("#F4F046", "#14061F", "#14061F", "#F4F046", "#FFFFFF", "#14061F"),
      sw("#FF5A1F", "#14061F", "#14061F", "#FFFFFF", "#FFF4EC", "#14061F"),
      sw("#3DDC97", "#14061F", "#14061F", "#FFFFFF", "#FFFFFF", "#14061F"),
    ],
    palette: ["#A55EFF", "#F4F046", "#FF5A1F", "#3DDC97"],
    pattern: "none",
    stickers: ["star", "sparkle", "heart", "eyes", "burst", "squiggle"],
  },
  {
    id: "collage",
    name: "Collage",
    hint: "Lettres hautes, aplats vifs, photos penchées",
    look: "flat",
    fonts: { display: "antonio", body: "inter" },
    uppercase: true,
    swatches: [
      sw("#F2451E", "#FFFFFF", "#5C0F1F", "#FFFFFF", "#FFFFFF", "#111111"),
      sw("#C8F560", "#111111", "#111111", "#FFFFFF", "#FFFFFF", "#111111"),
      sw("#F3F2EE", "#111111", "#F2451E", "#FFFFFF", "#111111", "#FFFFFF"),
      sw("#B9B4F7", "#111111", "#111111", "#FFFFFF", "#FFFFFF", "#111111"),
      sw("#FF86C8", "#111111", "#111111", "#FFFFFF", "#FFFFFF", "#111111"),
    ],
    palette: ["#F2451E", "#C8F560", "#B9B4F7", "#FF86C8"],
    pattern: "none",
    stickers: ["burst", "star", "sparkle", "eyes", "heart", "squiggle"],
  },
  {
    id: "cartoon",
    name: "Cartoon",
    hint: "Grosses lettres, contours noirs, dessins",
    look: "flat",
    fonts: { display: "bowlby", body: "inter" },
    uppercase: false,
    swatches: [
      sw("#8483C5", "#F5EF3B", "#F7BCBC", "#111111", "#FFFFFF", "#111111"),
      sw("#F7CB6B", "#C4343F", "#F5EF3B", "#111111", "#FFFFFF", "#111111"),
      sw("#C9414B", "#F7BCBC", "#F7CB6B", "#111111", "#FFFFFF", "#111111"),
    ],
    palette: ["#F5EF3B", "#C9414B", "#8483C5", "#F7BCBC"],
    pattern: "none",
    stickers: ["emoji:🏀", "emoji:🔥", "emoji:🏆", "star", "bolt", "eyes"],
  },
  {
    id: "bureau",
    name: "Bureau",
    hint: "Fenêtres, alertes, ticket de caisse",
    look: "flat",
    fonts: { display: "unbounded", body: "mono" },
    uppercase: false,
    swatches: [
      sw("#CFC9FF", "#151334", "#4F3BFF", "#FFFFFF", "#FFFFFF", "#151334"),
      sw("#D7F27A", "#151334", "#151334", "#D7F27A", "#FFFFFF", "#151334"),
      sw("#FFB4A2", "#151334", "#FF5C39", "#FFFFFF", "#FFFFFF", "#151334"),
      sw("#A9E5CF", "#151334", "#151334", "#FFE14D", "#FFFFFF", "#151334"),
    ],
    palette: ["#4F3BFF", "#D7F27A", "#FF5C39", "#FFE14D"],
    pattern: "grid",
    stickers: ["emoji:🤖", "emoji:🔥", "emoji:💀", "emoji:🔑", "emoji:🚀", "sparkle"],
  },
  {
    id: "devfest",
    name: "DevFest",
    hint: "Affiches bleu, rouge, jaune, vert, et un badge",
    look: "flat",
    fonts: { display: "outfit", body: "onest" },
    uppercase: false,
    // Full-bleed core colours; the accent is the big round shape, the card the bubble and the bag.
    swatches: [
      sw("#4285F4", "#FFFFFF", "#F9AB00", "#1E1E1E", "#FFFFFF", "#1E1E1E"),
      sw("#EA4335", "#FFFFFF", "#FFE7A5", "#1E1E1E", "#FFFFFF", "#1E1E1E"),
      sw("#F9AB00", "#1E1E1E", "#EA4335", "#FFFFFF", "#FFFFFF", "#1E1E1E"),
      sw("#34A853", "#FFFFFF", "#C3ECF6", "#1E1E1E", "#FFFFFF", "#1E1E1E"),
      sw("#F0F0F0", "#1E1E1E", "#4285F4", "#FFFFFF", "#1E1E1E", "#FFFFFF"),
    ],
    palette: ["#4285F4", "#EA4335", "#F9AB00", "#34A853"],
    pattern: "none",
    stickers: ["emoji:🎤", "emoji:💻", "emoji:🎁", "emoji:☕", "emoji:🚀", "sparkle"],
  },
  {
    id: "enseigne",
    name: "Enseigne",
    hint: "Capitales serrées, couleurs vives, smileys",
    look: "flat",
    fonts: { display: "anton", body: "inter" },
    uppercase: true,
    swatches: [
      sw("#FFD60A", "#111111", "#FF8FC7", "#111111", "#FFFFFF", "#111111"),
      sw("#3B5BFF", "#C8F53C", "#F5EF3B", "#111111", "#FFFFFF", "#111111"),
      sw("#EE3A57", "#FFD60A", "#C8F53C", "#111111", "#FFFFFF", "#111111"),
      sw("#C8EC3F", "#111111", "#FF6F8F", "#111111", "#FFFFFF", "#111111"),
      sw("#0E90CC", "#FFFFFF", "#FF8A3D", "#111111", "#FFFFFF", "#111111"),
      sw("#DDB5F2", "#111111", "#C8F53C", "#111111", "#FFFFFF", "#111111"),
    ],
    palette: ["#FFD60A", "#3B5BFF", "#EE3A57", "#C8EC3F"],
    pattern: "none",
    stickers: ["smiley", "spike", "star", "heart", "burst", "eyes"],
  },
  {
    id: "rendezvous",
    name: "Rendez-vous",
    hint: "Crème et corail, pastilles penchées, formes douces",
    look: "flat",
    markOnTop: true,
    fonts: { display: "onest", body: "onest" },
    uppercase: false,
    swatches: [
      sw("#FFF8F1", "#161616", "#FF5A36", "#FFFFFF", "#FFFFFF", "#161616"),
      sw("#FBD9EC", "#161616", "#FF5A36", "#FFFFFF", "#FFFFFF", "#161616"),
      sw("#E6DCFB", "#161616", "#3D5BF5", "#FFFFFF", "#FFFFFF", "#161616"),
      sw("#FFF8F1", "#161616", "#161616", "#FFFFFF", "#FFFFFF", "#161616"),
    ],
    palette: ["#FF5A36", "#F7A3D2", "#3D5BF5", "#FFD54A"],
    pattern: "none",
    stickers: ["heart", "emoji:💌", "emoji:🔗", "sparkle", "emoji:🧩", "star"],
  },
  {
    id: "neon",
    name: "Néon",
    hint: "Nuit violette, lettres lumineuses, cartes en éventail",
    look: "flat",
    markOnTop: true,
    fonts: { display: "dosis", body: "inter" },
    uppercase: false,
    swatches: [
      sw("#14041F", "#E57CFF", "#A646EC", "#FFFFFF", "#2A0B3E", "#FFFFFF"),
      sw("#0F0318", "#F28DFF", "#8F3BE6", "#FFFFFF", "#25093A", "#FFFFFF"),
      sw("#1A0628", "#D36BFF", "#B44CF0", "#FFFFFF", "#300D47", "#FFFFFF"),
    ],
    palette: ["#B64DFF", "#FF5BD8", "#7B5CFF", "#FFB347"],
    pattern: "glow",
    stickers: ["emoji:💜", "emoji:😂", "emoji:🔥", "sparkle", "emoji:🎯", "star"],
  },
  {
    id: "noel",
    name: "Noël",
    hint: "Rouge, vert sapin, flocons",
    look: "flat",
    fonts: { display: "outfit", body: "outfit" },
    uppercase: false,
    swatches: [
      sw("#D7262E", "#FFF6E5", "#FFF6E5", "#D7262E", "#FFF6E5", "#2B0A0A"),
      sw("#1E7F4E", "#FFF6E5", "#FFC93C", "#2B0A0A", "#FFF6E5", "#2B0A0A"),
      sw("#FFF6E5", "#2B0A0A", "#D7262E", "#FFF6E5", "#FFFFFF", "#2B0A0A"),
    ],
    palette: ["#D7262E", "#1E7F4E", "#FFC93C", "#FFF6E5"],
    pattern: "snow",
    stickers: ["emoji:🎄", "emoji:🎁", "star", "sparkle", "emoji:⛄", "heart"],
  },
  {
    id: "nuit",
    name: "Nuit",
    hint: "Fonds sombres, néons",
    look: "flat",
    fonts: { display: "unbounded", body: "inter" },
    uppercase: true,
    swatches: [
      sw("#0F1033", "#FFFFFF", "#FF4FB8", "#0F1033", "#1E2160", "#FFFFFF"),
      sw("#1B0B3A", "#FFFFFF", "#47E5FF", "#1B0B3A", "#2E1663", "#FFFFFF"),
      sw("#061A2E", "#FFFFFF", "#D6FF3C", "#061A2E", "#0F3050", "#FFFFFF"),
    ],
    palette: ["#FF4FB8", "#47E5FF", "#D6FF3C", "#9B7BFF"],
    pattern: "grid",
    stickers: ["emoji:🌙", "star", "sparkle", "emoji:🪩", "burst", "heart"],
  },
  {
    id: "luxe",
    name: "Luxe",
    hint: "Noir et or, lettres à empattements",
    look: "flat",
    fonts: { display: "playfair", body: "inter" },
    uppercase: false,
    swatches: [
      sw("#0B0B0B", "#E8C872", "#E8C872", "#0B0B0B", "#1A1A1A", "#E8C872"),
      sw("#141210", "#F5EBD3", "#E8C872", "#141210", "#221E19", "#F5EBD3"),
    ],
    palette: ["#E8C872", "#F5EBD3", "#A88A3D", "#5C4A1E"],
    pattern: "rays",
    stickers: ["sparkle", "star", "emoji:🥂", "emoji:✨", "heart", "burst"],
  },
];

/** Each kind of wrap starts in the style that matches where its data comes from. */
export const THEME_FOR_TYPE: Record<WrapType, string> = {
  couple: "rendezvous",
  group: "whatsapp",
  custom: "studio",
  business: "enseigne",
  couple_manual: "album",
  organisation: "communaute",
  solo: "collage",
  github: "github",
  basket: "cartoon",
  vibe: "bureau",
  devfest: "devfest",
  quiz: "devfest",
};

export const DEFAULT_THEME_ID = "whatsapp";

export function getTheme(id: string) {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

/** A wrap's theme: its own (an event's colours) or one of the themes above. */
export function themeOf(wrap: { themeId: string; theme?: Theme }) {
  return wrap.theme && wrap.theme.id === wrap.themeId ? wrap.theme : getTheme(wrap.themeId);
}

export function swatchFor(theme: Theme, index: number) {
  return theme.swatches[((index % theme.swatches.length) + theme.swatches.length) % theme.swatches.length];
}

export function resolveColor(value: ColorValue | null | undefined, theme: Theme, swatchIndex: number): string {
  if (!value) return "transparent";
  if (!value.startsWith("$")) return value;
  const swatch = swatchFor(theme, swatchIndex);
  switch (value) {
    case "$bg":
      return swatch.bg;
    case "$ink":
      return swatch.ink;
    case "$accent":
      return swatch.accent;
    case "$accentInk":
      return swatch.accentInk;
    case "$card":
      return swatch.card;
    case "$cardInk":
      return swatch.cardInk;
    case "$c1":
      return theme.palette[0];
    case "$c2":
      return theme.palette[1];
    case "$c3":
      return theme.palette[2];
    case "$c4":
      return theme.palette[3];
    default:
      return swatch.ink;
  }
}

/** `heavy` is the weight used for headlines, `regular` for running text. */
export const FONTS: Record<FontKey, { label: string; cssVar: string; fallback: string; heavy: string; regular: string }> = {
  outfit: { label: "Outfit", cssVar: "--font-outfit", fallback: "system-ui, sans-serif", heavy: "800", regular: "500" },
  unbounded: { label: "Unbounded", cssVar: "--font-unbounded", fallback: "Arial Black, sans-serif", heavy: "900", regular: "500" },
  fredoka: { label: "Fredoka", cssVar: "--font-fredoka", fallback: "system-ui, sans-serif", heavy: "700", regular: "500" },
  inter: { label: "Inter", cssVar: "--font-inter", fallback: "system-ui, sans-serif", heavy: "800", regular: "500" },
  bricolage: { label: "Bricolage", cssVar: "--font-bricolage", fallback: "system-ui, sans-serif", heavy: "800", regular: "500" },
  anton: { label: "Anton", cssVar: "--font-anton", fallback: "Impact, sans-serif", heavy: "400", regular: "400" },
  archivo: { label: "Archivo Black", cssVar: "--font-archivo", fallback: "Arial Black, sans-serif", heavy: "400", regular: "400" },
  caveat: { label: "Caveat", cssVar: "--font-caveat", fallback: "cursive", heavy: "700", regular: "500" },
  playfair: { label: "Playfair", cssVar: "--font-playfair", fallback: "Georgia, serif", heavy: "900", regular: "700" },
  antonio: { label: "Antonio", cssVar: "--font-antonio", fallback: "Impact, sans-serif", heavy: "700", regular: "300" },
  bowlby: { label: "Bowlby One", cssVar: "--font-bowlby", fallback: "Arial Black, sans-serif", heavy: "400", regular: "400" },
  onest: { label: "Onest", cssVar: "--font-onest", fallback: "system-ui, sans-serif", heavy: "800", regular: "500" },
  dosis: { label: "Dosis", cssVar: "--font-dosis", fallback: "Arial Narrow, sans-serif", heavy: "800", regular: "600" },
  mono: { label: "JetBrains Mono", cssVar: "--font-jetbrains", fallback: "ui-monospace, Menlo, monospace", heavy: "800", regular: "500" },
};

export function resolveFont(value: FontValue, theme: Theme): FontKey {
  if (value === "$display") return theme.fonts.display;
  if (value === "$body") return theme.fonts.body;
  return value;
}

export const COLOR_TOKENS: { token: string; label: string }[] = [
  { token: "$ink", label: "Encre" },
  { token: "$bg", label: "Fond" },
  { token: "$accent", label: "Accent" },
  { token: "$accentInk", label: "Sur accent" },
  { token: "$card", label: "Carte" },
  { token: "$c1", label: "Couleur 1" },
  { token: "$c2", label: "Couleur 2" },
  { token: "$c3", label: "Couleur 3" },
  { token: "$c4", label: "Couleur 4" },
];

/** Weight of a text: headlines are heavy, running text regular, unless the element says otherwise. */
export function resolveWeight(value: FontValue, theme: Theme, weight?: "normal" | "bold") {
  const font = FONTS[resolveFont(value, theme)];
  if (weight) return weight === "bold" ? font.heavy : font.regular;
  return value === "$body" ? font.regular : font.heavy;
}
