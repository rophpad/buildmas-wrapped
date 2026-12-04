import { describe, expect, it } from "vitest";
import { CREDIT_COSTS, CREDIT_PACKS, creditLabel, findPack, packFor } from "./pricing";

describe("credits", () => {
  it("suggests the cheapest pack that covers what is missing", () => {
    expect(packFor(1).key).toBe("pack5");
    expect(packFor(CREDIT_COSTS.video).key).toBe("pack5");
    expect(packFor(6).key).toBe("pack15");
    // More than any pack holds: the biggest one.
    expect(packFor(40).key).toBe("pack15");
  });

  it("only knows the packs on sale", () => {
    expect(findPack("pack15")?.credits).toBe(15);
    expect(findPack("pack5")).toMatchObject({ credits: 5, amount: 600 });
    expect(findPack("subscription")).toBeUndefined();
    expect(findPack(undefined)).toBeUndefined();
  });

  it("lets the smallest pack pay for any single export", () => {
    const smallest = Math.min(...CREDIT_PACKS.map((pack) => pack.credits));
    expect(smallest).toBeGreaterThanOrEqual(Math.max(CREDIT_COSTS.images, CREDIT_COSTS.video));
  });

  it("writes a number of credits", () => {
    expect(creditLabel(0)).toBe("0 crédit");
    expect(creditLabel(1)).toBe("1 crédit");
    expect(creditLabel(5)).toBe("5 crédits");
  });
});

describe("the free part of a wrap", () => {
  it("opens nothing for a wrap that fits in the free slides", async () => {
    const { FREE_SLIDES, needsOpening } = await import("./pricing");
    expect(FREE_SLIDES).toBe(3);
    expect(needsOpening(3)).toBe(false);
    expect(needsOpening(4)).toBe(true);
  });

  it("says what a pack is enough for, opening included", async () => {
    const { packUses } = await import("./pricing");
    expect(packUses(5)).toEqual({ images: "1 Wrap créé et exporté en images", other: "Ou 5 Wraps à créer" });
    expect(packUses(15)).toEqual({ images: "3 Wraps créés et exportés en images", other: "Ou 2 en vidéo avec musique" });
  });
});
