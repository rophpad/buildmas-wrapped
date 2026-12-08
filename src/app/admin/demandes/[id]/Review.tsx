"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import type { FormState } from "@/lib/server/validation";
import { definitionProblem, generateQuizWrap, type QuizDefinition, sampleValues } from "@/lib/wrap/quiz";
import { saveCustomAction } from "../../actions";
import { btn, card } from "../../styles";
import { useToast } from "../../ui";

/**
 * The quiz made from a request, as JSON, with its slides drawn as it is
 * typed (answers: the first choice of each question). Saved, then published
 * to the business. Turning it down is a modal of the page.
 */
export function Review({ id, initial }: { id: string; initial: QuizDefinition }) {
  const toast = useToast();
  const [text, setText] = useState(() => JSON.stringify(initial, null, 2));
  const [saved, save, saving] = useActionState<FormState, FormData>(async (previous, formData) => {
    const result = await saveCustomAction(previous, formData);
    if (result?.success) toast(result.success);
    return result;
  }, null);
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
    <div className="grid gap-4 xl:grid-cols-2">
      <form action={save} className={`${card} flex flex-col`}>
        <input type="hidden" name="id" value={id} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-admin-line px-5 py-3">
          <h2 className="text-sm font-semibold">Quiz (JSON)</h2>
          <div className="flex gap-2">
            <button name="intent" value="save" className={btn.secondary} disabled={saving}>
              Enregistrer
            </button>
            <button name="intent" value="publish" className={btn.primary} disabled={saving || !!preview.problem}>
              {saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              Publier pour la marque
            </button>
          </div>
        </div>
        <textarea name="definition" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} className="h-[65vh] w-full resize-none bg-[#0f0e26] p-4 font-mono text-xs leading-relaxed text-white/90 outline-none" />
        {(preview.problem || saved?.error) && <p className="border-t border-red-200 bg-red-50 px-5 py-2.5 text-sm text-red-800">{saved?.error ?? preview.problem}</p>}
      </form>
      <section className={card}>
        <div className="border-b border-admin-line px-5 py-3">
          <h2 className="text-sm font-semibold">Aperçu</h2>
          <p className="mt-0.5 text-xs text-muted">Avec le premier choix de chaque question.</p>
        </div>
        <div className="grid grid-cols-3 gap-2 p-5 sm:grid-cols-4">
          {preview.wrap?.slides.map((slide) => (
            <div key={slide.id} className="aspect-[9/16] overflow-hidden rounded-lg ring-1 ring-admin-line">
              <LazySlide wrap={preview.wrap} slide={slide} width={140} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
