import { BadgeCheck, CalendarClock, Link2, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site";
import { formatDay, formatPrice } from "@/lib/format";
import { BUSINESS_PASS } from "@/lib/pricing";
import { answersOf, businessFor, customWrapsOf, LINK_KINDS, linkTarget, linkTotals, type LinkTotals, ownerLinks, passActive, wrapsUsed } from "@/lib/server/business";
import { appUrl } from "@/lib/server/config";
import { accountUser } from "@/lib/server/payments";
import type { QuizDefinition } from "@/lib/wrap/quiz";
import { SignIn } from "../../connexion/SignIn";
import { listLinkAction, toggleLinkAction } from "../actions";
import { LinkForm } from "./LinkForm";
import { LinkQr } from "./LinkQr";
import { ProfileForm } from "./ProfileForm";

export const metadata: Metadata = { title: "Espace Pro", robots: { index: false } };

const STATUS: Record<string, { label: string; tone: string }> = {
  requested: { label: "En préparation", tone: "bg-sun/30 text-ink" },
  published: { label: "Prêt", tone: "bg-mint/25 text-emerald-800" },
  rejected: { label: "Refusé", tone: "bg-red-50 text-red-800" },
};

function Counts({ month, all }: { month?: LinkTotals; all?: LinkTotals }) {
  const items: [keyof LinkTotals, string][] = [
    ["visits", "Visites"],
    ["created", "Wraps créés"],
    ["exports", "Exports"],
    ["shares", "Partages"],
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map(([key, label]) => (
        <div key={key} className="rounded-xl bg-surface p-3">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="display text-2xl">{all?.[key] ?? 0}</dd>
          <dd className="text-xs text-muted">{month?.[key] ?? 0} ce mois-ci</dd>
        </div>
      ))}
    </dl>
  );
}

/** Whether the link is in « À l'affiche », why it is hidden right now if it is, and the switch. */
function Listing({ linkId, listed, hiddenBecause }: { linkId: string; listed: boolean; hiddenBecause: string | null }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface p-3">
      <p className="text-sm">
        {listed ? (
          hiddenBecause ? (
            <>
              <span className="font-semibold">À l&apos;affiche, masqué</span> <span className="text-muted">: {hiddenBecause}.</span>
            </>
          ) : (
            <>
              <span className="font-semibold text-emerald-700">À l&apos;affiche</span> <span className="text-muted">: tout le monde peut faire ce Wrap.</span>
            </>
          )
        ) : (
          <span className="text-muted">Lien privé : seuls ceux qui ont le lien ou le QR code.</span>
        )}
      </p>
      <form action={listLinkAction}>
        <input type="hidden" name="id" value={linkId} />
        <input type="hidden" name="listed" value={listed ? "0" : "1"} />
        <button className="btn btn-ghost px-3 py-1.5 text-sm">{listed ? "Retirer de l'affiche" : "Mettre à l'affiche"}</button>
      </form>
    </div>
  );
}

