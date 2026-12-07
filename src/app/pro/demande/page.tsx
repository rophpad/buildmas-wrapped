import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { businessFor, passActive } from "@/lib/server/business";
import { accountUser } from "@/lib/server/payments";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = { title: "Un Wrap sur mesure", robots: { index: false } };

async function Request() {
  await io(); // The session is read per request.
  const user = await accountUser();
  const business = user ? await businessFor(user.id) : null;
  if (!user || !passActive(business)) {
    return (
      <div className="card p-6">
        <h1 className="display text-4xl">Un Wrap sur mesure</h1>
        <p className="mt-2 text-muted">Les Wraps sur mesure font partie du pass WrapCraft Pro.</p>
        <Link href="/pro/tableau" className="btn btn-primary mt-5">
          Mon espace Pro
        </Link>
      </div>
    );
  }
  return (
    <>
      <h1 className="display text-4xl sm:text-5xl">Un Wrap sur mesure</h1>
      <p className="mt-2 text-muted">Vos questions, vos couleurs, votre logo. On prépare le Wrap et on vous écrit dès qu&apos;il est prêt : il apparaît alors dans vos liens.</p>
      <RequestForm event={business!.name} logo={business!.logoUrl ?? ""} />
    </>
  );
}

export default function RequestPage() {
  return (
    <PageShell back="/pro/tableau">
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Request />
      </Suspense>
    </PageShell>
  );
}
