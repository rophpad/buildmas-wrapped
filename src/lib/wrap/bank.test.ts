import { describe, expect, it } from "vitest";
import { previewSlide, withEvent } from "./bank";
import { type QuizStep, stepProblem } from "./quiz";

const step: QuizStep = {
  key: "premiere",
  title: "Première fois au {event} ?",
  head: "Ton {event}, c'était…",
  emoji: "🎟️",
  layout: "word",
  badge: "Statut",
  open: { placeholder: "Au {event}", line: "Le {event} t'attendait." },
  choices: [{ id: "oui", label: "Oui", word: "Ta première fois", line: "Bienvenue au {event}.", short: "1re fois" }],
};

describe("question bank", () => {
  it("puts the event's name in every text", () => {
    const q = withEvent(step, "DevFest Lomé");
    expect(q.title).toBe("Première fois au DevFest Lomé ?");
    expect(q.head).toBe("Ton DevFest Lomé, c'était…");
    expect(q.open).toEqual({ placeholder: "Au DevFest Lomé", line: "Le DevFest Lomé t'attendait." });
    expect(q.choices[0].line).toBe("Bienvenue au DevFest Lomé.");
    expect(q.key).toBe("premiere");
    expect(JSON.stringify(q)).not.toContain("{event}");
  });

  it("checks a question on its own", () => {
    expect(stepProblem(step)).toBeNull();
    expect(stepProblem({ ...step, layout: "nope" })).toMatch(/layout/);
    expect(stepProblem({ ...step, choices: [], open: undefined })).toMatch(/réponse libre/);
    expect(stepProblem({ ...step, choices: [step.choices[0], step.choices[0]] })).toMatch(/double/);
  });

  it("draws the question's slide for the preview", () => {
    const shown = previewSlide(step);
    expect(shown?.slide.templateId).toBe("quiz/premiere");
    expect(previewSlide({ ...step, choices: [], open: undefined })).toBeNull();
  });
});
