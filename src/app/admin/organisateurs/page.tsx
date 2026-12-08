import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { formatDay } from "@/lib/format";
import { allBusinesses, isAdmin, ownerLinks, passActive, passHistory } from "@/lib/server/business";
import { accountUser } from "@/lib/server/payments";
import { listLinkAdminAction, stopPassAction } from "../actions";
import { GivePassForm } from "./GivePassForm";

export const metadata: Metadata = { title: "Organisateurs", robots: { index: false } };

const SOURCES: Record<string, string> = { payment: "Paiement Chariow", team: "Donné par l'équipe", "before-ledger": "Pass d'avant le registre" };
const ENDS: Record<string, string> = { revoked: "accès retiré sur Chariow", team: "arrêté par l'équipe" };

/* The team's view of every organiser: its pass, stretch by stretch, and its links in « À l'affiche ». */
async function Organisers() {
  await io(); // The session is read per request.
  if (!isAdmin(await accountUser())) notFound();
  const rows = await allBusinesses();
  const details = await Promise.all(rows.map(async ({ business }) => ({ history: await passHistory(business.userId), links: await ownerLinks(business.userId) })));
  return (
    <>
      <h1 className="display text-4xl">Organisateurs</h1>
      <section className="card mt-6 p-5">
        <h2 className="font-bold">Donner un pass</h2>
        <p className="mt-1 text-sm text-muted">Pour un pass payé hors Chariow, ou offert. Ajouté au registre, comme un paiement.</p>
        <div className="mt-3">
          <GivePassForm />
        </div>
      </section>
      <ul className="mt-6 grid gap-3">
        {rows.map(({ business, email }, i) => {
          const active = passActive(business);
          const { history, links } = details[i];
          return (
            <li key={business.userId} className="card grid gap-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-bold">{business.name || "Sans nom"}</p>
                  <p className="truncate text-sm text-muted">{email}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${active ? "bg-mint/25 text-emerald-800" : "bg-surface text-muted"}`}>
                  {active ? `Pass jusqu'au ${formatDay(business.planUntil!)}` : business.planUntil ? `Terminé le ${formatDay(business.planUntil)}` : "Jamais de pass"}
                </span>
              </div>
              {history.length > 0 && (
                <ul className="grid gap-1 text-sm">
                  {history.map((s) => (
                    <li key={s.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-surface px-3 py-2">
                      <span>
                        {s.endedAt && s.endedAt <= s.startsAt ? `Prévu à partir du ${formatDay(s.startsAt)}, jamais commencé` : `${formatDay(s.startsAt)} → ${formatDay(s.endedAt && s.endedAt < s.endsAt ? s.endedAt : s.endsAt)}`}
                        {s.endReason && <span className="text-red-700"> · {ENDS[s.endReason] ?? s.endReason}</span>}
                      </span>
                      <span className="text-muted">{SOURCES[s.source] ?? s.source}</span>
                    </li>
                  ))}
                </ul>
              )}
              {links.some((l) => l.listed) && (
                <ul className="grid gap-1 text-sm">
                  {links
                    .filter((l) => l.listed)
                    .map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">À l&apos;affiche : {l.title}</span>
                        <form action={listLinkAdminAction}>
                          <input type="hidden" name="id" value={l.id} />
                          <input type="hidden" name="listed" value="0" />
                          <button className="btn btn-ghost px-3 py-1 text-xs">Retirer</button>
                        </form>
                      </li>
                    ))}
                </ul>
              )}
              {active && (
                <form action={stopPassAction}>
                  <input type="hidden" name="id" value={business.userId} />
                  <button className="btn btn-secondary px-3 py-1.5 text-sm text-red-700">Arrêter le pass maintenant</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      {!rows.length && <p className="mt-6 text-muted">Aucun organisateur pour l&apos;instant.</p>}
    </>
  );
}

export default function OrganisersPage() {
  return (
    <PageShell back="/">
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Organisers />
      </Suspense>
    </PageShell>
  );
}
