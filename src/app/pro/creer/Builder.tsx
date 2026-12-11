"use client";

import { ArrowDown, ArrowUp, ChevronDown, Library, LoaderCircle, PenLine, Plus, Save, Trash2 } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import type { FormState } from "@/lib/server/validation";
import { BANK_MAX_CHOICES } from "@/lib/wrap/bank";
import { BUILDER_LAYOUTS, BUILDER_MAX, BUILDER_MIN, type BuilderDraft, composeDefinition, EVENT_MAX, ownQuestion, PALETTES } from "@/lib/wrap/builder";
import { generateQuizWrap, type QuizChoice, type QuizStep, sampleValues } from "@/lib/wrap/quiz";
import { saveBuilderAction } from "../actions";
import { LogoInput } from "../LogoInput";
import { Preview } from "./Preview";

const label = "text-sm font-semibold";
const small = "field mt-1.5 py-2.5 text-sm";

/** The next answer id not taken yet: r1, r2… (answers are counted under it). */
function nextId(choices: QuizChoice[]) {
  for (let i = 1; ; i++) if (!choices.some((c) => c.id === `r${i}`)) return `r${i}`;
}

/** The wrap's slides as they will look, with the first answer of each question; half-written questions are left out. */
function usePreview(draft: BuilderDraft) {
  return useMemo(() => {
    const questions = draft.questions
      .map((q) => ({
        ...q,
        title: q.title.trim() || "…",
        head: q.head.trim() || q.title.trim().replace(/\s*\?\s*$/, "") || "Votre question",
        emoji: q.emoji.trim() || "✨",
        choices: q.choices.filter((c) => c.label.trim()).map((c) => ({ ...c, word: c.word.trim() || c.label })),
      }))
      .filter((q) => q.choices.length || q.open);
    try {
      const definition = composeDefinition("preview", { ...draft, event: draft.event.trim() || "Événement", questions });
      return generateQuizWrap({ id: "preview", values: sampleValues(definition), definition });
    } catch {
      return null;
    }
  }, [draft]);
}

/**
 * The builder: the event, its colours and logo, then three to six questions
 * (from the bank, reworded, or written here), with every slide drawn beside
 * as it is typed. Once people answered the wrap, its questions are locked.
 */
