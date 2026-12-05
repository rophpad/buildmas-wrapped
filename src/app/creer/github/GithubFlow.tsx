"use client";

import { AlertCircle, ArrowRight, Bot, CalendarDays, Check, LoaderCircle, ShieldCheck, Swords, UsersRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CreditNote, useCreateNote } from "@/components/create/CreditNote";
import { FlowHeader } from "@/components/FlowHeader";
import { track } from "@/lib/analytics";
import { fetchAiSignals, fetchHistory, fetchRepo, fetchUser, GithubError, parseLogin, parseRepo, userRepos, watchWaiting } from "@/lib/github/api";
import { devStats, repoStats, type DevStats } from "@/lib/github/stats";
import { generateGithubWrap, type GithubMode, type GithubSource } from "@/lib/wrap/github";
import { saveNewWrap } from "@/lib/wrap/new-wrap";

const YEAR = 2026;

const MODES: { mode: GithubMode; title: string; text: string; icon: typeof Bot }[] = [
  { mode: "solo", title: "Mon année", text: "Séries, pauses, commits de nuit, messages de commit : votre année sans filtre.", icon: CalendarDays },
  { mode: "ai", title: "Moi & l'IA", text: "Avant et après les agents : commits co-signés par une IA, dépôts lancés, clés oubliées.", icon: Bot },
  { mode: "duel", title: "Duel", text: "Deux comptes, sept rounds, un seul gagnant. À envoyer à votre collègue.", icon: Swords },
  { mode: "repo", title: "Dépôt d'équipe", text: "Le podium, les trophées et le robot du mois d'un dépôt public.", icon: UsersRound },
];

const LOADING_LINES = ["Lecture du profil", "Lecture des commits", "Calcul des séries", "Recherche des co-signatures", "Mise en page des slides"];

/** What went wrong, in the visitor's words. */
class FlowError extends Error {}

function message(error: unknown, mode: GithubMode) {
  if (error instanceof FlowError) return error.message;
  if (error instanceof GithubError) {
    if (error.code === "not_found") return mode === "repo" ? "Ce dépôt n'existe pas, ou il est privé." : "Ce compte GitHub n'existe pas.";
    if (error.code === "rate_limit") return "GitHub limite le nombre de lectures depuis votre connexion. Patientez quelques minutes, puis réessayez.";
    return "GitHub ne répond pas. Vérifiez votre connexion, puis réessayez.";
  }
  return "Le Wrap n'a pas pu être créé. Réessayez.";
}

