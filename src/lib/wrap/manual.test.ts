import { describe, expect, it } from "vitest";
import { emptyValues, FORMS, generateManualWrap } from "./manual";

const solo = (patch: Record<string, unknown> = {}) => generateManualWrap({ id: "w", kind: "solo", values: { ...emptyValues(FORMS.solo), name: "Inès", ...patch } as never });
const templates = (patch?: Record<string, unknown>) => solo(patch).slides.map((s) => s.templateId);
const text = (patch: Record<string, unknown>, templateId: string) => JSON.stringify(solo(patch).slides.find((s) => s.templateId === templateId));

describe("Mon année à moi", () => {
  it("tells the whole year from a filled form", () => {
    const wrap = generateManualWrap({ id: "w", kind: "solo", values: FORMS.solo.sample });
    expect(wrap.type).toBe("solo");
    expect(wrap.themeId).toBe("collage");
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
    expect(text({ books: "1" }, "solo/books")).toContain('"1 livre"');
    expect(text({ books: "12" }, "solo/books")).toContain('"12 livres"');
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

  it("shows one trip by its name and several as a list", () => {
    const one = text({ trips: [{ place: "Lomé", when: "avril" }] }, "solo/trips");
    expect(one).toContain('"Mon voyage"');
    expect(one).toContain('"Lomé"');
    expect(one).toContain("Voyage · avril");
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

  it("lays a stock photo on the four figures only, and none behind a slide", () => {
    const wrap = generateManualWrap({ id: "w", kind: "solo", values: FORMS.solo.sample });
    const stock = wrap.slides.flatMap((s) => s.elements.flatMap((el) => (el.kind === "image" && el.url.startsWith("/photos/") ? [[s.templateId, el.url]] : [])));
    expect(Object.fromEntries(stock)).toEqual({
      "solo/books": "/photos/solo-books.jpg",
      "solo/films": "/photos/solo-films.jpg",
      "solo/trips": "/photos/solo-trips.jpg",
      "solo/sport": "/photos/solo-sport.jpg",
    });
    expect(stock).toHaveLength(4);
    expect(wrap.slides.some((s) => s.background.imageUrl)).toBe(false);
  });

  it("numbers the photos in the order they come", () => {
    const wrap = generateManualWrap({ id: "w", kind: "solo", values: FORMS.solo.sample });
    const numbers = wrap.slides.flatMap((s) => s.elements.flatMap((el) => (el.kind === "text" && /^\d\d$/.test(el.text) && el.bg === "#111111" ? [el.text] : [])));
    expect(numbers).toEqual(["01", "02", "03", "04", "05"]);
  });

  it("keeps every line of a headline inside the slide, whatever is typed", () => {
    const long = "Une très longue réponse qui n'en finit vraiment pas";
    const wrap = solo({ word: long.slice(0, 30), books: "1250000", bestBook: long, trips: [{ place: long, when: "décembre" }], counts: [{ value: "1250000", label: long, title: long, note: long }] });
    for (const slide of wrap.slides) {
      for (const el of slide.elements) {
        if (el.kind !== "text" || el.rotation !== 0) continue;
        expect(el.x).toBeGreaterThanOrEqual(0);
        expect(el.x + el.w).toBeLessThanOrEqual(1080);
        expect(el.y).toBeGreaterThan(100);
        expect(el.y + el.size).toBeLessThan(1760);
      }
    }
  });

  it("uses the travel photo when there is one", () => {
    const withPhoto = solo({ tripMemory: "La lagune.", tripPhoto: "data:image/jpeg;base64,AAAA" }).slides.find((s) => s.templateId === "solo/trip");
    expect(withPhoto?.elements.some((el) => el.kind === "image" && el.url === "data:image/jpeg;base64,AAAA")).toBe(true);
    const without = solo({ tripMemory: "La lagune." }).slides.find((s) => s.templateId === "solo/trip");
    expect(without?.elements.some((el) => el.kind === "image")).toBe(false);
  });
});

describe("Mon entreprise", () => {
  const business = (patch: Record<string, unknown> = {}) => generateManualWrap({ id: "w", kind: "business", values: { ...emptyValues(FORMS.business), name: "Chez Mariam", ...patch } as never });

  it("tells the year of a business from a filled form", () => {
    const wrap = generateManualWrap({ id: "w", kind: "business", values: FORMS.business.sample });
    expect(wrap.themeId).toBe("enseigne");
    expect(wrap.title).toBe("Chez Mariam");
    expect(wrap.slides.map((s) => s.templateId)).toEqual([
      "business/cover",
      "business/clients",
      "business/orders",
      "business/best",
      "business/products",
      "business/months",
      "business/team",
      "business/thanks",
      "business/teaser",
      "business/closing",
    ]);
    expect(wrap.data.products).toHaveLength(5);
    expect(wrap.data.months).toHaveLength(12);
  });

  it("only needs a name", () => {
    expect(business().slides.map((s) => s.templateId)).toEqual(["business/cover", "business/closing"]);
  });

  it("keeps the cover for the business's own photo and lays stock photos on the figures and the thanks", () => {
    const wrap = generateManualWrap({ id: "w", kind: "business", values: FORMS.business.sample });
    const photos = Object.fromEntries(wrap.slides.flatMap((s) => s.elements.flatMap((el) => (el.kind === "image" ? [[s.templateId, el.url]] : []))));
    expect(photos).toEqual({
      "business/cover": FORMS.business.sample.photo,
      "business/clients": "/photos/business-clients.jpg",
      "business/orders": "/photos/business-orders.jpg",
      "business/team": "/photos/business-team.jpg",
      "business/closing": "/photos/business-thanks.jpg",
    });
    expect(wrap.slides.some((s) => s.background.imageUrl)).toBe(false);
    expect(business().slides[0].elements.find((el) => el.kind === "image")).toMatchObject({ url: "" });
  });

  it("says the rhythm of orders by day or by week", () => {
    const text = (orders: string) => JSON.stringify(business({ orders }).slides.find((s) => s.templateId === "business/orders"));
    expect(text("3912")).toContain("Soit 11 par jour");
    expect(text("104")).toContain("Soit 2 par semaine");
  });
});
