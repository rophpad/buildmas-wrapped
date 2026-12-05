/*
 * Counting words fast. A group chat of 400 000 messages holds millions of
 * words but only some tens of thousands of different ones. Each different word
 * is stored once and given a number; after that, counting is arithmetic on
 * numbers: no string is created and no text is hashed twice.
 */

let table: Uint8Array | null = null;

/** 1 for every character below U+10000 that is a letter. Built once, on first use. */
export function letterTable() {
  if (table) return table;
  table = new Uint8Array(0x10000);
  const letter = /\p{L}/u;
  for (let c = 0; c < 0x10000; c++) if (letter.test(String.fromCharCode(c))) table[c] = 1;
  return table;
}

/** What removing accents does to a character: nothing, drop it, or "not that simple"; any other value is the character it becomes. */
export const KEEP = 0;
export const DROP = 1;
export const COMPLEX = 2;

let folds: Uint16Array | null = null;

/**
 * For every character below U+10000, what "decompose, drop the accents, unify
 * the apostrophes" does to it when that can be told from the character alone.
 * Built once from the browser's own Unicode data, so "é" → "e" costs a table
 * read instead of a decomposition of the whole message.
 */
export function foldTable() {
  if (folds) return folds;
  folds = new Uint16Array(0x10000);
  const accent = (c: number) => c >= 0x300 && c <= 0x36f;
  // A character that never moves when a text is decomposed (combining marks are reordered).
  const steady = (s: string) => ("\u0301" + s).normalize("NFD") === "\u0301" + s && (s + "\u0334").normalize("NFD") === s + "\u0334";
  for (let c = 0; c < 0x10000; c++) {
    if (c >= 0xd800 && c <= 0xdfff) {
      // Half of a character beyond U+FFFF. Emojis (U+1F000 to U+1FBFF) have no accent; the rest is left to the full method.
      folds[c] = c >= 0xdc00 || (c >= 0xd83c && c <= 0xd83e) ? KEEP : COMPLEX;
      continue;
    }
    const s = String.fromCharCode(c);
    const parts = s.normalize("NFD");
    const result = parts.replace(/[\u0300-\u036f]/g, "").replace(/[\u2019\u2018`]/g, "'");
    if (result === "") folds[c] = DROP;
    else if (result.length === 1 && !accent(parts.charCodeAt(0)) && steady(parts[0])) folds[c] = result === s ? KEEP : result.charCodeAt(0);
    else folds[c] = COMPLEX;
  }
  return folds;
}

/** Start value and step of the word hash: `hash = wordHash(hash, character)` from WORD_HASH on. */
export const WORD_HASH = 0x811c9dc5 | 0;
export function wordHash(hash: number, character: number) {
  return Math.imul(hash ^ character, 0x01000193);
}

/** Every different word met, numbered from 0 in the order met. */
export class Lexicon {
  readonly words: string[] = [];
  private hashes: number[] = [];
  private slots = new Int32Array(1 << 12).fill(-1);
  /** The characters of every word end to end, and where each word starts: comparing never touches a string. */
  private chars = new Uint16Array(1 << 15);
  private starts: number[] = [];
  private used = 0;

  /**
   * The number of the word `text[start, end)`, known or new (new when it equals
   * the count of words before the call). `hash` is the word hash of those characters.
   */
  find(text: string, start: number, end: number, hash: number) {
    hash ^= hash >>> 15;
    const mask = this.slots.length - 1;
    const length = end - start;
    let slot = hash & mask;
    for (let id = this.slots[slot]; id >= 0; id = this.slots[(slot = (slot + 1) & mask)]) {
      if (this.hashes[id] !== hash) continue;
      if (this.words[id].length !== length) continue;
      const at = this.starts[id];
      let k = 0;
      while (k < length && this.chars[at + k] === text.charCodeAt(start + k)) k++;
      if (k === length) return id;
    }
    const id = this.words.length;
    this.words.push(text.slice(start, end));
    this.hashes.push(hash);
    if (this.used + length > this.chars.length) {
      const chars = new Uint16Array(Math.max(this.chars.length * 2, this.used + length));
      chars.set(this.chars);
      this.chars = chars;
    }
    this.starts.push(this.used);
    for (let k = 0; k < length; k++) this.chars[this.used++] = text.charCodeAt(start + k);
    this.slots[slot] = id;
    if (this.words.length * 2 > this.slots.length) this.grow();
    return id;
  }

  private grow() {
    const slots = new Int32Array(this.slots.length * 2).fill(-1);
    const mask = slots.length - 1;
    for (let id = 0; id < this.hashes.length; id++) {
      let slot = this.hashes[id] & mask;
      while (slots[slot] >= 0) slot = (slot + 1) & mask;
      slots[slot] = id;
    }
    this.slots = slots;
  }
}

/** How many times each number was added, remembering the order in which the numbers first came. */
export class Counter {
  readonly keys: number[] = [];
  readonly counts: number[] = [];
  private slots = new Int32Array(64).fill(-1);
  private shift = 32 - 6;

  add(key: number) {
    const mask = this.slots.length - 1;
    let slot = Math.imul(key, 0x9e3779b1) >>> this.shift;
    for (let at = this.slots[slot]; at >= 0; at = this.slots[(slot = (slot + 1) & mask)]) {
      if (this.keys[at] === key) {
        this.counts[at]++;
        return;
      }
    }
    this.slots[slot] = this.keys.length;
    this.keys.push(key);
    this.counts.push(1);
    if (this.keys.length * 2 > this.slots.length) this.grow();
  }

  private grow() {
    const slots = new Int32Array(this.slots.length * 2).fill(-1);
    const mask = slots.length - 1;
    this.shift--;
    for (let at = 0; at < this.keys.length; at++) {
      let slot = Math.imul(this.keys[at], 0x9e3779b1) >>> this.shift;
      while (slots[slot] >= 0) slot = (slot + 1) & mask;
      slots[slot] = at;
    }
    this.slots = slots;
  }
}
