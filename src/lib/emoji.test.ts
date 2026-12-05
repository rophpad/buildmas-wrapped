import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { emojiFiles } from "./emoji";

const set = dirname(createRequire(import.meta.url).resolve("@twemoji/svg/package.json"));
const found = (emoji: string) => emojiFiles(emoji).some((file) => existsSync(join(set, `${file}.svg`)));

describe("emojiFiles", () => {
  it("names a file after the emoji's code points", () => {
    expect(emojiFiles("😂")).toEqual(["1f602"]);
    expect(emojiFiles("🇫🇷")).toEqual(["1f1eb-1f1f7"]);
    expect(emojiFiles("👍🏽")).toEqual(["1f44d-1f3fd"]);
  });

  it("leaves out the colour mark of a single emoji", () => {
    expect(emojiFiles("❤️")).toEqual(["2764"]);
    expect(emojiFiles("🏖️")).toEqual(["1f3d6"]);
    expect(emojiFiles("1️⃣")).toEqual(["31-20e3"]);
  });

  it("keeps it inside a joined emoji, and offers the name without it too", () => {
    expect(emojiFiles("❤️‍🔥")).toEqual(["2764-fe0f-200d-1f525", "2764-200d-1f525"]);
    expect(emojiFiles("👁️‍🗨️")).toEqual(["1f441-fe0f-200d-1f5e8-fe0f", "1f441-200d-1f5e8"]);
    expect(emojiFiles("👨‍👩‍👧")).toEqual(["1f468-200d-1f469-200d-1f467"]);
  });

  it("has nothing for an empty text", () => {
    expect(emojiFiles("")).toEqual([]);
    expect(emojiFiles("️")).toEqual([]);
  });

  it("finds a drawing for emojis written every way", () => {
    for (const emoji of ["😂", "❤️", "❤", "🔥", "🥂", "📚", "🙏", "🗣️", "✍️", "‼️", "🎙️", "🗑️", "🏖️", "1️⃣", "❤️‍🔥", "👁️‍🗨️", "🇫🇷", "🇧🇯", "👍🏽", "👨‍👩‍👧", "🧑‍💻", "🏃‍♀️", "🐙"]) {
      expect(found(emoji), emoji).toBe(true);
    }
  });

  it("finds a drawing for every emoji the app puts on a slide itself", () => {
    const wrap = join(__dirname, "wrap");
    const sources = [...readdirSync(wrap).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts")).map((name) => join(wrap, name)), join(__dirname, "../components/editor/panels.tsx")];
    const emojis = new Set(sources.flatMap((file) => readFileSync(file, "utf8").match(new RegExp("\\p{RGI_Emoji}", "gv")) ?? []));
    // Digits and signs like # are emojis only with their keycap.
    const own = [...emojis].filter((emoji) => !/^[\d#*]$/.test(emoji));
    expect(own.length).toBeGreaterThan(60);
    expect(own.filter((emoji) => !found(emoji))).toEqual([]);
  });
});
