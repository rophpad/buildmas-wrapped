import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site";
import { bankList } from "@/lib/server/bank";
import { businessFor, customWrapOf, devfestVersionOf, kindOf, linkKindsFor, passActive, wrapAnswered } from "@/lib/server/business";
import { accountUser } from "@/lib/server/payments";
import { devfestDraft, emptyDraft } from "@/lib/wrap/builder";
import { Builder } from "./Builder";

export const metadata: Metadata = { title: "Créer mon Wrap", robots: { index: false } };

/* A business composes its wrap from the question bank: a new one, or one it made before (?wrap=id). */
async function Compose({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { wrap, base } = await searchParams;
  await io(); // The session is read per request.
  const user = await accountUser();
  const business = user ? await businessFor(user.id) : null;
  if (!user || !passActive(business)) {
    return (
      <div className="card mx-auto max-w-xl p-6">
        <h1 className="display text-4xl">Créer mon Wrap</h1>
        <p className="mt-2 text-muted">Créer son Wrap fait partie du pass WrapCraft Pro.</p>
        <Link href="/pro/tableau" className="btn btn-primary mt-5">
          Mon espace Pro
        </Link>
      </div>
    );
  }

  const bank = (await bankList()).map((q) => ({ step: q.step, inDefault: q.inDefault }));
  // « Mon DevFest »: its owners edit their own version of it (made the first time they save).
  const devfest = base === "devfest";
  if (devfest && !linkKindsFor(user.email).some((k) => k.kind === "devfest")) {
    return <p className="card mx-auto max-w-xl p-6 text-muted">Ce Wrap ne peut pas être modifié depuis votre compte.</p>;
  }
  const id = typeof wrap === "string" ? wrap : "";
  const existing = devfest ? await devfestVersionOf(user.id) : id ? await customWrapOf(user.id, id) : null;
  if (existing && (existing.origin !== "builder" || !existing.draft)) {
    return <p className="card mx-auto max-w-xl p-6 text-muted">Ce Wrap a été préparé par l&apos;équipe : écrivez-nous pour le modifier.</p>;
  }
  const initial = existing?.draft ?? (devfest ? devfestDraft() : { ...emptyDraft(bank.filter((q) => q.inDefault).map((q) => q.step)), event: business!.name, logo: business!.logoUrl ?? "" });
  const locked = await wrapAnswered(user.id, devfest ? "devfest" : existing ? kindOf(existing) : "");

  return (
    <>
      <h1 className="display text-4xl sm:text-5xl">{devfest ? "Modifier « Mon DevFest »" : existing ? "Modifier mon Wrap" : "Créer mon Wrap"}</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Partez de nos questions, changez-les, ajoutez les vôtres, puis mettez vos couleurs. Votre public répond en un tap et repart avec son Wrap.{" "}
        <Link href="/pro/demande" className="font-semibold text-brand-deep underline-offset-2 hover:underline">
          Ou demandez-nous un Wrap sur mesure.
        </Link>
      </p>
      <Builder id={existing?.id} initial={initial} bank={bank.map((q) => q.step)} locked={locked} />
    </>
  );
}

export default function ComposePage({ searchParams }: PageProps<"/pro/creer">) {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-2 sm:px-6">
        <Link href="/pro/tableau" className="btn btn-ghost -ml-2.5 mb-5 h-9 gap-1.5 px-2.5 text-sm">
          <ArrowLeft className="h-4 w-4" />
          Espace Pro
        </Link>
        <Suspense fallback={<p className="text-muted">Chargement…</p>}>
          <Compose searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
