"use client";

import { ArrowRight, Check, ImagePlus, LoaderCircle, Plus, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FlowHeader } from "@/components/FlowHeader";
import { CreditNote, useCreateNote } from "./CreditNote";
import { track } from "@/lib/analytics";
import { uploadPhoto } from "@/lib/photos";
import { saveNewWrap } from "@/lib/wrap/new-wrap";
import { emptyValues, exampleValues, type Field, FORMS, type FormValues, generateManualWrap, type ManualKind, MONTH_LABELS, type Row } from "@/lib/wrap/manual";

type ListField = Extract<Field, { kind: "list" }>;

/** The create screen of every wrap made from a form. */
export function FormFlow({ kind }: { kind: ManualKind }) {
  return (
    <CreditNote>
      <Form kind={kind} />
    </CreditNote>
  );
}

function Form({ kind }: { kind: ManualKind }) {
  const spec = FORMS[kind];
  const router = useRouter();
  const note = useCreateNote();
  const [values, setValues] = useState<FormValues>(() => emptyValues(spec));
  // One section per screen: fill a part, go to the next, skip what does not apply.
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The wrap's id is needed early, to attach photos to it.
  const wrapId = useRef<string | null>(null);
  const id = () => (wrapId.current ??= crypto.randomUUID());
  const steps = useRef<HTMLElement>(null);

  // On a phone the row of steps scrolls: the current one stays in view.
  useEffect(() => {
    steps.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [step]);

  const sections = spec.sections;
  const last = sections.length - 1;
  const section = sections[step];
  const set = (key: string, value: string | Row[]) => setValues((v) => ({ ...v, [key]: value }));
  const missingIn = (index: number) => sections[index].fields.filter((f) => "required" in f && f.required && !(values[f.key] as string).trim());
  const optional = (index: number) => !sections[index].fields.some((f) => "required" in f && f.required);
  const filled = section.fields.some((f) => isFilled(values[f.key]));

  function go(to: number) {
    // Moving forward past a step that still misses a required answer stops on that step.
    for (let i = step; i < to; i++) {
      const missing = missingIn(i);
      if (missing.length) {
        setStep(i);
        setError(`Il manque : ${missing.map((f) => f.label.toLowerCase()).join(", ")}.`);
        return;
      }
    }
    setError(null);
    setStep(Math.max(0, Math.min(last, to)));
    window.scrollTo({ top: 0 });
  }

  async function create() {
    const blocking = sections.findIndex((_, i) => missingIn(i).length > 0);
    if (blocking >= 0) {
      setStep(blocking);
      setError(`Il manque : ${missingIn(blocking).map((f) => f.label.toLowerCase()).join(", ")}.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const wrap = generateManualWrap({ id: id(), kind, values });
      await saveNewWrap(wrap);
      track("wrap_generated", { type: kind, slides: wrap.slides.length });
      router.push(`/editeur/${wrap.id}`);
    } catch {
      setError("Le Wrap n'a pas pu être créé. Réessayez.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-white pb-28">
      <FlowHeader step={2} backHref={step === 0 ? "/creer" : undefined} onBack={step > 0 ? () => go(step - 1) : undefined} />
      <main className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 sm:pt-8">
        <nav ref={steps} aria-label="Étapes du formulaire" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {sections.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => go(i)}
              aria-current={i === step ? "step" : undefined}
              className={`flex shrink-0 items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-xs font-bold transition-colors ${
                i === step ? "bg-ink text-white" : i < step ? "bg-brand-soft text-brand-deep" : "bg-surface text-muted hover:bg-line/70"
              }`}
            >
              <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${i === step ? "bg-brand text-white" : i < step ? "bg-brand text-white" : "bg-white text-muted"}`}>
                {i < step ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
              </span>
              {s.title}
            </button>
          ))}
        </nav>

        {step === 0 && (
          <div className="mt-6">
            <h1 className="display text-4xl sm:text-5xl">{spec.title}</h1>
            <p className="mt-3 max-w-xl text-muted">{spec.intro}</p>
            <button type="button" onClick={() => setValues(exampleValues(spec))} className="btn btn-secondary mt-5 py-2.5 text-sm">
              <Wand2 className="h-4 w-4" />
              Remplir avec un exemple
            </button>
          </div>
        )}

        <section key={section.title} className="panel animate-fade-up mt-6 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs font-bold text-white">{step + 1}</span>
            <h2 className="display text-2xl">{section.title}</h2>
            {optional(step) && <span className="chip bg-white text-xs text-muted ring-1 ring-line">Facultatif</span>}
          </div>
          {section.text && <p className="mt-2 text-sm text-muted">{section.text}</p>}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {section.fields.map((field) => (
              <div key={field.key} className={field.kind === "text" || field.kind === "number" || field.kind === "date" ? "" : "sm:col-span-2"}>
                <FieldInput field={field} value={values[field.key]} onChange={(v) => set(field.key, v)} wrapId={id} />
              </div>
            ))}
          </div>
        </section>
        {error && <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="flex min-w-0 items-center gap-2 text-xs leading-snug text-muted sm:text-sm">
            <Sparkles className="hidden h-4 w-4 shrink-0 sm:block" />
            <span className="line-clamp-2">{step === last ? note : `Étape ${step + 1} sur ${sections.length}${optional(step) ? " · vous pouvez la passer" : ""}`}</span>
          </p>
          <button type="button" disabled={busy} onClick={() => (step === last ? void create() : go(step + 1))} className="btn btn-primary shrink-0 px-4 sm:px-6">
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
            {step === last ? "Créer mon Wrap" : optional(step) && !filled ? "Passer" : "Suivant"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Whether the user has typed something in a field (a list counts when one of its rows has something). */
function isFilled(value: string | Row[] | undefined) {
  if (Array.isArray(value)) return value.some((row) => Object.values(row).some((v) => v?.trim()));
  return !!value?.trim();
}

function FieldInput({ field, value, onChange, wrapId }: { field: Field; value: string | Row[] | undefined; onChange: (value: string | Row[]) => void; wrapId: () => string }) {
  if (field.kind === "list") return <ListInput field={field} rows={Array.isArray(value) ? value : []} onChange={onChange} wrapId={wrapId} />;
  if (field.kind === "months") return <MonthsInput label={field.label} hint={field.hint} rows={Array.isArray(value) ? value : []} onChange={onChange} />;
  const text = typeof value === "string" ? value : "";
  if (field.kind === "photo") {
    return (
      <div>
        <span className="text-sm font-semibold">{field.label}</span>
        <div className="mt-1.5">
          <PhotoInput url={text} onChange={onChange} wrapId={wrapId} />
        </div>
      </div>
    );
  }
  return (
    <label className="block">
      <span className="text-sm font-semibold">
        {field.label}
        {field.required && <span className="text-brand"> *</span>}
      </span>
      {field.kind === "textarea" ? (
        <textarea className="field mt-1.5 min-h-24 resize-y" value={text} maxLength={field.maxLength ?? 240} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          className="field mt-1.5"
          type={field.kind === "date" ? "date" : "text"}
          inputMode={field.kind === "number" ? "numeric" : undefined}
          value={text}
          maxLength={field.maxLength ?? 80}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {field.hint && <span className="mt-1 block text-xs text-muted">{field.hint}</span>}
    </label>
  );
}

export function PhotoInput({ url, onChange, wrapId, compact }: { url: string; onChange: (url: string) => void; wrapId: () => string; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex items-center gap-3">
      {url ? (
        <span className="relative shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the user's own photo */}
          <img src={url} alt="" className={`rounded-xl object-cover ${compact ? "h-11 w-11" : "h-16 w-16"}`} />
          <button type="button" aria-label="Retirer la photo" onClick={() => onChange("")} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ink text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </span>
      ) : null}
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={`btn btn-secondary text-sm ${compact ? "px-3 py-2" : "py-2.5"}`}>
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        {url ? "Changer" : compact ? "Photo" : "Choisir une photo"}
      </button>
      {failed && <span className="text-xs text-red-700">Photo illisible.</span>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          setFailed(false);
          try {
            onChange(await uploadPhoto(file, wrapId()));
          } catch {
            setFailed(true);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function ListInput({ field, rows, onChange, wrapId }: { field: ListField; rows: Row[]; onChange: (rows: Row[]) => void; wrapId: () => string }) {
  const blank = () => Object.fromEntries(field.columns.map((c) => [c.key, ""]));
  const patch = (index: number, key: string, value: string) => onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  const first = field.columns[0].key;
  const unused = (field.suggestions ?? []).filter((s) => !rows.some((row) => row[first]?.trim() === s[first] || Object.entries(s).every(([k, v]) => row[k]?.trim() === v)));
  const add = (seed: Row = {}) => {
    const emptyIndex = rows.findIndex((row) => Object.values(row).every((v) => !v?.trim()));
    if (Object.keys(seed).length && emptyIndex >= 0) onChange(rows.map((row, i) => (i === emptyIndex ? { ...row, ...seed } : row)));
    else if (rows.length < field.max) onChange([...rows, { ...blank(), ...seed }]);
  };
  const single = field.columns.length === 1;
  return (
    <div>
      <span className="text-sm font-semibold">{field.label}</span>
      {field.hint && <p className="mt-1 text-xs text-muted">{field.hint}</p>}
      <ul className="mt-2 grid gap-2">
        {rows.map((row, i) => (
          <li key={i} className="flex items-start gap-2 rounded-2xl bg-white p-3">
            <span className="mt-2.5 w-5 shrink-0 text-center text-xs font-bold text-muted">{i + 1}</span>
            <div className={`grid min-w-0 flex-1 gap-2 ${single ? "" : "sm:grid-cols-2"}`}>
              {field.columns.map((column) =>
                column.kind === "photo" ? (
                  <PhotoInput key={column.key} compact url={row[column.key] ?? ""} onChange={(url) => patch(i, column.key, url)} wrapId={wrapId} />
                ) : column.kind === "textarea" ? (
                  <textarea
                    key={column.key}
                    aria-label={column.label}
                    className="field min-h-11 resize-y py-2 text-sm sm:col-span-2"
                    rows={1}
                    maxLength={160}
                    placeholder={column.label}
                    value={row[column.key] ?? ""}
                    onChange={(e) => patch(i, column.key, e.target.value)}
                  />
                ) : (
                  <input
                    key={column.key}
                    aria-label={column.label}
                    className="field py-2 text-sm"
                    inputMode={column.kind === "number" ? "numeric" : undefined}
                    maxLength={column.kind === "number" ? 14 : 70}
                    placeholder={column.placeholder ? `${column.label} · ex. ${column.placeholder}` : column.label}
                    value={row[column.key] ?? ""}
                    onChange={(e) => patch(i, column.key, e.target.value)}
                  />
                ),
              )}
            </div>
            <button
              type="button"
              aria-label="Supprimer la ligne"
              disabled={rows.length <= 1}
              onClick={() => onChange(rows.filter((_, index) => index !== i))}
              className="btn btn-ghost mt-0.5 h-9 w-9 shrink-0 p-0 text-muted"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={rows.length >= field.max} onClick={() => add()} className="btn btn-secondary py-2 text-sm">
          <Plus className="h-4 w-4" />
          {field.addLabel}
        </button>
        {unused.slice(0, 5).map((suggestion) => (
          <button key={Object.values(suggestion).join("|")} type="button" onClick={() => add(suggestion)} className="chip bg-white text-ink ring-1 ring-line hover:bg-brand-soft">
            <Plus className="h-3 w-3" />
            {Object.values(suggestion)[0]}
          </button>
        ))}
      </div>
    </div>
  );
}

function MonthsInput({ label, hint, rows, onChange }: { label: string; hint?: string; rows: Row[]; onChange: (rows: Row[]) => void }) {
  const values = MONTH_LABELS.map((_, i) => rows[i]?.value ?? "");
  const setAt = (index: number, incoming: string[]) => {
    const next = [...values];
    incoming.forEach((v, offset) => {
      if (index + offset < 12) next[index + offset] = v;
    });
    onChange(next.map((value) => ({ value })));
  };
  return (
    <div>
      <span className="text-sm font-semibold">{label}</span>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {MONTH_LABELS.map((month, i) => (
          <label key={month} className="block">
            <span className="text-xs text-muted">{month}</span>
            <input
              className="field mt-1 px-2.5 py-2 text-sm"
              inputMode="numeric"
              maxLength={12}
              value={values[i]}
              onChange={(e) => setAt(i, [e.target.value])}
              onPaste={(e) => {
                // A row or a column copied from a spreadsheet fills the following months.
                const cells = e.clipboardData
                  .getData("text")
                  .split(/[\t\n\r;]+/)
                  .map((cell) => cell.trim())
                  .filter(Boolean);
                if (cells.length > 1) {
                  e.preventDefault();
                  setAt(i, cells);
                }
              }}
            />
          </label>
        ))}
      </div>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </div>
  );
}