export function GithubFlow() {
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
  const asked = params.get("mode");
  const [mode, setMode] = useState<GithubMode>(MODES.some((m) => m.mode === asked) ? (asked as GithubMode) : "solo");
  const [login, setLogin] = useState("");
  const [rival, setRival] = useState("");
  const [repo, setRepo] = useState("");
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState(0);
  const [error, setError] = useState<string | null>(null);
  /** Seconds left while GitHub's per-minute quota refills. */
  const [waiting, setWaiting] = useState<number | null>(null);

  useEffect(() => {
    track("type_selected", { type: "github" });
    watchWaiting(setWaiting);
    return () => watchWaiting(null);
  }, []);

  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setLine((n) => Math.min(n + 1, LOADING_LINES.length - 1)), 1400);
    return () => clearInterval(id);
  }, [busy]);

  /** `depth`: a duel reads less of each account; the AI wrap also reads the years before and the latest repositories' files. */
  async function developer(input: string, today: string, depth: "light" | "full" | "ai"): Promise<DevStats> {
    const reading = fetchUser(input, YEAR, depth === "light" ? { commitPages: 2, counts: false } : undefined);
    // Read while the account is: the years before need only its name, the files only its list of repositories.
    const extras =
      depth === "ai"
        ? Promise.all([
            fetchHistory(input, YEAR),
            userRepos(input)
              .then((repos) => fetchAiSignals(repos, YEAR))
              .catch(() => null),
          ])
        : null;
    const data = await reading;
    if (data.profile.organization) throw new FlowError(`@${data.profile.login} est une organisation. Indiquez un compte personnel, ou choisissez « Dépôt d'équipe ».`);
    const [history, signals] = extras ? await extras : [[], null];
    const dev = devStats(data, YEAR, today, { history, signals });
    if (dev.calendar.total === 0 && dev.commits.count === 0) throw new FlowError(`@${dev.login} n'a aucune activité publique en ${YEAR}.`);
    return dev;
  }

  async function source(today: string): Promise<GithubSource> {
    if (mode === "repo") {
      if (!parseRepo(repo)) throw new FlowError("Indiquez le dépôt sous la forme propriétaire/nom, ou collez son lien.");
      const stats = repoStats(await fetchRepo(repo, YEAR), YEAR);
      if (stats.commits === 0) throw new FlowError(`Ce dépôt n'a aucun commit en ${YEAR}.`);
      return { mode, repo: stats };
    }
    const first = parseLogin(login);
    if (!first) throw new FlowError("Indiquez un nom d'utilisateur GitHub, ou collez le lien du profil.");
    if (mode !== "duel") return { mode, dev: await developer(first, today, mode === "ai" ? "ai" : "full") };
    const second = parseLogin(rival);
    if (!second) throw new FlowError("Indiquez le nom d'utilisateur de l'adversaire.");
    if (first.toLowerCase() === second.toLowerCase()) throw new FlowError("Un duel contre soi-même ? Indiquez deux comptes différents.");
    // Side by side. Their searches still leave one after the other: GitHub allows few per minute.
    const [a, b] = await Promise.all([developer(first, today, "light"), developer(second, today, "light")]);
    return { mode, a, b };
  }

  async function create() {
    if (busy) return;
    setBusy(true);
    setLine(0);
    setError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const wrap = generateGithubWrap({ id: crypto.randomUUID(), ...(await source(today)) });
      await saveNewWrap(wrap);
      track("wrap_generated", { type: "github", mode, slides: wrap.slides.length });
      router.push(`/editeur/${wrap.id}`);
    } catch (caught) {
      setError(message(caught, mode));
      setBusy(false);
    }
  }

  const choose = (next: GithubMode) => {
    if (busy) return;
    setMode(next);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-white pb-28">
      <FlowHeader step={2} backHref="/creer" />
      <form
        className="mx-auto max-w-3xl px-4 pt-10 sm:px-6"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <h1 className="display text-4xl sm:text-5xl">Votre Wrap GitHub</h1>
        <p className="mt-3 max-w-xl text-muted">Pas le récap que GitHub vous envoie : celui qui dit à quelle heure vous codez vraiment, et qui écrit vos commits.</p>

        <div className="mt-8 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Type de Wrap GitHub">
          {MODES.map(({ mode: key, title, text, icon: Icon }) => {
            const selected = key === mode;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => choose(key)}
                className={`flex items-start gap-3 rounded-2xl p-4 text-left transition-colors ${selected ? "bg-brand-soft shadow-[inset_0_0_0_2px_var(--color-brand)]" : "shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-surface"}`}
              >
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${selected ? "bg-brand text-white" : "bg-ink text-white"}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="display block text-xl">{title}</span>
                  <span className="mt-0.5 block text-sm text-muted">{text}</span>
                </span>
                {selected && <Check className="h-5 w-5 shrink-0 text-brand-deep" />}
              </button>
            );
          })}
        </div>

        <section className="panel mt-4 p-5 sm:p-6">
          {mode === "repo" ? (
            <Input label="Dépôt public" value={repo} onChange={setRepo} placeholder="honojs/hono" hint="Sous la forme propriétaire/nom, ou le lien du dépôt." disabled={busy} />
          ) : (
            <div className={mode === "duel" ? "grid gap-4 sm:grid-cols-2" : ""}>
              <Input
                label={mode === "duel" ? "Premier compte" : "Nom d'utilisateur GitHub"}
                value={login}
                onChange={setLogin}
                placeholder="torvalds"
                hint={mode === "duel" ? undefined : "Le vôtre, ou celui de quelqu'un à qui l'offrir. Un lien de profil fonctionne aussi."}
                disabled={busy}
              />
              {mode === "duel" && <Input label="Son adversaire" value={rival} onChange={setRival} placeholder="octocat" disabled={busy} />}
            </div>
          )}
          <p className="mt-4 flex items-start gap-2 text-xs text-muted">
            <ShieldCheck className="mt-px h-4 w-4 shrink-0" />
            Aucune connexion à GitHub n&apos;est demandée. Seules les données publiques de {YEAR} sont lues, depuis votre navigateur : les dépôts privés ne sont jamais vus.
          </p>
        </section>

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="mt-px h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <p className="line-clamp-2 min-w-0 text-xs leading-snug text-muted sm:text-sm" aria-live="polite">
              {!busy ? note : waiting !== null ? `GitHub fait patienter : reprise dans ${waiting} s` : `${LOADING_LINES[line]}…`}
            </p>
            <button type="submit" disabled={busy} className="btn btn-primary shrink-0 px-4 sm:px-6">
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
              Créer mon Wrap
              {!busy && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function Input({ label, value, onChange, placeholder, hint, disabled }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; hint?: string; disabled: boolean }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <input
        className="field mt-1.5"
        type="text"
        value={value}
        maxLength={120}
        placeholder={placeholder}
        disabled={disabled}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
