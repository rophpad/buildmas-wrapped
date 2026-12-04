"use client";

import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CreditNote, useCreateNote } from "@/components/create/CreditNote";
import { PhotoInput } from "@/components/create/FormFlow";
import { FlowHeader } from "@/components/FlowHeader";
import { track } from "@/lib/analytics";
import { BASKET_QUIZ, type BasketValues, emptyBasket, generateBasketWrap } from "@/lib/wrap/basket";
import { saveNewWrap } from "@/lib/wrap/new-wrap";

/*
 * The basketball wrap is made from a quiz: who you are, then one question per
 * screen answered with one tap, then two optional real figures.
 */
export function BasketFlow() {
  return (
    <CreditNote>
      <Quiz />
    </CreditNote>
  );
}

/** Time to see the chosen answer light up before the next question comes. */
const ADVANCE_MS = 220;

function Quiz() {
  const router = useRouter();
  const note = useCreateNote();
  const [values, setValues] = useState<BasketValues>(emptyBasket);
  // 0: who you are · 1…n: the questions · n + 1: optional figures.
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const moving = useRef(false);
  // The wrap's id is needed early, to attach the photo to it.
  const wrapId = useRef<string | null>(null);
  const id = () => (wrapId.current ??= crypto.randomUUID());

  const last = BASKET_QUIZ.length + 1;
  const question = step >= 1 && step < last ? BASKET_QUIZ[step - 1] : null;
  const set = (patch: Partial<BasketValues>) => setValues((v) => ({ ...v, ...patch }));

  function go(to: number) {
    setError(null);
    setStep(Math.max(0, Math.min(last, to)));
    window.scrollTo({ top: 0 });
  }

  function answer(key: string, option: string) {
    if (moving.current) return;
    moving.current = true;
    setValues((v) => ({ ...v, answers: { ...v.answers, [key]: option } }));
    window.setTimeout(() => {
      moving.current = false;
      go(step + 1);
    }, ADVANCE_MS);
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const wrap = generateBasketWrap({ id: id(), values });
      await saveNewWrap(wrap);
      track("wrap_generated", { type: "basket", slides: wrap.slides.length });
      router.push(`/editeur/${wrap.id}`);
    } catch {
      setError("Le Wrap n'a pas pu être créé. Réessaie.");
      setBusy(false);
    }
  }

  function next() {
    if (step === 0 && !values.name.trim()) return setError("Il manque ton prénom ou ton surnom.");
    if (step === last) return void create();
    go(step + 1);
  }

  const blocked = busy || (question !== null && !values.answers[question.key]);

  return (
    <div className="min-h-screen bg-white pb-28">
      <FlowHeader step={2} backHref={step === 0 ? "/creer" : undefined} onBack={step > 0 ? () => go(step - 1) : undefined} />
      <main className="mx-auto max-w-xl px-4 pt-6 sm:px-6 sm:pt-10">
        <div className="flex items-center gap-3" aria-hidden>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${(step / last) * 100}%` }} />
          </div>
          <span className="whitespace-nowrap text-xs font-semibold text-muted">{question ? `${step} / ${BASKET_QUIZ.length}` : step === 0 ? "Départ" : "Bonus"}</span>
        </div>

        {step === 0 && (
          <section className="mt-8">
            <h1 className="display text-4xl sm:text-5xl">Ta saison de basket</h1>
            <p className="mt-3 text-muted">Dix questions, un tap par réponse. Pas besoin de tes stats : on te croit sur parole.</p>
            <div className="panel mt-6 grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
              <label className="block sm:col-span-2">
                <span className="text-sm font-semibold">
                  Ton prénom ou ton surnom<span className="text-brand"> *</span>
                </span>
                <input className="field mt-1.5" value={values.name} maxLength={24} placeholder="Ismaël" autoComplete="given-name" onChange={(e) => set({ name: e.target.value })} />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Ton équipe (facultatif)</span>
                <input className="field mt-1.5" value={values.team} maxLength={40} placeholder="les Requins de Cotonou" onChange={(e) => set({ team: e.target.value })} />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Ton numéro (facultatif)</span>
                <input className="field mt-1.5" inputMode="numeric" value={values.number} maxLength={2} placeholder="7" onChange={(e) => set({ number: e.target.value.replace(/\D/g, "") })} />
              </label>
              <div className="sm:col-span-2">
                <span className="text-sm font-semibold">Une photo de toi (facultatif)</span>
                <div className="mt-1.5">
                  <PhotoInput url={values.photo} onChange={(photo) => set({ photo })} wrapId={id} />
                </div>
                <span className="mt-1.5 block text-xs text-muted">Sans photo, ta couverture montre un panier. Tu pourras la changer ensuite.</span>
              </div>
            </div>
          </section>
        )}

        {question && (
          <section key={question.key} className="animate-fade-up mt-8">
            <h1 className="display text-4xl sm:text-5xl">{question.title}</h1>
            <div className="mt-6 grid gap-2.5" role="radiogroup" aria-label={question.title}>
              {question.options.map((option) => {
                const picked = values.answers[question.key] === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={picked}
                    onClick={() => answer(question.key, option.id)}
                    className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left text-lg font-semibold transition-colors ${
                      picked ? "bg-ink text-white" : "bg-surface text-ink hover:bg-line/70"
                    }`}
                  >
                    {option.label}
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${picked ? "bg-brand text-white" : "bg-white ring-1 ring-line"}`}>{picked && <Check className="h-4 w-4" strokeWidth={3} />}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === last && (
          <section className="mt-8">
            <h1 className="display text-4xl sm:text-5xl">Tu connais tes chiffres ?</h1>
            <p className="mt-3 text-muted">Facultatif. Laisse vide si tu ne sais pas : ton Wrap est déjà prêt.</p>
            <div className="panel mt-6 grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
              <label className="block">
                <span className="text-sm font-semibold">Matchs joués cette année</span>
                <input className="field mt-1.5" inputMode="numeric" value={values.games} maxLength={3} placeholder="24" onChange={(e) => set({ games: e.target.value.replace(/\D/g, "") })} />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Ton record de points en un match</span>
                <input className="field mt-1.5" inputMode="numeric" value={values.best} maxLength={3} placeholder="31" onChange={(e) => set({ best: e.target.value.replace(/\D/g, "") })} />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm font-semibold">C&apos;était contre qui ?</span>
                <input className="field mt-1.5" value={values.against} maxLength={30} placeholder="Porto-Novo" onChange={(e) => set({ against: e.target.value })} />
              </label>
            </div>
          </section>
        )}

        {error && <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="line-clamp-2 min-w-0 text-xs leading-snug text-muted sm:text-sm">{note}</p>
          <button type="button" disabled={blocked} onClick={next} className="btn btn-primary shrink-0 px-5 sm:px-6">
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
            {step === 0 ? "Commencer" : step === last ? "Créer mon Wrap" : "Suivant"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
