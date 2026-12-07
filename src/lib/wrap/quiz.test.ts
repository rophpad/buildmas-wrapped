import { describe, expect, it } from "vitest";
import { DEVFEST_DEFINITION } from "./devfest";
import { answerIds, definitionProblem, draftDefinition, generateQuizWrap, inkOn, placeName, quizQuestions, quizTheme, sampleValues } from "./quiz";
import { getTheme, themeOf } from "./themes";

const REQUEST = {
  event: "Tech Summit Cotonou",
  questions: [
    { title: "Première fois au Summit ?", answers: ["Oui", "Non"], open: false },
    { title: "Ton super-pouvoir ?", answers: ["Networker", "Scribe"], open: false },
    { title: "Ta phrase du jour ?", answers: [], open: true },
  ],
  colors: ["#0055FF", "#FF3366", "#FFCC00", "#00AA66"],
  logoUrl: "",
};

describe("answerIds", () => {
  it("counts the picked options, and a typed answer as 'own' without its words", () => {
    expect(answerIds(DEVFEST_DEFINITION, { role: "speaker", pouvoir: "prises", phrase: "On fait une photo ?", emoji: "pas une option" })).toEqual([
      { key: "role", option: "speaker" },
      { key: "pouvoir", option: "prises" },
      { key: "phrase", option: "own" },
    ]);
  });
});

describe("placeName", () => {
  it("puts the place after the event's name, once", () => {
    expect(placeName("Tech Summit", "tech summit Dakar 2026")).toBe("Tech Summit Dakar");
    expect(placeName("Tech Summit", "")).toBe("Tech Summit");
  });
});

describe("a custom wrap", () => {
  const def = draftDefinition("11111111-2222-4333-8444-555555555555", REQUEST, 2026);

  it("is drafted from the request, ready to publish", () => {
    expect(definitionProblem(def)).toBeNull();
    expect(def.title).toBe("Mon Tech Summit Cotonou");
    expect(def.questions.map((q) => q.layout)).toEqual(["word", "power", "quote"]);
    expect(def.questions[2].open).toBeDefined();
    expect(def.profile?.key).toBe("q2");
    // One role only: the quiz does not ask it.
    expect(quizQuestions(def).map((q) => q.key)).toEqual(["q1", "q2", "q3"]);
  });

  it("makes slides in its own colours", () => {
    const wrap = generateQuizWrap({ id: "w", values: sampleValues(def), definition: def });
    expect(wrap.type).toBe("quiz");
    expect(wrap.slides.map((s) => s.templateId)).toEqual(["quiz/cover", "quiz/q1", "quiz/q2", "quiz/q3", "quiz/badge"]);
    expect(themeOf(wrap).palette).toEqual(REQUEST.colors);
    // Another theme picked in the editor takes over.
    expect(themeOf({ ...wrap, themeId: "devfest" })).toBe(getTheme("devfest"));
  });

  it("refuses a quiz with a broken question", () => {
    expect(definitionProblem({ ...def, questions: [{ ...def.questions[0], layout: "spiral" }] })).toMatch(/layout/);
    expect(definitionProblem({ ...def, questions: [def.questions[0], def.questions[0]] })).toMatch(/double/);
  });
});

describe("quizTheme", () => {
  it("writes dark on light colours and white on dark ones", () => {
    expect(inkOn("#FFCC00")).toBe("#1E1E1E");
    expect(inkOn("#151334")).toBe("#FFFFFF");
    const theme = quizTheme("custom:x", "X", ["#0055FF", "#FF3366", "#FFCC00", "#00AA66"]);
    expect(theme.swatches).toHaveLength(5);
    expect(theme.swatches[2].ink).toBe("#1E1E1E");
  });
});
