import { describe, expect, it } from "vitest";
import { fingerprint } from "./fingerprint";
import { maskSlide, restyle } from "./ops";
import { sampleWrap } from "./sample";

/** The same object with every key in reverse order, as Postgres jsonb may hand it back. */
function shuffled(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shuffled);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, shuffled(v)]));
  return value;
}

describe("fingerprint", () => {
  const wrap = sampleWrap("couple");

  it("is the same once stored and read back, whatever the key order", async () => {
    const stored = shuffled(JSON.parse(JSON.stringify(wrap))) as typeof wrap;
    expect(await fingerprint(stored)).toBe(await fingerprint(wrap));
  });

  it("does not change when slides are edited, copied or restyled", async () => {
    const edited = { ...wrap, title: "Autre titre", slides: wrap.slides.slice(2), themeId: "neon" };
    expect(await fingerprint(edited)).toBe(await fingerprint(wrap));
    expect(await fingerprint(restyle(wrap, "neon"))).toBe(await fingerprint(wrap));
  });

  it("changes with the data the wrap was made from", async () => {
    const other = { ...wrap, stats: { ...wrap.stats!, totalMessages: wrap.stats!.totalMessages + 1 } };
    expect(await fingerprint(other)).not.toBe(await fingerprint(wrap));
    const renamed = { ...wrap, people: wrap.people.map((p, i) => (i ? p : { ...p, displayName: "Quelqu'un" })) };
    expect(await fingerprint(renamed)).not.toBe(await fingerprint(wrap));
  });
});

describe("maskSlide", () => {
  it("keeps the layout but none of the words, figures, photos or charts", () => {
    const wrap = sampleWrap("couple", undefined, "rendezvous");
    for (const slide of wrap.slides) {
      const masked = maskSlide(slide);
      const texts = slide.elements.filter((e) => e.kind === "text");
      const maskedTexts = masked.elements.filter((e) => e.kind === "text");
      expect(maskedTexts).toHaveLength(texts.length);
      maskedTexts.forEach((el, i) => {
        const original = texts[i];
        if (el.kind !== "text" || original.kind !== "text") return;
        expect(el.text).toHaveLength(original.text.length);
        expect(el.text).not.toMatch(/[1-9]/);
        expect(el.x).toBe(original.x);
      });
      expect(masked.elements.some((e) => e.kind === "chart")).toBe(false);
      expect(masked.elements.every((e) => e.kind !== "image" || !e.url)).toBe(true);
      expect(masked.background.imageUrl).toBeUndefined();
    }
    const names = wrap.people.map((p) => p.displayName);
    const all = wrap.slides.flatMap((s) => maskSlide(s).elements.flatMap((e) => (e.kind === "text" ? [e.text] : []))).join(" ");
    for (const name of names) expect(all).not.toContain(name);
  });
});
