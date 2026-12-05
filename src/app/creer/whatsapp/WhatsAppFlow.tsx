"use client";

import { AlertCircle, ArrowRight, FileText, Heart, LoaderCircle, LockKeyhole, ShieldCheck, Sparkles, UploadCloud, UserMinus, UserPlus, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ExportGuide } from "@/components/ExportGuide";
import { CreditNote, useCreateNote } from "@/components/create/CreditNote";
import { FlowHeader } from "@/components/FlowHeader";
import { track } from "@/lib/analytics";
import { formatNumber, initials } from "@/lib/format";
import { generateWrap } from "@/lib/wrap/generate";
import { saveNewWrap } from "@/lib/wrap/new-wrap";
import { defaultStyle, stylesFor } from "@/lib/wrap/styles";
import { StylePicker } from "@/components/create/StylePicker";
import { ShareFromWhatsApp } from "@/components/create/ShareFromWhatsApp";
import { takeSharedFile } from "@/lib/shared-file";
import type { Person } from "@/lib/wrap/types";
import type { DateOrder } from "@/lib/whatsapp/parse";
import { useChatWorker, WorkerError } from "@/lib/whatsapp/use-chat-worker";
import type { ChatSummary } from "@/lib/whatsapp/worker";

type Step = "upload" | "parsing" | "order" | "people" | "generating";
type Row = { index: number; name: string; messages: number; displayName: string; mergeInto: number | null; excluded: boolean };

const YEAR = "2026";
const LOADING_LINES = ["Lecture des messages", "Recherche de vos emojis", "Calcul de vos séries", "Mise en page des slides", "Dernières retouches"];
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const AVATAR_COLORS = ["bg-rose-100 text-rose-700", "bg-sky-100 text-sky-700", "bg-amber-100 text-amber-700", "bg-emerald-100 text-emerald-700", "bg-violet-100 text-violet-700"];

export function WhatsAppFlow() {
  return (
    <CreditNote>
      <Flow />
    </CreditNote>
  );
}

