"use client";

import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import { BANK_MAX_CHOICES, previewSlide } from "@/lib/wrap/bank";
import { QUIZ_LAYOUTS, type QuizChoice, type QuizStep } from "@/lib/wrap/quiz";
import { saveBankQuestionAction } from "../actions";
import { btn, input, label } from "../styles";
import { Cancel, ModalForm, Submit } from "../ui";

const EMPTY: QuizStep = { key: "new", title: "", head: "", emoji: "✨", layout: "word", choices: [] };

const hint = "text-xs font-normal text-muted";

/** A new answer's id: the next r1, r2… not taken yet (answers are counted under it). */
function nextId(choices: QuizChoice[]) {
  for (let i = 1; ; i++) if (!choices.some((c) => c.id === `r${i}`)) return `r${i}`;
}

/**
 * Adds or edits a bank question, with its slide drawn beside the form as it
 * is typed (in the WrapCraft colours, with the first answer).
 */
export function QuestionEditor({ id, initial, inDefault = false }: { id?: string; initial?: QuizStep; inDefault?: boolean }) {
  const [step, setStep] = useState<QuizStep>(() => initial ?? { ...EMPTY, choices: [{ id: "r1", label: "", word: "", line: "" }] });
  const set = (patch: Partial<QuizStep>) => setStep((s) => ({ ...s, ...patch }));
  const setChoice = (index: number, patch: Partial<QuizChoice>) => setStep((s) => ({ ...s, choices: s.choices.map((c, i) => (i === index ? { ...c, ...patch } : c)) }));
  const preview = useMemo(() => {
    // The preview shows a choice's label until its big word is typed, like the saved question.
    const shown = { ...step, title: step.title || "…", head: step.head || "Titre de la slide", emoji: step.emoji || "✨", choices: step.choices.filter((c) => c.label.trim()).map((c) => ({ ...c, word: c.word.trim() || c.label })) };
    return previewSlide(shown);
  }, [step]);

  return (
    <ModalForm action={saveBankQuestionAction} className="grid gap-6 md:grid-cols-[1fr_220px]">
      {id && <input type="hidden" name="id" value={id} />}
      <input type="hidden" name="step" value={JSON.stringify(step)} />
      <div className="grid content-start gap-4">
        <label className={label}>
          Question posée dans le quiz
          <input className={input} value={step.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} placeholder="Première fois au {event} ?" required />
        </label>
        <label className={label}>
          <span>
            Titre de la slide <span className={hint}>· au-dessus de la réponse</span>
          </span>
          <input className={input} value={step.head} onChange={(e) => set({ head: e.target.value })} maxLength={120} placeholder="Ton {event}, c'était…" required />
        </label>
        <div className="grid grid-cols-[5rem_1fr_1fr] gap-3">
          <label className={label}>
            Emoji
            <input className={`${input} text-center text-lg`} value={step.emoji} onChange={(e) => set({ emoji: e.target.value })} maxLength={16} required />
          </label>
          <label className={label}>
            Mise en page
            <select className={input} value={step.layout} onChange={(e) => set({ layout: e.target.value as QuizStep["layout"] })}>
              {QUIZ_LAYOUTS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            <span>
              Sur le badge <span className={hint}>· facultatif</span>
            </span>
            <input className={input} value={step.badge ?? ""} onChange={(e) => set({ badge: e.target.value })} maxLength={30} placeholder="Statut" />
          </label>
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Réponses proposées</legend>
          {step.choices.map((choice, i) => (
            <div key={choice.id} className="grid gap-2 rounded-lg border border-admin-line bg-admin-bg/50 p-3">
              <div className="grid grid-cols-[1fr_4rem_auto] gap-2">
                <input className={input} value={choice.label} onChange={(e) => setChoice(i, { label: e.target.value })} maxLength={90} placeholder={`Réponse ${i + 1}, telle que proposée`} aria-label={`Réponse ${i + 1}`} />
                <input className={`${input} text-center`} value={choice.emoji ?? ""} onChange={(e) => setChoice(i, { emoji: e.target.value })} maxLength={16} placeholder="😀" aria-label="Emoji de la réponse (facultatif)" title="Emoji de la réponse (facultatif) : remplace celui de la question" />
                <button type="button" onClick={() => set({ choices: step.choices.filter((_, j) => j !== i) })} className={`${btn.rowDanger} h-9 w-9 px-0`} aria-label={`Retirer la réponse ${i + 1}`}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input className={input} value={choice.word} onChange={(e) => setChoice(i, { word: e.target.value })} maxLength={90} placeholder="En grand sur la slide" aria-label="En grand sur la slide" />
                <input className={input} value={choice.short ?? ""} onChange={(e) => setChoice(i, { short: e.target.value })} maxLength={30} placeholder="Sur le badge (court)" aria-label="Sur le badge" />
              </div>
              <input className={input} value={choice.line} onChange={(e) => setChoice(i, { line: e.target.value })} maxLength={160} placeholder="La phrase sous la réponse" aria-label="Phrase sous la réponse" />
            </div>
          ))}
          {step.choices.length < BANK_MAX_CHOICES && (
            <button type="button" onClick={() => set({ choices: [...step.choices, { id: nextId(step.choices), label: "", word: "", line: "" }] })} className={`${btn.secondary} justify-self-start`}>
              <Plus className="h-4 w-4" />
              Ajouter une réponse
            </button>
          )}
        </fieldset>

        <div className="grid gap-2 rounded-lg border border-admin-line p-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={!!step.open} onChange={(e) => set({ open: e.target.checked ? { placeholder: "", line: "" } : undefined })} className="h-4 w-4 accent-brand" />
            Accepter aussi une réponse libre
          </label>
          {step.open && (
            <div className="grid grid-cols-2 gap-2">
              <input className={input} value={step.open.placeholder} onChange={(e) => set({ open: { ...step.open!, placeholder: e.target.value } })} maxLength={60} placeholder="Exemple dans le champ" aria-label="Exemple dans le champ" />
              <input className={input} value={step.open.line} onChange={(e) => set({ open: { ...step.open!, line: e.target.value } })} maxLength={160} placeholder="Phrase sous une réponse libre" aria-label="Phrase sous une réponse libre" />
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="inDefault" defaultChecked={inDefault} className="h-4 w-4 accent-brand" />
          Dans le modèle par défaut
        </label>

        <div className="flex justify-end gap-2 border-t border-admin-line pt-4">
          <Cancel />
          <Submit>{id ? "Enregistrer" : "Ajouter à la banque"}</Submit>
        </div>
      </div>

      <aside className="order-first md:order-none">
        <p className="mb-2 text-xs font-medium text-muted">Aperçu · {"{event}"} = DevFest</p>
        <div className="aspect-[9/16] w-full max-w-[220px] overflow-hidden rounded-xl ring-1 ring-admin-line md:sticky md:top-0">
          {preview ? <LazySlide wrap={preview.wrap} slide={preview.slide} width={220} /> : <p className="grid h-full place-items-center p-4 text-center text-xs text-muted">Ajoutez une réponse pour voir la slide.</p>}
        </div>
      </aside>
    </ModalForm>
  );
}
