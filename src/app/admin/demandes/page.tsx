import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { formatDay } from "@/lib/format";
import { allCustomWraps, isAdmin } from "@/lib/server/business";
import { accountUser } from "@/lib/server/payments";

export const metadata: Metadata = { title: "Demandes de Wraps sur mesure", robots: { index: false } };

const LABELS: Record<string, string> = { requested: "À préparer", published: "Publié", rejected: "Refusé" };

async function Requests() {
  await io(); // The session is read per request.
  if (!isAdmin(await accountUser())) notFound();
  const rows = await allCustomWraps();
  return (
    <>
      <h1 className="display text-4xl">Wraps sur mesure</h1>
      <ul className="mt-6 grid gap-2">
        {rows.map(({ wrap, name, email }) => (
          <li key={wrap.id}>
            <Link href={`/admin/demandes/${wrap.id}`} className="card flex items-center justify-between gap-3 p-4 hover:shadow-float">
              <div className="min-w-0">
                <p className="truncate font-semibold">{wrap.request.event}</p>
                <p className="truncate text-xs text-muted">
                  {name || email} · {formatDay(wrap.createdAt)}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${wrap.status === "requested" ? "bg-brand text-white" : "bg-surface"}`}>{LABELS[wrap.status] ?? wrap.status}</span>
            </Link>
          </li>
        ))}
      </ul>
      {!rows.length && <p className="mt-6 text-muted">Aucune demande pour l&apos;instant.</p>}
    </>
  );
}

export default function RequestsPage() {
  return (
    <PageShell back="/">
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Requests />
      </Suspense>
    </PageShell>
  );
}