function Flow() {
  const router = useRouter();
  const note = useCreateNote();
  const params = useSearchParams();
  const [type, setType] = useState<"couple" | "group">(params.get("type") === "group" ? "group" : "couple");
  const worker = useChatWorker();
  const [step, setStep] = useState<Step>("upload");
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ChatSummary | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [groupName, setGroupName] = useState("");
  const [style, setStyle] = useState(defaultStyle("couple").id);
  const [useInitials, setUseInitials] = useState(false);
  const [period, setPeriod] = useState({ from: `${YEAR}-01-01`, to: `${YEAR}-12-31` });
  const [loadingLine, setLoadingLine] = useState(0);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  /** The file needed the "which date order?" question, so going back from the names returns to it. */
  const askedOrder = useRef(false);
  /** History entries added by this flow, so the browser's back button walks the steps too. */
  const pushed = useRef(0);

  useEffect(() => {
    track("type_selected", { type });
  }, [type]);

  function stepBack() {
    const toOrder = askedOrder.current;
    setError(null);
    setStep((current) => (current === "people" ? (toOrder ? "order" : "upload") : current === "order" ? "upload" : current));
  }

  // The browser's (or the phone's) back button goes to the previous step instead of leaving the flow.
  useEffect(() => {
    const onPop = () => {
      if (pushed.current <= 0) return;
      pushed.current -= 1;
      stepBack();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /** The header's back button: same as the browser's while this flow has history entries. */
  function goBack() {
    if (pushed.current > 0) window.history.back();
    else stepBack();
  }

  useEffect(() => {
    if (step !== "generating") return;
    const id = setInterval(() => setLoadingLine((n) => Math.min(n + 1, LOADING_LINES.length - 1)), 520);
    return () => clearInterval(id);
  }, [step]);

  function applySummary(s: ChatSummary) {
    setSummary(s);
    setRows(
      s.senders
        .map((sender, index) => ({ index, name: sender.name, messages: sender.messages, displayName: sender.name, mergeInto: null, excluded: false }))
        .sort((a, b) => b.messages - a.messages),
    );
    if (s.lastAt) {
      const lastYear = new Date(s.lastAt).getUTCFullYear();
      if (lastYear < Number(YEAR)) setPeriod({ from: `${lastYear}-01-01`, to: `${lastYear}-12-31` });
    }
    if (s.senders.length > 3 && type === "couple") setType("group");
    if (s.format.ambiguous) askedOrder.current = true;
    setStep(s.format.ambiguous ? "order" : "people");
    window.history.pushState(null, "", window.location.href);
    pushed.current += 1;
  }

  async function onFile(file: File) {
    setError(null);
    askedOrder.current = false;
    setStep("parsing");
    track("upload_started", { size: Math.round(file.size / 1024) });
    try {
      const result = await worker.parse(await file.arrayBuffer(), file.name);
      track("parse_succeeded", { platform: result.summary.format.platform, order: result.summary.format.dateOrder, ms: result.ms });
      if (result.summary.messageCount === 0) throw new WorkerError("empty", "Aucun message trouvé dans ce fichier.");
      applySummary(result.summary);
    } catch (e) {
      const code = e instanceof WorkerError ? e.code : "unknown";
      track("parse_failed", { code });
      setError(
        code === "not_whatsapp"
          ? "Ce fichier ne ressemble pas à une discussion WhatsApp exportée. Choisissez le fichier .txt ou .zip créé par WhatsApp."
          : e instanceof Error
            ? e.message
            : "Le fichier n'a pas pu être lu.",
      );
      setStep("upload");
    }
  }

  // A chat shared from WhatsApp to the installed app (public/sw.js kept it on the device).
  const shared = params.get("partage");
  useEffect(() => {
    if (!shared) return;
    window.history.replaceState(null, "", window.location.pathname + (type === "group" ? "?type=group" : ""));
    void takeSharedFile().then((file) => {
      if (file) void onFile(file);
      else setError("Le fichier partagé depuis WhatsApp n'a pas pu être lu. Choisissez-le ci-dessous.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared]);

  async function chooseOrder(order: DateOrder) {
    setStep("parsing");
    const result = await worker.reparse(order);
    applySummary({ ...result.summary, format: { ...result.summary.format, ambiguous: false } });
  }

  const active = rows.filter((r) => !r.excluded && r.mergeInto === null);
  const tooMany = type === "couple" && active.length > 2;
  const tooFew = active.length < 2;

  function update(index: number, patch: Partial<Row>) {
    setRows((current) => current.map((r) => (r.index === index ? { ...r, ...patch } : r)));
  }

  async function generate() {
    if (!summary) return;
    setStep("generating");
    setLoadingLine(0);
    const started = Date.now();
    const rootOf = (i: number): number => {
      const row = rows.find((r) => r.index === i)!;
      return row.mergeInto === null ? i : rootOf(row.mergeInto);
    };
    const mapping = summary.senders.map((_, i) => {
      const root = rootOf(i);
      const rootRow = rows.find((r) => r.index === root)!;
      const row = rows.find((r) => r.index === i)!;
      return row.excluded || rootRow.excluded ? null : `p${root}`;
    });
    const people: Person[] = active.map((r) => ({
      id: `p${r.index}`,
      displayName: (useInitials ? initials(r.displayName) : r.displayName).trim() || r.name,
    }));
    try {
      const { stats } = await worker.stats({ mapping, period });
      if (!stats.totalMessages) {
        setError("Aucun message sur cette période. Changez les dates.");
        setStep("people");
        return;
      }
      const id = crypto.randomUUID();
      const title = type === "group" ? groupName.trim() || "Notre groupe" : people.map((p) => p.displayName).join(" & ");
      const wrap = generateWrap({ id, type, title, stats, people, style: type === "couple" ? style : undefined });
      await saveNewWrap(wrap);
      track("wrap_generated", { type, slides: wrap.slides.length, style: wrap.style ?? "" });
      const wait = Math.max(0, 2600 - (Date.now() - started));
      setTimeout(() => router.push(`/editeur/${id}`), wait);
    } catch (e) {
      setError(e instanceof Error ? e.message : "La génération a échoué.");
      setStep("people");
    }
  }

  if (step === "generating") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
        <span className="bg-brand-gradient grid h-16 w-16 place-items-center rounded-2xl text-ink shadow-float">
          <Sparkles className="h-7 w-7 animate-pulse" />
        </span>
        <h1 className="mt-6 display text-4xl">Création de votre Wrap</h1>
        <ul className="mt-6 grid w-64 gap-2.5 text-left text-sm">
          {LOADING_LINES.map((line, i) => (
            <li key={line} className={`flex items-center gap-2.5 transition-opacity ${i > loadingLine ? "opacity-30" : ""}`}>
              {i < loadingLine ? (
                <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-[11px] text-white">✓</span>
              ) : i === loadingLine ? (
                <LoaderCircle className="h-5 w-5 animate-spin text-brand-deep" />
              ) : (
                <span className="h-5 w-5 rounded-full border-2 border-line" />
              )}
              {line}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const stepNumber = step === "upload" || step === "parsing" ? 2 : 3;

  return (
    <div className="min-h-screen bg-white">
      <FlowHeader step={stepNumber} backHref="/creer" onBack={step === "order" || step === "people" ? goBack : undefined} />
      <main className="mx-auto max-w-3xl px-4 pb-28 pt-8 sm:px-6">
        <div className="inline-flex rounded-lg bg-surface p-1">
          {(["couple", "group"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${type === t ? "bg-white shadow-soft" : "text-muted hover:text-ink"}`}
            >
              {t === "couple" ? <Heart className="h-4 w-4" /> : <UsersRound className="h-4 w-4" />}
              {t === "couple" ? "Couple" : "Groupe"}
            </button>
          ))}
        </div>

        {(step === "upload" || step === "parsing") && (
          <section>
            <h1 className="mt-6 display text-5xl">Importez votre discussion</h1>
            <p className="mt-2 text-muted">Exportez-la depuis WhatsApp, puis choisissez le fichier.</p>

            <ShareFromWhatsApp />

            <div className="mt-6">
              <ExportGuide />
            </div>

            <div
              className={`mt-6 flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
                dragging ? "border-brand bg-brand-soft" : "border-line bg-white"
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files[0];
                if (file) void onFile(file);
              }}
            >
              {step === "parsing" ? (
                <>
                  <LoaderCircle className="h-10 w-10 animate-spin text-brand-deep" />
                  <p className="font-semibold">Lecture du fichier…</p>
                  <p className="text-sm text-muted">Tout se passe sur votre appareil.</p>
                </>
              ) : (
                <>
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
                    <UploadCloud className="h-7 w-7" />
                  </span>
                  <p className="font-semibold">Glissez le fichier ici, ou</p>
                  <button type="button" onClick={() => fileInput.current?.click()} className="btn btn-primary">
                    <FileText className="h-4 w-4" />
                    Choisir le fichier
                  </button>
                  <p className="text-xs text-muted">.txt ou .zip exporté par WhatsApp · les photos du .zip sont ignorées</p>
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".txt,.zip,text/plain,application/zip,application/x-zip-compressed,application/octet-stream"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void onFile(file);
                      e.target.value = "";
                    }}
                  />
                </>
              )}
            </div>

            {error && (
              <div role="alert" className="mt-4 flex gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <p>
                  {error}{" "}
                  <Link href="/guide-whatsapp" className="font-semibold underline">
                    Revoir le guide
                  </Link>
                </p>
              </div>
            )}
            <PrivacyNote />
          </section>
        )}

        {step === "order" && summary && (
          <section className="mt-6">
            <h1 className="display text-5xl">Une petite question</h1>
            <p className="mt-2 text-muted">
              Dans votre fichier, la date <strong className="rounded bg-surface px-1.5 py-0.5 text-ink">{summary.sampleDate}</strong> veut dire :
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {(() => {
                const [a, b] = summary.sampleDate.split("/").map(Number);
                return (
                  <>
                    <button type="button" className="card p-5 text-left font-semibold hover:shadow-float" onClick={() => void chooseOrder("DMY")}>
                      {a} {MONTHS[b - 1]}
                    </button>
                    <button type="button" className="card p-5 text-left font-semibold hover:shadow-float" onClick={() => void chooseOrder("MDY")}>
                      {b} {MONTHS[a - 1]}
                    </button>
                  </>
                );
              })()}
            </div>
          </section>
        )}

        {step === "people" && summary && (
          <section>
            <h1 className="mt-6 display text-5xl">Qui est qui ?</h1>
            <p className="mt-2 text-muted">
              {formatNumber(summary.messageCount)} messages trouvés. Renommez, fusionnez (même personne, deux numéros) ou excluez.
            </p>

            {type === "group" && (
              <label className="mt-6 block">
                <span className="text-sm font-medium">Nom du groupe</span>
                <input className="field mt-1.5" value={groupName} placeholder="La famille Agbo" maxLength={40} onChange={(e) => setGroupName(e.target.value)} />
              </label>
            )}

            <ul className="card mt-6 divide-y divide-line overflow-hidden">
              {rows.map((row, i) => {
                const off = row.excluded || row.mergeInto !== null;
                return (
                  <li key={row.index} className={`flex flex-wrap items-center gap-3 p-4 ${off ? "bg-surface" : ""}`}>
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold ${off ? "bg-line text-muted" : AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>
                      {row.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 1).toUpperCase() || "?"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <input
                        aria-label={`Nom affiché pour ${row.name}`}
                        className="field py-2"
                        value={row.displayName}
                        maxLength={30}
                        disabled={off}
                        onChange={(e) => update(row.index, { displayName: e.target.value })}
                      />
                      <p className="mt-1 truncate text-xs text-muted">
                        {row.name} · {formatNumber(row.messages)} messages
                      </p>
                    </div>
                    <div className="flex w-full items-center gap-2 sm:w-auto">
                      <select
                        className="field w-auto flex-1 py-2 text-sm sm:max-w-52"
                        value={row.mergeInto ?? ""}
                        disabled={row.excluded}
                        onChange={(e) => update(row.index, { mergeInto: e.target.value === "" ? null : Number(e.target.value) })}
                      >
                        <option value="">Personne distincte</option>
                        {rows
                          .filter((r) => r.index !== row.index && r.mergeInto === null)
                          .map((r) => (
                            <option key={r.index} value={r.index}>
                              Même personne que {r.displayName}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => update(row.index, { excluded: !row.excluded })}
                        title={row.excluded ? "Réintégrer" : "Exclure"}
                        className="btn btn-secondary px-3 py-2 text-sm"
                      >
                        {row.excluded ? <UserPlus className="h-4 w-4" /> : <UserMinus className="h-4 w-4" />}
                        <span className="hidden sm:inline">{row.excluded ? "Réintégrer" : "Exclure"}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {type === "group" && (
              <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                <p>Vous allez partager des statistiques sur d&apos;autres personnes. Pensez à elles.</p>
                <label className="mt-3 flex items-center gap-2 font-medium">
                  <input type="checkbox" className="h-4 w-4 accent-brand" checked={useInitials} onChange={(e) => setUseInitials(e.target.checked)} />
                  Remplacer les noms par des initiales
                </label>
              </div>
            )}

            {type === "couple" && (
              <>
                <h2 className="mt-8 text-sm font-semibold">Style</h2>
                <p className="mt-1 text-xs text-muted">Vous pourrez en changer dans l&apos;éditeur.</p>
                <div className="mt-3">
                  <StylePicker styles={stylesFor("couple")} value={style} onChange={setStyle} />
                </div>
              </>
            )}

            <h2 className="mt-8 text-sm font-semibold">Période</h2>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label>
                <span className="text-xs text-muted">Du</span>
                <input type="date" className="field mt-1" value={period.from} onChange={(e) => setPeriod((p) => ({ ...p, from: e.target.value }))} />
              </label>
              <label>
                <span className="text-xs text-muted">Au</span>
                <input type="date" className="field mt-1" value={period.to} onChange={(e) => setPeriod((p) => ({ ...p, to: e.target.value }))} />
              </label>
            </div>

            {tooMany && (
              <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">
                Un Wrap couple compte 2 personnes. Excluez les autres, ou{" "}
                <button type="button" className="font-semibold underline" onClick={() => setType("group")}>
                  passez en Wrap groupe
                </button>
                .
              </p>
            )}
            {error && <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}

            <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white/95 backdrop-blur">
              <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <p className="line-clamp-2 min-w-0 text-xs leading-snug text-muted sm:text-sm">
                  {active.length} personne{active.length > 1 ? "s" : ""} · {note}
                </p>
                <button type="button" disabled={tooMany || tooFew || period.from > period.to} onClick={() => void generate()} className="btn btn-primary shrink-0 px-4 sm:px-5">
                  Générer mon Wrap
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function PrivacyNote() {
  return (
    <div className="mt-6 flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
      <ShieldCheck className="h-5 w-5 shrink-0" />
      <p>
        <strong>Rien ne quitte votre appareil.</strong> La discussion est lue dans votre navigateur, jamais envoyée. Personne ne lit vos messages, pas même une IA.{" "}
        <Link href="/confidentialite" className="inline-flex items-center gap-1 font-semibold underline">
          <LockKeyhole className="h-3 w-3" />
          Ce qui est stocké
        </Link>
      </p>
    </div>
  );
}
