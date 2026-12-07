import { describe, expect, it } from "vitest";
import { DEVFEST_QUIZ, DEVFEST_SAMPLE, devfestProfile, emptyDevfest, eventName, generateDevfestWrap } from "./devfest";

const texts = (wrap: ReturnType<typeof generateDevfestWrap>, templateId: string) =>
  wrap.slides.filter((s) => s.templateId === templateId).flatMap((s) => s.elements.flatMap((el) => (el.kind === "text" ? [el.text.replace(/ /g, " ")] : [])));

describe("the DevFest quiz", () => {
  it("is short: the badge and five questions", () => {
    expect(DEVFEST_QUIZ.map((q) => q.key)).toEqual(["role", "premiere", "pouvoir", "phrase", "ramene", "emoji"]);
  });

  it("makes the super-power of the day the profile", () => {
    expect(devfestProfile({ pouvoir: "prises" }).title).toBe("Le chasseur de prises");
    expect(devfestProfile({}).title).toBe("Le curieux");
  });
});

describe("eventName", () => {
  it.each([
    ["Lomé", "DevFest Lomé"],
    ["DevFest Lomé", "DevFest Lomé"],
    ["devfest Abidjan 2026", "DevFest Abidjan"],
    ["", "DevFest"],
  ])("reads %j as %j", (city, name) => expect(eventName(city)).toBe(name));
});

describe("generateDevfestWrap", () => {
  it("makes seven slides: the cover, one per answer and the badge", () => {
    const wrap = generateDevfestWrap({ id: "w", values: DEVFEST_SAMPLE });
    expect(wrap.type).toBe("devfest");
    expect(wrap.themeId).toBe("devfest");
    expect(wrap.slides.map((s) => s.templateId)).toEqual(["devfest/cover", "devfest/premiere", "devfest/pouvoir", "devfest/phrase", "devfest/ramene", "devfest/emoji", "devfest/badge"]);
    expect(texts(wrap, "devfest/cover")).toEqual(expect.arrayContaining(["DevFest Lomé", "01 / 07", "Kossi"]));
    expect(texts(wrap, "devfest/badge")).toEqual(expect.arrayContaining(["DevFest Lomé", "Kossi", "Participant", "1re fois", "les prises", "Le chasseur de prises"]));
  });

  it("takes the user's own words on an open question, and keeps the start of long ones on the badge", () => {
    const wrap = generateDevfestWrap({ id: "w", values: DEVFEST_SAMPLE });
    expect(texts(wrap, "devfest/ramene")).toEqual(expect.arrayContaining(["Faire tourner un modèle d'IA sur mon téléphone"]));
    expect(texts(wrap, "devfest/badge")).toEqual(expect.arrayContaining(["Faire tourner un…"]));
  });

  it("ignores typed words on a question that only takes its own answers", () => {
    const wrap = generateDevfestWrap({ id: "w", values: { ...DEVFEST_SAMPLE, answers: { ...DEVFEST_SAMPLE.answers, emoji: "un mug" } } });
    expect(wrap.slides.some((s) => s.templateId === "devfest/emoji")).toBe(false);
  });

  it("puts the badge on a colour other than its role's, so it stands out", () => {
    const badgeSwatch = (role: string) => generateDevfestWrap({ id: "w", values: { ...DEVFEST_SAMPLE, answers: { ...DEVFEST_SAMPLE.answers, role } } }).slides.at(-1)!.swatch;
    expect(badgeSwatch("public")).toBe(2); // blue badge on yellow
    expect(badgeSwatch("speaker")).toBe(0); // red badge on blue
  });

  it("still makes a wrap from an empty quiz", () => {
    const wrap = generateDevfestWrap({ id: "w", values: emptyDevfest() });
    expect(wrap.slides.map((s) => s.templateId)).toEqual(["devfest/cover", "devfest/badge"]);
  });
});
