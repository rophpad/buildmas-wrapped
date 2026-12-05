import { describe, expect, it } from "vitest";
import { BASKET_QUIZ, BASKET_SAMPLE, basketResult, emptyBasket, generateBasketWrap } from "./basket";

const answers = (patch: Record<string, string>) => ({ ...BASKET_SAMPLE.answers, ...patch });

describe("basketResult", () => {
  it("gives the shooter's profile to someone who shoots from far", () => {
    const result = basketResult(answers({ tir: "trois", ballon: "tire", geste: "stepback", lancers: "rentre", defense: "regarde" }));
    expect(result.profile.title).toBe("Le sniper");
    const rating = (id: string) => result.ratings.find((r) => r.id === id)!.value;
    expect(rating("tir")).toBeGreaterThan(rating("defense"));
  });

  it("gives the defender's profile to someone who only defends", () => {
    const result = basketResult(answers({ poste: "interieur", tir: "zero", defense: "contre", ballon: "passe", geste: "floater", clutch: "passe" }));
    expect(result.profile.title).toBe("Le mur");
  });

  it("has a profile for the player who owns up to doing nothing", () => {
    const result = basketResult({ poste: "ailier", tir: "deux", dunk: "haut", ballon: "tire", defense: "regarde", lancers: "tabou", clutch: "cache", entrainement: "jamais", geste: "airball", excuse: "arbitre" });
    expect(result.profile.title).toBe("Le touriste");
    expect(result.overall).toBeLessThan(62);
  });

  it("falls back on the all-rounder when nothing stands out", () => {
    expect(basketResult({}).profile.title).toBe("Le couteau suisse");
    expect(basketResult({ lancers: "moitie", entrainement: "parfois", excuse: "ballon" }).profile.title).toBe("Le couteau suisse");
  });

  it("keeps every rating between 35 and 99, whatever the answers", () => {
    const extremes = BASKET_QUIZ.map((q) => q.options.map((o) => o.id));
    for (let pick = 0; pick < 5; pick++) {
      const all = Object.fromEntries(BASKET_QUIZ.map((q, i) => [q.key, extremes[i][Math.min(pick, extremes[i].length - 1)]]));
      for (const rating of basketResult(all).ratings) {
        expect(rating.value).toBeGreaterThanOrEqual(35);
        expect(rating.value).toBeLessThanOrEqual(99);
      }
    }
  });
});

describe("generateBasketWrap", () => {
  it("makes one slide per answer, plus the cover, the profile, the card and the last slide", () => {
    const wrap = generateBasketWrap({ id: "w", values: { ...BASKET_SAMPLE, games: "", best: "" } });
    // "poste" only feeds the cover.
    expect(wrap.slides.map((s) => s.templateId)).toEqual([
      "basket/cover",
      "basket/tir",
      "basket/dunk",
      "basket/ballon",
      "basket/defense",
      "basket/lancers",
      "basket/clutch",
      "basket/entrainement",
      "basket/geste",
      "basket/excuse",
      "basket/profile",
      "basket/card",
      "basket/closing",
    ]);
    expect(wrap.type).toBe("basket");
    expect(wrap.title).toBe("Ismaël");
  });

  it("adds the real figures only when the player gave them", () => {
    const wrap = generateBasketWrap({ id: "w", values: BASKET_SAMPLE });
    const ids = wrap.slides.map((s) => s.templateId);
    expect(ids).toContain("basket/games");
    expect(ids).toContain("basket/best");
    const text = JSON.stringify(wrap.slides.find((s) => s.templateId === "basket/best"));
    expect(text).toContain("31");
    expect(text).toContain("Contre Porto-Novo");
  });

  it("draws the jersey with its number on the cover, and shows the player's photo when there is one", () => {
    const cover = (photo: string) => generateBasketWrap({ id: "w", values: { ...BASKET_SAMPLE, photo } }).slides[0].elements;
    const drawn = cover("");
    expect(drawn.some((el) => el.kind === "image")).toBe(false);
    expect(drawn.some((el) => el.kind === "sticker" && el.stickerId === "jersey")).toBe(true);
    expect(drawn.some((el) => el.kind === "text" && el.text === "7")).toBe(true);
    expect(cover("data:image/jpeg;base64,AAAA").find((el) => el.kind === "image")).toMatchObject({ url: "data:image/jpeg;base64,AAAA" });
  });

  it("uses drawings, not photos, and a drawing the renderer knows on every answer", () => {
    const wrap = generateBasketWrap({ id: "w", values: BASKET_SAMPLE });
    expect(wrap.themeId).toBe("cartoon");
    expect(wrap.slides.some((s) => s.background.imageUrl)).toBe(false);
    const known = ["ball", "hoop", "sneaker", "jersey", "hand", "whistle", "trophy", "stopwatch"];
    for (const slide of wrap.slides) {
      const drawings = slide.elements.flatMap((el) => (el.kind === "sticker" && !el.stickerId.startsWith("emoji:") ? [el.stickerId] : []));
      if (slide.templateId !== "basket/profile" && slide.templateId !== "basket/card") expect(drawings.length).toBeGreaterThan(0);
      for (const id of drawings) expect(known).toContain(id);
    }
  });

  it("still makes a wrap from an unfinished quiz", () => {
    const wrap = generateBasketWrap({ id: "w", values: { ...emptyBasket(), name: "Awa", answers: { dunk: "match" } } });
    expect(wrap.slides.map((s) => s.templateId)).toEqual(["basket/cover", "basket/dunk", "basket/profile", "basket/card", "basket/closing"]);
  });
});
