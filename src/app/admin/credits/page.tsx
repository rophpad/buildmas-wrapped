import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatNumber } from "@/lib/format";
import { creditLedger, pageOf, REASONS, requireAdmin } from "@/lib/server/admin";
import { cell, Delta, formatDateTime, Loading, one, PageHeader, Pager, Panel, row, Table, Toolbar } from "../parts";
import { card } from "../styles";
import { AutoSelect } from "../ui";

export const metadata: Metadata = { title: "Crédits", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;

/* Every change of every balance: what came in (packs, the team), what went out (wraps, exports). */
async function Ledger({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const params = await searchParams;
  const q = one(params.q);
  const reason = one(params.reason) in REASONS ? one(params.reason) : "";
  const page = pageOf(params.page);
  const { rows, total, byReason } = await creditLedger({ q, reason, page });
  const totals = new Map(byReason.map((r) => [r.reason, r]));
  return (
    <>
      <PageHeader title="Crédits" description="Chaque mouvement de chaque solde : ce qui entre (packs, équipe) et ce qui sort (Wraps, exports)." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {Object.entries(REASONS).map(([key, name]) => {
          const t = totals.get(key);
          const credits = t?.credits ?? 0;
          const selected = reason === key;
          return (
            <Link key={key} href={selected ? "/admin/credits" : `/admin/credits?reason=${key}`} className={`${card} block p-4 transition-colors hover:border-ink/20 ${selected ? "border-brand ring-2 ring-brand/20" : ""}`}>
              <p className="text-xs font-medium text-muted">{name}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">{key === "link" ? formatNumber(t?.events ?? 0) : `${credits > 0 ? "+" : ""}${formatNumber(credits)}`}</p>
              <p className="mt-0.5 text-xs text-muted">{key === "link" ? "Wraps, sans crédit" : `${formatNumber(t?.events ?? 0)} fois · ${formatNumber(t?.month ?? 0)} en 30 j`}</p>
            </Link>
          );
        })}
      </div>

      <Panel flush className="mt-6">
        <Toolbar q={q} placeholder="Rechercher un e-mail">
          <AutoSelect name="reason" value={reason} options={{ "": "Tous les mouvements", ...REASONS }} />
        </Toolbar>
        <Table head={["Date", "Compte", "Mouvement", "Crédits", "Wrap"]} empty={!rows.length} emptyText="Aucun mouvement ne correspond.">
          {rows.map(({ event, email }) => (
            <tr key={event.id} className={row}>
              <td className={`${cell} whitespace-nowrap text-muted`}>{formatDateTime(event.createdAt)}</td>
              <td className={`${cell} max-w-64`}>
                <Link href={`/admin/utilisateurs/${event.userId}`} className="block truncate font-medium hover:underline">
                  {email}
                </Link>
              </td>
              <td className={cell}>{REASONS[event.reason] ?? event.reason}</td>
              <td className={cell}>
                <Delta value={event.delta} />
              </td>
              <td className={`${cell} font-mono text-xs text-muted`}>{event.wrapId?.slice(0, 8) ?? "—"}</td>
            </tr>
          ))}
        </Table>
        <Pager page={page} total={total} path="/admin/credits" params={{ q, reason }} />
      </Panel>
    </>
  );
}

export default function CreditsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Loading />}>
      <Ledger searchParams={searchParams} />
    </Suspense>
  );
}
