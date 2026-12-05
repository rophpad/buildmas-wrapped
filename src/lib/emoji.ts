/*
 * Emojis on a slide are drawn from vector files (Twemoji, copied to
 * public/emoji), not from the device's emoji font: on iPhone and Mac that font
 * is a picture 160 px wide, soft as soon as an emoji is drawn larger.
 */

const JOINER = "\u200d";
const VARIATION = /\ufe0f/g;

const code = (text: string) => [...text].map((char) => char.codePointAt(0)!.toString(16)).join("-");

/**
 * The file names an emoji may have in the set, most likely first. A file is
 * named after the emoji's code points; the mark that asks for the colour
 * drawing (U+FE0F) is left out, except inside most joined emojis.
 */
export function emojiFiles(emoji: string): string[] {
  const bare = code(emoji.replace(VARIATION, ""));
  if (!bare) return [];
  const first = emoji.includes(JOINER) ? code(emoji) : bare;
  return first === bare ? [bare] : [first, bare];
}
