import { BadgeCheck, CalendarClock, Link2, PenLine, Plus, Power, Sparkles, Store } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site";
import { formatDay, formatPrice } from "@/lib/format";
import { BUSINESS_PASS } from "@/lib/pricing";
import { answersOf, businessFor, customWrapsOf, kindOf, linkKindsFor, linkTarget, linkTotals, type LinkTotals, ownerLinks, passActive, wrapsUsed } from "@/lib/server/business";
import { appUrl } from "@/lib/server/config";
import { accountUser } from "@/lib/server/payments";
import type { QuizDefinition } from "@/lib/wrap/quiz";
import { SignIn } from "../../connexion/SignIn";
import { deleteLinkAction, deleteWrapAction, listLinkAction, toggleLinkAction } from "../actions";
import { ConfirmDelete } from "./ConfirmDelete";
import { LinkForm } from "./LinkForm";
import { LinkQr } from "./LinkQr";
import { ProfileForm } from "./ProfileForm";
import { type NavSection, ProNav } from "./ProNav";

export const metadata: Metadata = { title: "Espace Pro", robots: { index: false } };

/** Lands a section below the header (and, on a phone, the bar of sections). */
const SECTION = "scroll-mt-36 lg:scroll-mt-24";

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
  const { demande, wrap: savedWrap } = await searchParams;
  await io(); // The session is read per request.
  const user = await accountUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="display text-5xl">Espace Pro</h1>
        <p className="mt-2 text-muted">Connectez-vous avec l&apos;e-mail de votre pass. Pas de mot de passe à retenir.</p>
        <SignIn next="/pro/tableau" />
        <Link href="/pro" className="btn btn-secondary mt-4">
          Découvrir WrapCraft Pro
        </Link>
      </div>
    );
  }

  const business = await businessFor(user.id);
  const active = passActive(business);
  const [used, list, totals, all] = business ? await Promise.all([wrapsUsed(user.id), ownerLinks(user.id), linkTotals(user.id), customWrapsOf(user.id)]) : [0, [], null, []];
  // « Mon DevFest » for its owners: the team's wrap, or their own version of it (one at most), shown apart.
  const devfestVersion = all.find((c) => c.draft?.base === "devfest");
  const customs = all.filter((c) => c.draft?.base !== "devfest");
  const catalogue = business ? linkKindsFor(user.email) : [];
  const ownsDevfest = catalogue.some((k) => k.kind === "devfest");
  const devfestTitle = devfestVersion?.definition?.title ?? catalogue.find((k) => k.kind === "devfest")?.title ?? "Mon DevFest";
  const published = customs.filter((c) => c.status === "published" && c.definition);
  const kinds = [
    ...published.map((c) => ({ kind: `custom:${c.id}`, title: c.definition!.title, group: "Vos Wraps" })),
    ...catalogue.map((k) => ({ kind: k.kind, title: k.kind === "devfest" ? devfestTitle : k.title, group: "Vos Wraps" })),
  ];
  const savedRow = typeof savedWrap === "string" ? all.find((c) => c.id === savedWrap && c.status === "published" && c.definition) : undefined;
  const saved = savedRow ? { title: savedRow.definition!.title, kind: kindOf(savedRow) } : undefined;
  const targets = await Promise.all(list.map((link) => linkTarget(link)));
  const kindTitle = (kind: string) => kinds.find((k) => k.kind === kind)?.title ?? customs.find((c) => `custom:${c.id}` === kind)?.request.event ?? kind;
  const linksOf = (kind: string) => list.filter((l) => l.kind === kind).length;
  const linksTo = (id: string) => linksOf(`custom:${id}`);

  const sections: NavSection[] = [
    { id: "pass", label: "Mon pass" },
    ...(business
      ? [
          { id: "evenement", label: "Mon événement" },
          { id: "wraps", label: "Mes Wraps", count: customs.length + (ownsDevfest ? 1 : 0) },
          { id: "liens", label: "Mes liens", count: list.length, children: list.map((l) => ({ id: `lien-${l.id}`, label: l.title, off: !l.active })) },
        ]
      : []),
  ];

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
      <ProNav sections={sections} canCreate={!!business && active} />

      <div className="min-w-0">
        <header className="pt-4 lg:pt-0">
          <h1 className="display text-4xl sm:text-5xl">Espace Pro</h1>
          {business?.name && <p className="mt-1 text-muted">{business.name}</p>}
        </header>

        {demande === "1" && <p className="mt-4 rounded-xl bg-mint/20 p-4 text-sm font-semibold text-emerald-800">Demande envoyée. On vous écrit dès que votre Wrap sur mesure est prêt.</p>}
        {saved && <p className="mt-4 rounded-xl bg-mint/20 p-4 text-sm font-semibold text-emerald-800">« {saved.title} » est enregistré. {saved.kind === "devfest" ? "Vos liens DevFest l'ouvrent déjà." : "Créez son lien plus bas pour le partager."}</p>}

        <section id="pass" className={`card mt-6 p-5 ${SECTION}`}>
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
          <section id="evenement" className={`card mt-4 p-5 ${SECTION}`}>
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Store className="h-5 w-5 text-brand-deep" />
              Mon événement
            </h2>
            <div className="mt-4">
              <ProfileForm name={business.name} logo={business.logoUrl ?? ""} />
            </div>
          </section>
        )}

        {business && (
          <section id="wraps" className={`mt-10 ${SECTION}`}>
            <h2 className="flex items-center gap-2 text-2xl font-bold">
              <Sparkles className="h-6 w-6 text-brand-deep" />
              Mes Wraps
            </h2>
            <p className="mt-1 text-sm text-muted">Le Wrap que votre public fait : créez-le avec nos questions et les vôtres, ou demandez-nous un Wrap sur mesure.</p>
            {active && (
              <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap">
                <Link href="/pro/creer" className="btn btn-primary">
                  <Plus className="h-4 w-4" />
                  Créer mon Wrap
                </Link>
                <Link href="/pro/demande" className="btn btn-secondary">
                  Demander un Wrap sur mesure
                </Link>
              </div>
            )}
            <ul className="mt-4 grid grid-cols-1 gap-2">
              {ownsDevfest && (
                <li className="card grid grid-cols-1 gap-3 p-4 sm:flex sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold">{devfestTitle}</p>
                      <span className="rounded-full bg-[#4285F4]/15 px-2.5 py-0.5 text-xs font-semibold text-[#1a57c2]">DevFest</span>
                    </div>
                    <p className="text-xs text-muted">
                      {devfestVersion ? `Modifié par vous le ${formatDay(devfestVersion.createdAt)} · ${devfestVersion.request.questions.length} questions` : "Préparé par l'équipe WrapCraft pour vous · 5 questions"}
                      {linksOf("devfest") > 0 && ` · ${linksOf("devfest")} lien${linksOf("devfest") > 1 ? "s" : ""}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1 sm:shrink-0 sm:justify-end">
                    {active && (
                      <Link href="/pro/creer?base=devfest" className="btn btn-secondary px-3 py-1.5 text-sm">
                        <PenLine className="h-4 w-4" />
                        Modifier
                      </Link>
                    )}
                    {devfestVersion && (
                      <ConfirmDelete
                        action={deleteWrapAction}
                        id={devfestVersion.id}
                        label="Rétablir l'original"
                        confirm="Rétablir l'original"
                        title="Revenir au « Mon DevFest » d'origine ?"
                        message="Vos changements (questions, couleurs, logo) sont effacés. Vos liens DevFest restent en place et ouvrent de nouveau le Wrap préparé par l'équipe."
                      />
                    )}
                  </div>
                </li>
              )}
              {customs.map((c) => {
                const title = c.definition?.title ?? c.request.event;
                const count = linksTo(c.id);
                return (
                  <li key={c.id} className="card grid grid-cols-1 gap-3 p-4 sm:flex sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold">{title}</p>
                        {c.origin !== "builder" && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[c.status]?.tone ?? ""}`}>{STATUS[c.status]?.label ?? c.status}</span>}
                      </div>
                      <p className="text-xs text-muted">
                        {c.origin === "builder" ? `Créé par vous le ${formatDay(c.createdAt)}` : `Demandé le ${formatDay(c.createdAt)}`} · {c.request.questions.length} questions
                        {count > 0 && ` · ${count} lien${count > 1 ? "s" : ""}`}
                      </p>
                      {c.status === "rejected" && c.reply && <p className="mt-1 text-sm text-red-800">{c.reply}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1 sm:shrink-0 sm:justify-end">
                      {c.origin === "builder" && active && (
                        <Link href={`/pro/creer?wrap=${c.id}`} className="btn btn-secondary px-3 py-1.5 text-sm">
                          <PenLine className="h-4 w-4" />
                          Modifier
                        </Link>
                      )}
                      <ConfirmDelete
                        action={deleteWrapAction}
                        id={c.id}
                        label={c.status === "requested" ? "Annuler" : "Supprimer"}
                        confirm={c.status === "requested" ? "Annuler la demande" : "Supprimer"}
                        title={c.status === "requested" ? "Annuler cette demande ?" : `Supprimer « ${title} » ?`}
                        message={
                          c.status === "requested" ? (
                            "L'équipe ne préparera pas ce Wrap."
                          ) : count > 0 ? (
                            <>
                              {count > 1 ? `Ses ${count} liens et leurs QR codes` : "Son lien et son QR code"} cesseront de marcher, et leurs chiffres seront effacés. Les Wraps déjà faits restent à ceux qui les ont faits. C&apos;est définitif.
                            </>
                          ) : (
                            "Aucun lien ne l'utilise. C'est définitif."
                          )
                        }
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            {!customs.length && !ownsDevfest && <p className="mt-4 text-sm text-muted">{active ? "Pas encore de Wrap. Créez le vôtre en quelques minutes." : "Vos Wraps apparaîtront ici."}</p>}
          </section>
        )}

        {business && (
          <section id="liens" className={`mt-10 ${SECTION}`}>
            <h2 className="flex items-center gap-2 text-2xl font-bold">
              <Link2 className="h-6 w-6 text-brand-deep" />
              Mes liens
            </h2>
            <p className="mt-1 text-sm text-muted">Chaque lien a son QR code. Votre public l&apos;ouvre, fait son Wrap sans compte, et le télécharge en entier.</p>
            {active &&
              (kinds.length ? (
                <div className="card mt-4 p-5">
                  <LinkForm kinds={kinds} defaultKind={saved?.kind} />
                </div>
              ) : (
                <p className="card mt-4 p-5 text-sm text-muted">Créez d&apos;abord votre Wrap, plus haut : son lien se crée ici ensuite.</p>
              ))}
            <ul className="mt-4 grid grid-cols-1 gap-4">
              {list.map((link, i) => {
                const target = targets[i];
                return (
                  <li key={link.id} id={`lien-${link.id}`} className={`card grid grid-cols-1 gap-4 p-4 sm:p-5 ${SECTION} ${link.active ? "" : "opacity-70"}`}>
                    <div className="grid grid-cols-1 gap-2 sm:flex sm:items-start sm:justify-between sm:gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-lg font-bold">{link.title}</p>
                        <p className="text-sm text-muted">
                          {kindTitle(link.kind)} · créé le {formatDay(link.createdAt)}
                        </p>
                      </div>
                      <div className="-ml-3 flex flex-wrap gap-1 sm:ml-0 sm:shrink-0">
                        <form action={toggleLinkAction}>
                          <input type="hidden" name="id" value={link.id} />
                          <input type="hidden" name="active" value={link.active ? "0" : "1"} />
                          <button className="btn btn-ghost px-3 py-1.5 text-sm">
                            <Power className="h-4 w-4" />
                            {link.active ? "Désactiver" : "Réactiver"}
                          </button>
                        </form>
                        <ConfirmDelete
                          action={deleteLinkAction}
                          id={link.id}
                          label="Supprimer"
                          title={`Supprimer « ${link.title} » ?`}
                          message="Le lien et son QR code cesseront de marcher, et ses chiffres seront effacés. Les Wraps déjà faits restent à ceux qui les ont faits, et comptent toujours dans vos Wraps du mois. Pour le couper un temps, désactivez-le plutôt. C'est définitif."
                        />
                      </div>
                    </div>
                    <Listing linkId={link.id} listed={link.listed} hiddenBecause={!link.active ? "le lien est désactivé" : !active ? "votre pass n'est pas actif" : used >= BUSINESS_PASS.wraps ? "les Wraps du mois sont tous utilisés" : !target ? "ce Wrap n'est plus disponible" : null} />
                    {link.active ? <LinkQr url={appUrl(`/l/${link.slug}`)} file={`wrapcraft-${link.slug}`} /> : <p className="text-sm text-muted">Ce lien est désactivé : il n&apos;ouvre plus de Wrap.</p>}
                    <Counts month={totals?.month.get(link.id)} all={totals?.all.get(link.id)} />
                    {target && <Answers linkId={link.id} definition={target.definition} />}
                  </li>
                );
              })}
            </ul>
            {!list.length && (!active || kinds.length > 0) && <p className="mt-4 text-sm text-muted">{active ? "Pas encore de lien. Créez le premier ci-dessus." : "Vos liens apparaîtront ici."}</p>}
          </section>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-2 sm:px-6 lg:pt-6">
        <Suspense fallback={<p className="text-muted">Chargement…</p>}>
          <Dashboard searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
