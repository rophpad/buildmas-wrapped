import { draftDefinition, generateQuizWrap, type QuizStep } from "./quiz";
import type { Wrap } from "./types";

/*
 * The question bank: questions written once by the team, which a business
 * picks from to compose its wrap. A bank question is a quiz question
 * (QuizStep) whose texts may say `{event}`, replaced by the event's name when
 * it goes into a wrap.
 */

export type BankQuestion = { id: string; step: QuizStep; position: number; inDefault: boolean };

/** The most answers a bank question offers. */
export const BANK_MAX_CHOICES = 6;

const fill = (text: string, event: string) => text.replace(/\{event\}/g, event);

/** The question as it reads in a wrap for this event. */
export function withEvent(step: QuizStep, event: string): QuizStep {
  return {
    ...step,
    title: fill(step.title, event),
    head: fill(step.head, event),
    ...(step.badge !== undefined ? { badge: fill(step.badge, event) } : {}),
    ...(step.open ? { open: { placeholder: fill(step.open.placeholder, event), line: fill(step.open.line, event) } } : {}),
    choices: step.choices.map((c) => ({
      ...c,
      label: fill(c.label, event),
      word: fill(c.word, event),
      line: fill(c.line, event),
      ...(c.short !== undefined ? { short: fill(c.short, event) } : {}),
    })),
  };
}

/** A key for a new bank question: answers are counted under it, so it never changes. */
export function newQuestionKey() {
  return `b${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * The question's slide, in the brand's colours, for the admin preview: with
 * its first answer, or a typed one when it only takes the user's own words.
 */
export function previewSlide(step: QuizStep, event = "DevFest"): { wrap: Wrap; slide: Wrap["slides"][number] } | null {
  const question = withEvent(step, event);
  const base = draftDefinition("preview", { event, questions: [], colors: [], logoUrl: "" });
  const answer = question.choices[0]?.id ?? (question.open ? question.open.placeholder || "Une réponse à moi" : "");
  if (!answer) return null;
  const wrap = generateQuizWrap({ id: "preview", definition: { ...base, questions: [question] }, values: { name: "Kossi", photo: "", place: "", answers: { [question.key]: answer } } });
  const slide = wrap.slides.find((s) => s.templateId.endsWith(`/${question.key}`)) ?? wrap.slides[1];
  return slide ? { wrap, slide } : null;
}
