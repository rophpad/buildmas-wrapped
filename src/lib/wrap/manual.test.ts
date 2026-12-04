import { describe, expect, it } from "vitest";
import { emptyValues, FORMS, generateManualWrap } from "./manual";

const solo = (patch: Record<string, unknown> = {}) => generateManualWrap({ id: "w", kind: "solo", values: { ...emptyValues(FORMS.solo), name: "Inès", ...patch } as never });
const templates = (patch?: Record<string, unknown>) => solo(patch).slides.map((s) => s.templateId);
const text = (patch: Record<string, unknown>, templateId: string) => JSON.stringify(solo(patch).slides.find((s) => s.templateId === templateId));

describe("Mon année à moi", () => {
  it("tells the whole year from a filled form", () => {
    const wrap = generateManualWrap({ id: "w", kind: "solo", values: FORMS.solo.sample });
    expect(wrap.type).toBe("solo");
    expect(wrap.themeId).toBe("pop");
    expect(wrap.title).toBe("Inès");
    expect(wrap.slides.map((s) => s.templateId)).toEqual([
      "solo/cover",
      "solo/books",
      "solo/book",
      "solo/films",
      "solo/film",
      "solo/series",
      "solo/trips",
      "solo/trip",
      "solo/sport",
      "solo/record",
      "solo/count",
      "solo/song",
      "solo/proud",
      "solo/recap",
      "solo/wish",
      "solo/closing",
    ]);
  });

  it("only needs a name: empty boxes make no slide", () => {
    expect(templates()).toEqual(["solo/cover", "solo/closing"]);
    expect(templates({ books: "0", films: "  " })).toEqual(["solo/cover", "solo/closing"]);
  });

  it("writes singular and plural as counted", () => {
    expect(text({ books: "1" }, "solo/books")).toContain('"livre"');
    expect(text({ books: "12" }, "solo/books")).toContain('"livres"');
  });

  it("says how often only when it is often enough to say", () => {
    expect(text({ workouts: "104" }, "solo/sport")).toContain("Soit 2 par semaine");
    expect(text({ books: "24" }, "solo/books")).toContain("Soit 2 par mois");
    expect(text({ books: "5" }, "solo/books")).not.toContain("Soit");
  });

  it("names the sport on its slide when it is given", () => {
    expect(text({ workouts: "40", sport: "Course à pied" }, "solo/sport")).toContain("Course à pied");
    expect(text({ workouts: "40" }, "solo/sport")).toContain('"Sport"');
  });

  it("shows one trip as words and several as a list", () => {
    expect(text({ trips: [{ place: "Lomé", when: "avril" }] }, "solo/trips")).toContain("Mon voyage de l'année");
    const several = text({ trips: [{ place: "Lomé", when: "avril" }, { place: "Ouidah", when: "" }, { place: "", when: "mai" }] }, "solo/trips");
    expect(several).toContain("2 destinations");
    expect(several).toContain("Lomé · avril");
  });

  it("sums the year up only with two figures or more", () => {
    expect(templates({ books: "12" })).not.toContain("solo/recap");
    const recap = text({ books: "12", workouts: "96" }, "solo/recap");
    expect(recap).toContain("livres");
    expect(recap).toContain("séances de sport");
  });

  it("puts a stock photo behind the four figures only", () => {
    const wrap = generateManualWrap({ id: "w", kind: "solo", values: FORMS.solo.sample });
    const backdrops = Object.fromEntries(wrap.slides.filter((s) => s.background.imageUrl).map((s) => [s.templateId, s.background.imageUrl]));
    expect(backdrops).toEqual({
      "solo/books": "/photos/solo-books.jpg",
      "solo/films": "/photos/solo-films.jpg",
      "solo/trips": "/photos/solo-trips.jpg",
      "solo/sport": "/photos/solo-sport.jpg",
    });
  });

  it("uses the travel photo when there is one", () => {
    const withPhoto = solo({ tripMemory: "La lagune.", tripPhoto: "data:image/jpeg;base64,AAAA" }).slides.find((s) => s.templateId === "solo/trip");
    expect(withPhoto?.elements.some((el) => el.kind === "image" && el.url === "data:image/jpeg;base64,AAAA")).toBe(true);
    const without = solo({ tripMemory: "La lagune." }).slides.find((s) => s.templateId === "solo/trip");
    expect(without?.elements.some((el) => el.kind === "image")).toBe(false);
  });
});
