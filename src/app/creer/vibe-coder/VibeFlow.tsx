"use client";

import { ArrowRight, Check, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CreditNote, useCreateNote } from "@/components/create/CreditNote";
import { PhotoInput } from "@/components/create/FormFlow";
import { FlowHeader } from "@/components/FlowHeader";
import { track } from "@/lib/analytics";
import { saveNewWrap } from "@/lib/wrap/new-wrap";
import { emptyProject, emptyVibe, generateVibeWrap, MAX_PROJECTS, reasonsFor, VIBE_QUIZ, VIBE_STATUSES, type VibeProject, type VibeValues } from "@/lib/wrap/vibe";

/*
 * "Mon année de vibe coding" is made from a quiz: who you are, your projects
 * (what each is for, how it is doing and why, picked from suggestions), then
 * one question per screen answered with one tap, then two optional figures.
 */
export function VibeFlow() {
  return (
    <CreditNote>
      <Quiz />
    </CreditNote>
  );
}

/** Time to see the chosen answer light up before the next question comes. */
const ADVANCE_MS = 220;
/** Screens before the questions: who you are, then your projects. */
const INTRO = 2;

function Quiz() {
  const router = useRouter();
  const note = useCreateNote();
  const [values, setValues] = useState<VibeValues>(emptyVibe);
  // 0: who you are · 1: projects · 2…n + 1: the questions · n + 2: optional figures.
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const moving = useRef(false);
  // The wrap's id is needed early, to attach the photo to it.
  const wrapId = useRef<string | null>(null);
  const id = () => (wrapId.current ??= crypto.randomUUID());

  const last = VIBE_QUIZ.length + INTRO;
  const question = step >= INTRO && step < last ? VIBE_QUIZ[step - INTRO] : null;
  const set = (patch: Partial<VibeValues>) => setValues((v) => ({ ...v, ...patch }));
  const named = values.projects.filter((p) => p.name.trim()).length;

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
      const wrap = generateVibeWrap({ id: id(), values });
      await saveNewWrap(wrap);
      track("wrap_generated", { type: "vibe", slides: wrap.slides.length });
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

  const blocked = busy || (question !== null && !values.answers[question.key]);
  const label = step === 0 ? "Commencer" : step === last ? "Créer mon Wrap" : step === 1 && !named ? "Passer" : "Suivant";

  return (
    <div className="min-h-screen bg-white pb-28">
      <FlowHeader step={2} backHref={step === 0 ? "/creer" : undefined} onBack={step > 0 ? () => go(step - 1) : undefined} />
      <main className="mx-auto max-w-xl px-4 pt-6 sm:px-6 sm:pt-10">
        <div className="flex items-center gap-3" aria-hidden>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${(step / last) * 100}%` }} />
          </div>
          <span className="whitespace-nowrap text-xs font-semibold text-muted">{question ? `${step - INTRO + 1} / ${VIBE_QUIZ.length}` : step === 0 ? "Départ" : step === 1 ? "Tes projets" : "Bonus"}</span>
        </div>

        {step === 0 && (
          <section className="mt-8">
            <h1 className="display text-4xl sm:text-5xl">Mon année de vibe coding</h1>
            <p className="mt-3 text-muted">Tes projets faits avec l&apos;IA, puis dix questions, un tap par réponse. On ne juge pas. Enfin, un peu.</p>
            <div className="panel mt-6 grid gap-4 p-5 sm:p-6">
              <label className="block">
                <span className="text-sm font-semibold">
                  Ton prénom ou ton pseudo<span className="text-brand"> *</span>
                </span>
                <input className="field mt-1.5" value={values.name} maxLength={24} placeholder="Kossi" autoComplete="given-name" onChange={(e) => set({ name: e.target.value })} />
              </label>
              <div>
                <span className="text-sm font-semibold">Une photo de toi (facultatif)</span>
                <div className="mt-1.5">
                  <PhotoInput url={values.photo} onChange={(photo) => set({ photo })} wrapId={id} />
                </div>
                <span className="mt-1.5 block text-xs text-muted">Sans photo, un robot prend ta place sur la couverture. Il ne s&apos;en plaindra pas.</span>
              </div>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="mt-8">
            <h1 className="display text-4xl sm:text-5xl">Tes projets de l&apos;année</h1>
            <p className="mt-3 text-muted">Ceux qui tournent, ceux qui sont morts, ceux qui n&apos;ont jamais quitté ton ordinateur. Jusqu&apos;à {MAX_PROJECTS}, et tu peux passer.</p>
            <div className="mt-6 grid gap-4">
              {values.projects.map((project, i) => (
                <ProjectCard
                  key={i}
                  index={i}
                  project={project}
                  onChange={(patch) => set({ projects: values.projects.map((p, at) => (at === i ? { ...p, ...patch } : p)) })}
                  onRemove={values.projects.length > 1 ? () => set({ projects: values.projects.filter((_, at) => at !== i) }) : undefined}
                />
              ))}
            </div>
            {values.projects.length < MAX_PROJECTS && (
              <button type="button" onClick={() => set({ projects: [...values.projects, emptyProject()] })} className="btn btn-secondary mt-4 py-2.5 text-sm">
                <Plus className="h-4 w-4" />
                Ajouter un projet
              </button>
            )}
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
            <h1 className="display text-4xl sm:text-5xl">Tu as les vrais chiffres ?</h1>
            <p className="mt-3 text-muted">Facultatif. Laisse vide si tu préfères ne pas savoir : ton Wrap est déjà prêt.</p>
            <div className="panel mt-6 grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
              <label className="block">
                <span className="text-sm font-semibold">Projets commencés cette année</span>
                <input className="field mt-1.5" inputMode="numeric" value={values.started} maxLength={4} placeholder="14" onChange={(e) => set({ started: e.target.value.replace(/\D/g, "") })} />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Noms de domaine achetés</span>
                <input className="field mt-1.5" inputMode="numeric" value={values.domains} maxLength={4} placeholder="7" onChange={(e) => set({ domains: e.target.value.replace(/\D/g, "") })} />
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
            {label}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

const CHIP = "rounded-full px-3.5 py-2 text-sm font-semibold transition-colors";
const chip = (on: boolean) => `${CHIP} ${on ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line hover:bg-brand-soft"}`;

/** One project: its name and purpose typed, how it is doing and why picked from suggestions. */
function ProjectCard({ index, project, onChange, onRemove }: { index: number; project: VibeProject; onChange: (patch: Partial<VibeProject>) => void; onRemove?: () => void }) {
  const reasons = reasonsFor(project.status);
  const own = project.reason && !reasons.includes(project.reason) ? project.reason : "";
  return (
    <div className="panel p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wide text-muted">Projet {index + 1}</span>
        {onRemove && (
          <button type="button" aria-label="Retirer ce projet" onClick={onRemove} className="btn btn-ghost -mr-2 h-9 w-9 p-0 text-muted">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold">Son nom</span>
          <input className="field mt-1.5" value={project.name} maxLength={28} placeholder="FacturePro" onChange={(e) => onChange({ name: e.target.value })} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">Ça sert à quoi ?</span>
          <input className="field mt-1.5" value={project.pitch} maxLength={70} placeholder="Des factures en un clic" onChange={(e) => onChange({ pitch: e.target.value })} />
        </label>
      </div>

      <p className="mt-4 text-sm font-semibold">Il en est où ?</p>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Il en est où ?">
        {VIBE_STATUSES.map((status) => (
          <button
            key={status.id}
            type="button"
            role="radio"
            aria-checked={project.status === status.id}
            // A reason picked for a living project does not fit a dead one: it goes with the change.
            onClick={() => onChange({ status: status.id, reason: reasonsFor(status.id).includes(project.reason) || own ? project.reason : "" })}
            className={chip(project.status === status.id)}
          >
            {status.emoji} {status.label}
          </button>
        ))}
      </div>

      {project.status && (
        <>
          <p className="mt-4 text-sm font-semibold">Pourquoi ?</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Pourquoi ?">
            {reasons.map((reason) => (
              <button key={reason} type="button" role="radio" aria-checked={project.reason === reason} onClick={() => onChange({ reason })} className={chip(project.reason === reason)}>
                {reason}
              </button>
            ))}
          </div>
          <input className="field mt-2 py-2 text-sm" value={own} maxLength={80} placeholder="Ou avec tes mots…" aria-label="Pourquoi, avec tes mots" onChange={(e) => onChange({ reason: e.target.value })} />
        </>
      )}

      <label className="mt-4 block">
        <span className="text-sm font-semibold">Son lien (facultatif)</span>
        <input className="field mt-1.5" type="url" inputMode="url" value={project.link} maxLength={80} placeholder="facturepro.app" onChange={(e) => onChange({ link: e.target.value })} />
      </label>
    </div>
  );
}
