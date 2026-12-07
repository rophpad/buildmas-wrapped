"use client";

import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CreditNote, useCreateNote } from "@/components/create/CreditNote";
import { PhotoInput } from "@/components/create/FormFlow";
import { FlowHeader } from "@/components/FlowHeader";
import { track } from "@/lib/analytics";
import { saveNewWrap } from "@/lib/wrap/new-wrap";
import { answerIds, emptyQuiz, generateQuizWrap, OPEN_MAX, type QuizDefinition, quizQuestions, type QuizValues } from "@/lib/wrap/quiz";

/*
 * An event wrap ("Mon DevFest", or one made for a business) is made from a
 * short quiz: who you are (and where, when the quiz asks), then a few
 * questions, one per screen, answered with one tap (some also take the
 * user's own words). The last answer makes the wrap.
 *
 * `link`: opened from a business's link. The wrap is theirs to offer: it
 * opens in full, and the options picked (never typed words) are counted.
 */
type Props = { definition: QuizDefinition; link?: { slug: string; business: string }; backHref?: string };

export function QuizFlow(props: Props) {
  if (props.link) return <Quiz {...props} note={`Offert par ${props.link.business}`} />;
  return (
    <CreditNote>
      <Quiz {...props} />
    </CreditNote>
  );
}

/** Time to see the chosen answer light up before the next question comes. */
const ADVANCE_MS = 220;
/** Screens before the questions: who you are. */
const INTRO = 1;

function Quiz({ definition, link, backHref = "/creer", note: fixed }: Props & { note?: string }) {
  const router = useRouter();
  const credit = useCreateNote();
  const note = fixed ?? credit;
  const questions = quizQuestions(definition);
  const [values, setValues] = useState<QuizValues>(emptyQuiz);
  // 0: who you are · 1…n: the questions, the last of which makes the wrap.
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const moving = useRef(false);
  // The wrap's id is needed early, to attach the photo to it.
  const wrapId = useRef<string | null>(null);
  const id = () => (wrapId.current ??= crypto.randomUUID());

  const last = questions.length + INTRO - 1;
  const question = step >= INTRO ? questions[step - INTRO] : null;
  const set = (patch: Partial<QuizValues>) => setValues((v) => ({ ...v, ...patch }));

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
      // The last answer stays on screen, under the button that makes the wrap.
      if (step < last) go(step + 1);
    }, ADVANCE_MS);
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const made = generateQuizWrap({ id: id(), values, definition });
      const wrap = await saveNewWrap(link ? { ...made, linkSlug: link.slug } : made);
      if (link) {
        // Only which option was picked on each question: never the name, the photo or typed words.
        fetch(`/api/l/${encodeURIComponent(link.slug)}/answers`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: answerIds(definition, values.answers) }),
          keepalive: true,
        }).catch(() => {});
      }
      track("wrap_generated", { type: wrap.type, slides: wrap.slides.length });
      router.push(`/editeur/${wrap.id}`);
    } catch {
      setError("Le Wrap n'a pas pu être créé. Réessaie.");
      setBusy(false);
    }
  }

  function next() {
    if (step === 0 && !values.name.trim()) return setError("Il manque ton prénom ou ton pseudo.");
    if (step === last) return void create();
    go(step + 1);
  }

  const answered = question !== null && !!values.answers[question.key]?.trim();
  const blocked = busy || (question !== null && !answered);
  // On an open question, what the user typed (an answer that is none of the suggestions).
  const typed = question?.open && !question.options.some((o) => o.id === values.answers[question.key]) ? (values.answers[question.key] ?? "") : "";
  const label = step === 0 ? "Commencer" : step === last ? "Créer mon Wrap" : "Suivant";

  return (
    <div className="min-h-screen bg-white pb-28">
      <FlowHeader step={2} backHref={step === 0 ? backHref : undefined} onBack={step > 0 ? () => go(step - 1) : undefined} />
      <main className="mx-auto max-w-xl px-4 pt-6 sm:px-6 sm:pt-10">
        <div className="flex items-center gap-3" aria-hidden>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${(step / last) * 100}%` }} />
          </div>
          <span className="whitespace-nowrap text-xs font-semibold text-muted">{question ? `${step - INTRO + 1} / ${questions.length}` : "Départ"}</span>
        </div>

        {step === 0 && (
          <section className="mt-8">
            {link && <p className="text-sm font-semibold text-brand-deep">Proposé par {link.business}</p>}
            <h1 className="display text-4xl sm:text-5xl">{definition.title}</h1>
            <p className="mt-3 text-muted">{definition.intro}</p>
            <div className="panel mt-6 grid gap-4 p-5 sm:p-6">
              <label className="block">
                <span className="text-sm font-semibold">
                  Ton prénom ou ton pseudo<span className="text-brand"> *</span>
                </span>
                <input className="field mt-1.5" value={values.name} maxLength={24} placeholder="Kossi" autoComplete="given-name" onChange={(e) => set({ name: e.target.value })} />
              </label>
              {definition.place && (
                <label className="block">
                  <span className="text-sm font-semibold">{definition.place.label}</span>
                  <input className="field mt-1.5" value={values.place} maxLength={28} placeholder={definition.place.placeholder} onChange={(e) => set({ place: e.target.value })} />
                </label>
              )}
              <div>
                <span className="text-sm font-semibold">Une photo de toi (facultatif)</span>
                <div className="mt-1.5">
                  <PhotoInput url={values.photo} onChange={(photo) => set({ photo })} wrapId={id} />
                </div>
                <span className="mt-1.5 block text-xs text-muted">Elle va sur la couverture et sur ton badge.</span>
              </div>
            </div>
          </section>
        )}

        {question && (
          <section key={question.key} className="animate-fade-up mt-8">
            <h1 className="display text-4xl sm:text-5xl">{question.title}</h1>
            {question.open && (
              <>
                <input
                  className="field mt-6 py-4 text-lg"
                  value={typed}
                  maxLength={OPEN_MAX}
                  placeholder={question.open.placeholder}
                  aria-label={`${question.title} Ta réponse`}
                  onChange={(e) => setValues((v) => ({ ...v, answers: { ...v.answers, [question.key]: e.target.value } }))}
                  onKeyDown={(e) => e.key === "Enter" && typed.trim() && next()}
                />
                {question.options.length > 0 && <p className="mt-5 text-sm font-semibold text-muted">Ou choisis :</p>}
              </>
            )}
            <div className={`${question.open ? "mt-2.5" : "mt-6"} grid gap-2.5`} role="radiogroup" aria-label={question.title}>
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

        {error && <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="line-clamp-2 min-w-0 text-xs leading-snug text-muted sm:text-sm">{note}</p>
          <button type="button" disabled={blocked} onClick={next} className="btn btn-primary shrink-0 px-5 sm:px-6">
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
            {label}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