/** How many people picked each answer: the question, then its options from the most picked. */
async function Answers({ linkId, definition }: { linkId: string; definition: QuizDefinition }) {
  const rows = await answersOf(linkId);
  if (!rows.length) return null;
  const questions = [
    ...(definition.roles.options.length > 1 ? [{ key: "role", title: definition.roles.title, options: definition.roles.options.map((r) => ({ id: r.id, label: r.label })) }] : []),
    ...definition.questions.map((q) => ({ key: q.key, title: q.title, options: q.choices.map((c) => ({ id: c.id, label: c.label })) })),
  ];
  return (
    <details className="rounded-xl bg-surface p-3">
      <summary className="cursor-pointer text-sm font-semibold">Les réponses de votre public</summary>
      <div className="mt-3 grid gap-4">
        {questions.map((q) => {
          const picks = rows.filter((r) => r.key === q.key);
          const total = picks.reduce((sum, r) => sum + r.count, 0);
          if (!total) return null;
          return (
            <div key={q.key}>
              <p className="text-sm font-semibold">{q.title}</p>
              <ul className="mt-1.5 grid gap-1.5">
                {picks.map((r) => (
                  <li key={r.option} className="text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="truncate">{r.option === "own" ? "Réponse libre" : (q.options.find((o) => o.id === r.option)?.label ?? r.option)}</span>
                      <span className="shrink-0 tabular-nums text-muted">{Math.round((r.count / total) * 100)} %</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${(r.count / total) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </details>
  );
}

async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { demande } = await searchParams;
  await io(); // The session is read per request.
  const user = await accountUser();
  if (!user) {
    return (
      <>
        <h1 className="display text-5xl">Espace Pro</h1>
        <p className="mt-2 text-muted">Connectez-vous avec l&apos;e-mail de votre pass. Pas de mot de passe à retenir.</p>
        <SignIn next="/pro/tableau" />
        <Link href="/pro" className="btn btn-secondary mt-4">
          Découvrir WrapCraft Pro
        </Link>
      </>
    );
  }

  const business = await businessFor(user.id);
  const active = passActive(business);
  const [used, list, totals, customs] = business ? await Promise.all([wrapsUsed(user.id), ownerLinks(user.id), linkTotals(user.id), customWrapsOf(user.id)]) : [0, [], null, []];
  const published = customs.filter((c) => c.status === "published" && c.definition);
  const kinds = [
    ...published.map((c) => ({ kind: `custom:${c.id}`, title: c.definition!.title, group: "Vos Wraps sur mesure" })),
    ...LINK_KINDS.map((k) => ({ kind: k.kind, title: k.title, group: "Les Wraps d'événement WrapCraft" })),
  ];
  const targets = await Promise.all(list.map((link) => linkTarget(link)));
  const kindTitle = (kind: string) => kinds.find((k) => k.kind === kind)?.title ?? customs.find((c) => `custom:${c.id}` === kind)?.request.event ?? kind;

  return (
    <>
      <h1 className="display text-5xl">Espace Pro</h1>
      {business?.name && <p className="mt-1 text-muted">{business.name}</p>}

      {demande === "1" && <p className="mt-4 rounded-xl bg-mint/20 p-4 text-sm font-semibold text-emerald-800">Demande envoyée. On vous écrit dès que votre Wrap sur mesure est prêt.</p>}

      <section className="card mt-6 p-5">
        {active && business?.planUntil ? (
          <>
            <p className="flex items-center gap-2 font-semibold text-emerald-700">
              <BadgeCheck className="h-5 w-5" />
              Pass actif jusqu&apos;au {formatDay(business.planUntil)}
            </p>
            <p className="mt-3 text-sm text-muted">
              {used} / {BUSINESS_PASS.wraps} Wraps offerts à votre public ce mois-ci (chaque mois de pass en donne {BUSINESS_PASS.wraps})
            </p>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (used / BUSINESS_PASS.wraps) * 100)}%` }} />
            </div>
            <Link href="/paiement?pass=business" className="btn btn-secondary mt-4">
              <CalendarClock className="h-4 w-4" />
              Ajouter 30 jours
            </Link>
          </>
        ) : (
          <>
            <p className="font-semibold">{business?.planUntil ? `Votre pass s'est terminé le ${formatDay(business.planUntil)}.` : "Vous n'avez pas encore de pass."}</p>
            <p className="mt-1 text-sm text-muted">
              Liens et QR codes vers vos Wraps, {BUSINESS_PASS.wraps} Wraps offerts à votre public par mois, Wraps sur mesure.
            </p>
            <Link href="/paiement?pass=business" className="btn btn-primary mt-4">
              Prendre le pass · {formatPrice(BUSINESS_PASS.amount)}
            </Link>
          </>
        )}
      </section>

      {business && (
        <section className="card mt-4 p-5">
          <h2 className="text-xl font-bold">Votre événement</h2>
          <div className="mt-4">
            <ProfileForm name={business.name} logo={business.logoUrl ?? ""} />
          </div>
        </section>
      )}

      {business && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <Link2 className="h-6 w-6 text-brand-deep" />
            Vos liens
          </h2>
          <p className="mt-1 text-sm text-muted">Chaque lien a son QR code. Votre public l&apos;ouvre, fait son Wrap sans compte, et le télécharge en entier.</p>
          {active && (
            <div className="card mt-4 p-5">
              <LinkForm kinds={kinds} />
            </div>
          )}
          <ul className="mt-4 grid gap-4">
            {list.map((link, i) => {
              const target = targets[i];
              return (
                <li key={link.id} className={`card grid gap-4 p-5 ${link.active ? "" : "opacity-70"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold">{link.title}</p>
                      <p className="text-sm text-muted">
                        {kindTitle(link.kind)} · créé le {formatDay(link.createdAt)}
                      </p>
                    </div>
                    <form action={toggleLinkAction}>
                      <input type="hidden" name="id" value={link.id} />
                      <input type="hidden" name="active" value={link.active ? "0" : "1"} />
                      <button className="btn btn-ghost px-3 py-1.5 text-sm">{link.active ? "Désactiver" : "Réactiver"}</button>
                    </form>
                  </div>
                  <Listing linkId={link.id} listed={link.listed} hiddenBecause={!link.active ? "le lien est désactivé" : !active ? "votre pass n'est pas actif" : used >= BUSINESS_PASS.wraps ? "les Wraps du mois sont tous utilisés" : !target ? "ce Wrap n'est plus disponible" : null} />
                  {link.active ? <LinkQr url={appUrl(`/l/${link.slug}`)} file={`wrapcraft-${link.slug}`} /> : <p className="text-sm text-muted">Ce lien est désactivé : il n&apos;ouvre plus de Wrap.</p>}
                  <Counts month={totals?.month.get(link.id)} all={totals?.all.get(link.id)} />
                  {target && <Answers linkId={link.id} definition={target.definition} />}
                </li>
              );
            })}
          </ul>
          {!list.length && <p className="mt-4 text-sm text-muted">{active ? "Pas encore de lien. Créez le premier ci-dessus." : "Vos liens apparaîtront ici."}</p>}
        </section>
      )}

      {business && (
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <Sparkles className="h-6 w-6 text-brand-deep" />
            Wraps sur mesure
          </h2>
          <p className="mt-1 text-sm text-muted">Vos questions, vos couleurs, votre logo. Envoyez-nous la demande, on prépare le Wrap.</p>
          {active && (
            <Link href="/pro/demande" className="btn btn-primary mt-4">
              Demander un Wrap sur mesure
            </Link>
          )}
          <ul className="mt-4 grid gap-2">
            {customs.map((c) => (
              <li key={c.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{c.definition?.title ?? c.request.event}</p>
                  <p className="text-xs text-muted">
                    Demandé le {formatDay(c.createdAt)} · {c.request.questions.length} questions
                  </p>
                  {c.status === "rejected" && c.reply && <p className="mt-1 text-sm text-red-800">{c.reply}</p>}
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS[c.status]?.tone ?? ""}`}>{STATUS[c.status]?.label ?? c.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-4 sm:px-6">
        <Suspense fallback={<p className="text-muted">Chargement…</p>}>
          <Dashboard searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
