import { Clock, RefreshCw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "Paiement en cours", robots: { index: false } };

async function Waiting({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { p } = await searchParams;
  const id = typeof p === "string" ? p : "";
  return (
    <div className="card p-8 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-600">
        <Clock className="h-7 w-7" />
      </span>
      <h1 className="mt-5 display text-4xl">Paiement en cours de confirmation</h1>
      <p className="mt-2 text-muted">
        Mobile Money peut prendre une minute. Dès que c&apos;est confirmé, vos crédits sont ajoutés et vous recevez un e-mail avec un lien pour revenir.
      </p>
      <Link href={`/paiement/retour?p=${encodeURIComponent(id)}`} className="btn btn-primary mt-6">
        <RefreshCw className="h-4 w-4" />
        Vérifier à nouveau
      </Link>
    </div>
  );
}

export default function WaitingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PageShell back="/mes-wraps">
      <Suspense>
        <Waiting searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
