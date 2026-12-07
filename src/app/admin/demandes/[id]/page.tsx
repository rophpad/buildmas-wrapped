import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site";
import { customWrapById, isAdmin } from "@/lib/server/business";
import { accountUser } from "@/lib/server/payments";
import { draftDefinition } from "@/lib/wrap/quiz";
import { Review } from "./Review";

export const metadata: Metadata = { title: "Wrap sur mesure", robots: { index: false } };

async function Request({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await io(); // The session is read per request.
  if (!isAdmin(await accountUser())) notFound();
  const found = await customWrapById(id);
  if (!found) notFound();
  const { wrap, name, email } = found;
  const { request } = wrap;
  return (
    <>
      <Link href="/admin/demandes" className="text-sm font-semibold text-brand-deep">
        ← Toutes les demandes
      </Link>
      <h1 className="display mt-2 text-4xl">{request.event}</h1>
      <p className="text-muted">
        {name || "Sans nom"} · {email} · {wrap.status}
      </p>
      <details className="card mt-4 p-4" open={wrap.status === "requested"}>
        <summary className="cursor-pointer font-semibold">Ce qui a été demandé</summary>
        <ol className="mt-3 grid list-decimal gap-2 pl-5 text-sm">
          {request.questions.map((q, i) => (
            <li key={i}>
              <span className="font-semibold">{q.title}</span>
              {q.answers.length > 0 && <span className="text-muted"> — {q.answers.join(" · ")}</span>}
              {q.open && <span className="text-muted"> (+ réponse libre)</span>}
            </li>
          ))}
        </ol>
        <p className="mt-3 flex items-center gap-2 text-sm">
          Couleurs :
          {request.colors.map((c) => (
            <span key={c} className="h-5 w-5 rounded-full ring-1 ring-line" style={{ background: c }} />
          ))}
        </p>
        {request.notes && <p className="mt-2 whitespace-pre-line text-sm">Notes : {request.notes}</p>}
      </details>
      <div className="mt-6">
        <Review id={wrap.id} initial={wrap.definition ?? draftDefinition(wrap.id, request)} />
      </div>
    </>
  );
}

export default function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 pb-20 pt-4 sm:px-6">
        <Suspense fallback={<p className="text-muted">Chargement…</p>}>
          <Request params={params} />
        </Suspense>
      </main>
    </div>
  );
}