export function Builder({ id, initial, bank, locked }: { id?: string; initial: BuilderDraft; bank: QuizStep[]; locked: boolean }) {
  const [draft, setDraft] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [showBank, setShowBank] = useState(false);
  const [state, save, saving] = useActionState<FormState, FormData>(saveBuilderAction, null);
  const preview = usePreview(draft);
  // Each question's slide, named in the preview by its title on the slide.
  const titles = useMemo(() => {
    const name = draft.event.trim() || "Événement";
    return Object.fromEntries(draft.questions.map((q) => [q.key, (q.head.trim() || q.title.trim() || "Question").replace(/\{event\}/g, name)]));
  }, [draft.event, draft.questions]);

  const set = (patch: Partial<BuilderDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const setQuestions = (change: (list: QuizStep[]) => QuizStep[]) => setDraft((d) => ({ ...d, questions: change(d.questions) }));
  const setQuestion = (key: string, step: QuizStep) => setQuestions((list) => list.map((q) => (q.key === key ? step : q)));
  const move = (index: number, by: -1 | 1) =>
    setQuestions((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  const full = draft.questions.length >= BUILDER_MAX;
  const unused = bank.filter((q) => !draft.questions.some((d) => d.key === q.key));
  const event = draft.event.trim() || "votre événement";

  const submit = (
    <button className="btn btn-primary w-full" disabled={saving}>
      {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
      {id ? "Enregistrer mon Wrap" : "Créer mon Wrap"}
    </button>
  );
  const error = state?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>;

  return (
    <form action={save} className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      {id && <input type="hidden" name="id" value={id} />}
      <input type="hidden" name="draft" value={JSON.stringify(draft)} />

      <div className="grid min-w-0 grid-cols-1 gap-6">
        <section className="card grid grid-cols-1 gap-4 p-4 sm:p-5">
          <h2 className="text-xl font-bold">1. Votre événement</h2>
          {draft.base === "devfest" && <p className="rounded-xl bg-surface p-3 text-sm text-muted">Votre version de « Mon DevFest » : elle garde son badge (Participant, Speaker, Orga…) et demande la ville au public. Vos liens DevFest l&apos;ouvrent dès qu&apos;elle est enregistrée.</p>}
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <label>
              <span className={label}>Nom de l&apos;événement</span>
              <input value={draft.event} onChange={(e) => set({ event: e.target.value })} maxLength={EVENT_MAX} required placeholder="DevFest Lomé" className="field mt-1.5" />
            </label>
            <label>
              <span className={label}>Année</span>
              <input value={draft.year} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "").slice(0, 4) })} inputMode="numeric" required className="field mt-1.5" />
            </label>
          </div>
          <div>
            <span className={label}>Logo</span>
            <div className="mt-1.5">
              <LogoInput name="logo" initial={draft.logo} onChange={(logo) => set({ logo })} />
            </div>
          </div>
          <div>
            <span className={label}>Vos couleurs</span>
            <p className="text-xs text-muted">Une couleur de fond par slide. Le texte se met en blanc ou en noir tout seul.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {PALETTES.map((p) => (
                <button key={p.name} type="button" onClick={() => set({ colors: [...p.colors] })} className="flex items-center gap-2 rounded-full bg-surface py-1.5 pl-1.5 pr-3 text-xs font-semibold ring-1 ring-line hover:ring-ink/30" title={`Couleurs ${p.name}`}>
                  <span className="flex">
                    {p.colors.map((c, i) => (
                      <span key={i} className="-ml-1 h-5 w-5 rounded-full ring-2 ring-white first:ml-0" style={{ background: c }} />
                    ))}
                  </span>
                  {p.name}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              {draft.colors.map((color, i) => (
                <label key={i} className="flex items-center gap-2 rounded-xl bg-surface p-2 pr-3 text-sm">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => set({ colors: draft.colors.map((c, j) => (j === i ? e.target.value : c)) as BuilderDraft["colors"] })}
                    className="h-9 w-9 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                  />
                  Couleur {i + 1}
                </label>
              ))}
            </div>
          </div>
        </section>

        <section className="card grid grid-cols-1 gap-4 p-4 sm:p-5">
          <div>
            <h2 className="text-xl font-bold">2. Vos questions</h2>
            <p className="mt-1 text-sm text-muted">
              De {BUILDER_MIN} à {BUILDER_MAX} questions courtes, une réponse en un tap. <code className="rounded bg-surface px-1 text-xs">{"{event}"}</code> devient « {event} ».
            </p>
          </div>
          {locked && <p className="rounded-xl bg-sun/25 p-3 text-sm">Des participants ont déjà répondu : les questions ne changent plus, pour que vos chiffres restent justes. Les couleurs, le logo et le nom se modifient toujours. Pour d&apos;autres questions, créez un nouveau Wrap.</p>}
          <fieldset disabled={locked} className="grid min-w-0 grid-cols-1 gap-3">
            {draft.questions.map((q, i) => (
              <div key={q.key} className="rounded-2xl ring-1 ring-line">
                <div className="flex items-center gap-0.5 p-2.5 sm:gap-2 sm:p-3">
                  <button type="button" onClick={() => setOpen(open === q.key ? null : q.key)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={open === q.key}>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface text-lg">{q.emoji || "✨"}</span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-muted">Question {i + 1}</span>
                      <span className="block truncate font-semibold">{q.title || "Nouvelle question"}</span>
                    </span>
                    <ChevronDown className={`ml-auto hidden h-4 w-4 shrink-0 text-muted sm:block transition-transform ${open === q.key ? "rotate-180" : ""}`} />
                  </button>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="btn btn-ghost h-8 w-8 shrink-0 p-0 sm:h-9 sm:w-9" aria-label="Monter">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === draft.questions.length - 1} className="btn btn-ghost h-8 w-8 shrink-0 p-0 sm:h-9 sm:w-9" aria-label="Descendre">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setQuestions((list) => list.filter((x) => x.key !== q.key))} className="btn btn-ghost h-8 w-8 shrink-0 p-0 sm:h-9 sm:w-9 hover:text-red-600" aria-label="Retirer la question">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {open === q.key && <QuestionFields step={q} onChange={(step) => setQuestion(q.key, step)} />}
              </div>
            ))}
            {!draft.questions.length && <p className="text-sm text-muted">Aucune question. Ajoutez-en depuis notre banque, ou écrivez les vôtres.</p>}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setShowBank(!showBank)} disabled={full || !unused.length} className="btn btn-secondary py-2.5 text-sm">
                <Library className="h-4 w-4" />
                Ajouter depuis nos questions
              </button>
              <button
                type="button"
                disabled={full}
                onClick={() => {
                  const q = ownQuestion(draft.questions.length);
                  setQuestions((list) => [...list, q]);
                  setOpen(q.key);
                  setShowBank(false);
                }}
                className="btn btn-secondary py-2.5 text-sm"
              >
                <PenLine className="h-4 w-4" />
                Écrire ma question
              </button>
              {full && <span className="self-center text-xs text-muted">{BUILDER_MAX} questions au plus : le Wrap reste court.</span>}
            </div>
            {showBank && !full && (
              <ul className="grid gap-2 rounded-2xl bg-surface p-3">
                {unused.map((q) => (
                  <li key={q.key} className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-line">
                    <span className="text-lg">{q.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{q.title.replace(/\{event\}/g, event)}</span>
                      <span className="block truncate text-xs text-muted">{q.choices.map((c) => c.label).join(" · ") || "Réponse libre"}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setQuestions((list) => [...list, q]);
                        if (draft.questions.length + 1 >= BUILDER_MAX || unused.length === 1) setShowBank(false);
                      }}
                      className="btn btn-primary px-3 py-1.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Ajouter
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        </section>

        <div className="grid gap-3 lg:hidden">
          {error}
          {submit}
        </div>
      </div>

      <aside className="grid min-w-0 grid-cols-1 gap-3 lg:sticky lg:top-24">
        <div className="card p-4">
          <p className="text-sm font-semibold">Aperçu</p>
          <p className="text-xs text-muted">Avec la première réponse de chaque question.</p>
          <Preview wrap={preview} titles={titles} />
        </div>
        <div className="hidden gap-3 lg:grid">
          {error}
          {submit}
        </div>
      </aside>
    </form>
  );
}

/** One question's texts: the question, its slide, its answers, and whether people may type their own. */
function QuestionFields({ step, onChange }: { step: QuizStep; onChange: (step: QuizStep) => void }) {
  const set = (patch: Partial<QuizStep>) => onChange({ ...step, ...patch });
  const setChoice = (index: number, patch: Partial<QuizChoice>) => set({ choices: step.choices.map((c, i) => (i === index ? { ...c, ...patch } : c)) });
  return (
    <div className="grid grid-cols-1 gap-4 border-t border-line p-4">
      <label>
        <span className={label}>La question</span>
        <input value={step.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} placeholder="Ton moment préféré au {event} ?" className={small} />
      </label>
      <div className="grid gap-3 sm:grid-cols-[1fr_5rem_11rem]">
        <label>
          <span className={label}>Sur la slide, au-dessus</span>
          <input value={step.head} onChange={(e) => set({ head: e.target.value })} maxLength={120} placeholder={step.title.replace(/\s*\?\s*$/, "") || "Ton moment préféré"} className={small} />
        </label>
        <label>
          <span className={label}>Emoji</span>
          <input value={step.emoji} onChange={(e) => set({ emoji: e.target.value })} maxLength={16} className={`${small} text-center`} />
        </label>
        <label>
          <span className={label}>Mise en page</span>
          <select value={step.layout} onChange={(e) => set({ layout: e.target.value as QuizStep["layout"] })} className={small}>
            {BUILDER_LAYOUTS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-2">
        <span className={label}>Les réponses</span>
        {step.choices.map((choice, i) => (
          <div key={choice.id} className="grid grid-cols-1 gap-2 rounded-xl bg-surface p-3">
            <div className="flex gap-2">
              <input value={choice.label} onChange={(e) => setChoice(i, { label: e.target.value })} maxLength={90} placeholder={`Réponse ${i + 1}`} aria-label={`Réponse ${i + 1}`} className="field py-2.5 text-sm" />
              <button type="button" onClick={() => set({ choices: step.choices.filter((_, j) => j !== i) })} className="btn btn-ghost h-11 w-11 shrink-0 p-0 hover:text-red-600" aria-label={`Retirer la réponse ${i + 1}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input value={choice.word} onChange={(e) => setChoice(i, { word: e.target.value })} maxLength={90} placeholder="En grand sur la slide (sinon, la réponse)" aria-label="En grand sur la slide" className="field py-2 text-xs" />
              <input value={choice.line} onChange={(e) => setChoice(i, { line: e.target.value })} maxLength={160} placeholder="Une petite phrase en dessous (facultatif)" aria-label="Phrase sous la réponse" className="field py-2 text-xs" />
            </div>
          </div>
        ))}
        {step.choices.length < BANK_MAX_CHOICES && (
          <button type="button" onClick={() => set({ choices: [...step.choices, { id: nextId(step.choices), label: "", word: "", line: "" }] })} className="btn btn-ghost justify-self-start px-3 py-2 text-sm">
            <Plus className="h-4 w-4" />
            Ajouter une réponse
          </button>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!step.open} onChange={(e) => set({ open: e.target.checked ? { placeholder: "", line: "" } : undefined })} className="h-4 w-4 accent-[var(--color-brand)]" />
        Le public peut aussi écrire sa propre réponse
      </label>
    </div>
  );
}
