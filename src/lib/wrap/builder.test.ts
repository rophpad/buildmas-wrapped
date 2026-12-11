import { describe, expect, it } from "vitest";
import { type BuilderDraft, checkDraft, composeDefinition, devfestDraft, emptyDraft, ownQuestion } from "./builder";
import { DEVFEST_DEFINITION } from "./devfest";
import { definitionProblem, generateQuizWrap, sampleValues } from "./quiz";

const generic = DEVFEST_DEFINITION.questions.map((q) => ({ ...q, title: q.title.replace("DevFest", "{event}") }));
const draft = (patch: Partial<BuilderDraft> = {}): BuilderDraft => ({ ...emptyDraft(generic.slice(0, 3), 2026), event: "Salon Lomé", ...patch });

describe("wrap builder", () => {
  it("accepts a draft and tidies the questions written by the business", () => {
    const own = { ...ownQuestion(0, "pabc12"), title: " Ton stand préféré ? ", choices: [{ id: "r1", label: "Le café", word: "", line: "" }] };
    const checked = checkDraft(draft({ questions: [...generic.slice(0, 2), own] }));
    if (typeof checked === "string") throw new Error(checked);
    expect(checked.questions[2]).toMatchObject({ title: "Ton stand préféré ?", head: "Ton stand préféré", choices: [{ label: "Le café", word: "Le café" }] });
  });

  it("says what is wrong, in the business's words", () => {
    expect(checkDraft(draft({ event: " " }))).toMatch(/nom de votre événement/);
    expect(checkDraft(draft({ questions: generic.slice(0, 2) }))).toMatch(/au moins 3/);
    expect(checkDraft(draft({ questions: [...generic, ownQuestion(5, "pzz"), ownQuestion(6, "pyy")] }))).toMatch(/6 questions au plus/);
    expect(checkDraft(draft({ questions: [generic[0], generic[0], generic[1]] }))).toMatch(/Question 2/);
    expect(checkDraft(draft({ questions: [...generic.slice(0, 2), ownQuestion(2, "pnew")] }))).toMatch(/Question 3 : écrivez la question/);
    expect(checkDraft(draft({ colors: ["#000000", "#FFFFFF", "nope", "#123456"] }))).toMatch(/couleurs/);
  });

  it("makes a quiz a link can open, with the event's name in it", () => {
    const checked = checkDraft(draft());
    if (typeof checked === "string") throw new Error(checked);
    const definition = composeDefinition("2b9a1c4e-0000-4000-8000-000000000000", checked);
    expect(definitionProblem(definition)).toBeNull();
    expect(definition.questions[0].title).toBe("Première fois au Salon Lomé ?");
    expect(definition.profile?.key).toBe("pouvoir");
    expect(definition.intro).toContain("3 questions");
    expect(generateQuizWrap({ id: "x", definition, values: sampleValues(definition) }).slides).toHaveLength(5);
  });

  it("keeps « Mon DevFest » as it is until its owner changes it", () => {
    const checked = checkDraft(devfestDraft());
    if (typeof checked === "string") throw new Error(checked);
    expect(checked.base).toBe("devfest");
    const definition = composeDefinition("2b9a1c4e-0000-4000-8000-000000000001", checked);
    expect(definition.type).toBe("devfest");
    expect(definition.themeId).toBe(DEVFEST_DEFINITION.themeId);
    expect(definition.roles).toEqual(DEVFEST_DEFINITION.roles);
    expect(definition.questions).toEqual(DEVFEST_DEFINITION.questions);
    expect(definition.title).toBe(DEVFEST_DEFINITION.title);
    expect(definition.place).toEqual(DEVFEST_DEFINITION.place);
  });

  it("gives the edited « Mon DevFest » its new colours, questions and year", () => {
    const draft = { ...devfestDraft(), year: "2027", colors: ["#111111", "#FF5C39", "#FFC93C", "#2FD4A0"] as BuilderDraft["colors"] };
    draft.questions = draft.questions.slice(0, 3);
    const checked = checkDraft(draft);
    if (typeof checked === "string") throw new Error(checked);
    const definition = composeDefinition("2b9a1c4e-0000-4000-8000-000000000001", checked);
    expect(definition.title).toBe("Mon DevFest 2027");
    expect(definition.questions).toHaveLength(3);
    expect(definition.theme?.palette).toEqual(checked.colors);
    expect(definition.roles.options[0].color).toBe("#111111");
    expect(generateQuizWrap({ id: "x", definition, values: sampleValues(definition) }).slides).toHaveLength(5);
  });
});
