import { getTheme, type Theme, THEME_FOR_TYPE, THEMES } from "./themes";
import type { Wrap, WrapType } from "./types";

/*
 * A style is a whole design: its own slide layouts and its own theme (colours
 * and fonts). A theme alone only recolours the slides of a style. A wrap type
 * with several styles lets its author pick one when creating it and switch
 * later in the editor; the others have their one style.
 */

export type WrapStyle = { id: string; name: string; hint: string; themeId: string };

const COUPLE: WrapStyle[] = [
  { id: "rendezvous", name: "Rendez-vous", hint: "Crème et corail, pastilles penchées, formes douces", themeId: "rendezvous" },
  { id: "neon", name: "Néon", hint: "Nuit violette, lettres lumineuses, cartes en éventail", themeId: "neon" },
  { id: "whatsapp", name: "WhatsApp", hint: "Bulles, coches bleues, fond de discussion", themeId: "whatsapp" },
];

export function stylesFor(type: WrapType): WrapStyle[] {
  if (type === "couple") return COUPLE;
  const theme = getTheme(THEME_FOR_TYPE[type]);
  return [{ id: theme.id, name: theme.name, hint: theme.hint, themeId: theme.id }];
}

export function defaultStyle(type: WrapType) {
  return stylesFor(type)[0];
}

/** The style a wrap's slides are laid out in. Couple wraps made before styles existed are WhatsApp ones. */
export function styleOf(wrap: Pick<Wrap, "type" | "style">) {
  if (wrap.style) return wrap.style;
  return wrap.type === "couple" ? "whatsapp" : defaultStyle(wrap.type).id;
}

export function findStyle(type: WrapType, id: string | undefined) {
  return stylesFor(type).find((style) => style.id === id) ?? defaultStyle(type);
}

/** The theme a wrap's style comes in: picking it again gives the slides back their own colours. */
export function ownThemeId(wrap: Pick<Wrap, "type" | "style">) {
  return findStyle(wrap.type, styleOf(wrap)).themeId;
}

/** The themes the editor offers: an event's own first, then the style's own, then the others. */
export function themeChoices(wrap: Pick<Wrap, "type" | "style" | "theme">): Theme[] {
  const own = getTheme(ownThemeId(wrap));
  return [...(wrap.theme ? [wrap.theme] : []), own, ...THEMES.filter((t) => t.id !== own.id)];
}
