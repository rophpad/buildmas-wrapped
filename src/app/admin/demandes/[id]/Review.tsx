"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import type { FormState } from "@/lib/server/validation";
import { definitionProblem, generateQuizWrap, type QuizDefinition, sampleValues } from "@/lib/wrap/quiz";
import { rejectCustomAction, saveCustomAction } from "../../actions";

/**
 * The quiz made from a request, as JSON, with its slides drawn as it is
 * typed (answers: the first choice of each question). Saved, then published
 * to the business, or turned down with a word for them.
 */
export function Review({ id, initial }: { id: string; initial: QuizDefinition }) {
  const [text, setText] = useState(() => JSON.stringify(initial, null, 2));
  const [saved, save, saving] = useActionState<FormState, FormData>(saveCustomAction, null);
  const [rejected, reject, rejecting] = useActionState<FormState, FormData>(rejectCustomAction, null);
  const preview = useMemo(() => {
    try {
      const value = JSON.parse(text);
      const problem = definitionProblem(value);
      if (problem) return { problem };
      const definition = value as QuizDefinition;
      return { wrap: generateQuizWrap({ id: "preview", values: sampleValues(definition), definition }) };
    } catch {
      return { problem: "Le JSON n'est pas valide." };
    }
  }, [text]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <form action={save} className="grid content-start gap-3">
        <input type="hidden" name="id" value={id} />
        <textarea name="definition" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} className="field h-[70vh] font-mono text-xs leading-relaxed" />
        {preview.problem && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{preview.problem}</p>}
        {saved?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{saved.error}</p>}
        {saved?.success && <p className="text-sm font-semibold text-emerald-700">{saved.success}</p>}
        <div className="flex flex-wrap gap-2">
          <button name="intent" value="save" className="btn btn-secondary" disabled={saving}>
            Enregistrer
          </button>
          <button name="intent" value="publish" className="btn btn-primary" disabled={saving || !!preview.problem}>
            {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Publier pour la marque
          </button>
        </div>
      </form>
      <div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {preview.wrap?.slides.map((slide) => (
            <div key={slide.id} className="aspect-[9/16] overflow-hidden rounded-lg ring-1 ring-line">
              <LazySlide wrap={preview.wrap} slide={slide} width={140} />
            </div>
          ))}
        </div>
        <form action={reject} className="card mt-6 grid gap-3 p-4">
          <input type="hidden" name="id" value={id} />
          <label>
            <span className="text-sm font-semibold">Refuser, avec un mot pour la marque</span>
            <textarea name="reply" rows={2} maxLength={400} className="field mt-1.5" />
          </label>
          {rejected?.success && <p className="text-sm font-semibold">{rejected.success}</p>}
          <button className="btn btn-ghost justify-self-start text-red-700" disabled={rejecting}>
            Refuser la demande
          </button>
        </form>
      </div>
    </div>
  );
}
