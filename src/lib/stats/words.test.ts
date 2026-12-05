import { describe, expect, it } from "vitest";
import { normalize } from "./compute";
import { Counter, Lexicon, letterTable, WORD_HASH, wordHash } from "./words";

/** The plain method the fast ones must agree with. */
const reference = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’‘`]/g, "'");

function find(lexicon: Lexicon, text: string, start = 0, end = text.length) {
  let hash = WORD_HASH;
  for (let i = start; i < end; i++) hash = wordHash(hash, text.charCodeAt(i));
  return lexicon.find(text, start, end, hash);
}

describe("normalize", () => {
  it("agrees with the plain method on every character, alone and inside a word", () => {
    const wrong: string[] = [];
    const check = (text: string) => {
      if (normalize(text) !== reference(text)) wrong.push([...text].map((c) => c.codePointAt(0)!.toString(16)).join(" "));
    };
    for (let c = 0; c < 0x10000; c++) {
      const s = String.fromCharCode(c);
      check(s);
      check(`a${s}́b`);
      check(`̣${s}é`);
    }
    // Beyond U+FFFF: emojis, and scripts whose characters decompose or carry marks.
    for (const [from, to] of [[0x1f000, 0x1fbff], [0x11090, 0x110bf], [0x1d150, 0x1d1bf], [0x1e8d0, 0x1e95f], [0x2f800, 0x2f81f]]) {
      for (let c = from; c <= to; c++) {
        const s = String.fromCodePoint(c);
        check(s);
        check(`é${s}́e`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("agrees with the plain method on mixed texts", () => {
    for (const text of [
      "Bonjour mon Cœur, ça va ? JE T’AIME `très` fort",
      "été à la plage 😀👍🏾 İstanbul",
      "ạ́ ạ́ x֑́y がぎ 한국어",
      "` K Å ΌΣΟΣ ẞ ǅ",
      "\ud83d seul, 𝅗𝅥 note",
    ]) {
      expect(normalize(text)).toBe(reference(text));
    }
    expect(normalize("Bébé, JE T’AIME")).toBe("bebe, je t'aime");
  });
});

describe("letterTable", () => {
  it("knows letters from the rest", () => {
    const letters = letterTable();
    for (const c of "aZéœßяق字") expect(letters[c.charCodeAt(0)]).toBe(1);
    for (const c of " 5'’-_.́‍😀") expect(letters[c.charCodeAt(0)]).toBe(0);
  });
});

describe("Lexicon", () => {
  it("numbers each different word once, in the order met", () => {
    const lexicon = new Lexicon();
    const text = "riz sauce riz poisson sauce";
    expect([find(lexicon, text, 0, 3), find(lexicon, text, 4, 9), find(lexicon, text, 10, 13), find(lexicon, text, 14, 21), find(lexicon, text, 22, 27)]).toEqual([0, 1, 0, 2, 1]);
    expect(lexicon.words).toEqual(["riz", "sauce", "poisson"]);
  });

  it("keeps every word apart well past its first size", () => {
    const lexicon = new Lexicon();
    const words = Array.from({ length: 30_000 }, (_, i) => `mot${i.toString(36)}é`);
    words.forEach((word, i) => expect(find(lexicon, word)).toBe(i));
    // Found again, also in the middle of a longer text.
    for (let i = 0; i < words.length; i += 7) expect(find(lexicon, `xx ${words[i]} yy`, 3, 3 + words[i].length)).toBe(i);
    expect(lexicon.words).toEqual(words);
  });
});

describe("Counter", () => {
  it("counts, and remembers what came first", () => {
    const counter = new Counter();
    for (const key of [7, 3, 7, 7, 900_000, 3, 0]) counter.add(key);
    expect(counter.keys).toEqual([7, 3, 900_000, 0]);
    expect(counter.counts).toEqual([3, 2, 1, 1]);
  });

  it("grows", () => {
    const counter = new Counter();
    for (let round = 0; round < 3; round++) for (let key = 0; key < 5000; key++) counter.add(key * 13);
    expect(counter.keys).toHaveLength(5000);
    expect(counter.counts.every((n) => n === 3)).toBe(true);
    expect(counter.keys[4999]).toBe(4999 * 13);
  });
});
