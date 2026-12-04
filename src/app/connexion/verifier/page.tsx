import { ArrowRight, LinkIcon, PartyPopper } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { findMagicLink } from "@/lib/server/magic-link";
import { confirmLogin } from "../actions";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

async function Verification({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token } = await searchParams;
  await io(); // DB and session reads below must run per request.
  const link = typeof token === "string" ? await findMagicLink(token) : null;
  if (!link) {
    return (
      <div className="card p-6">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-600">
          <LinkIcon className="h-6 w-6" />
        </span>
        <h1 className="mt-4 display text-4xl">Ce lien n&apos;est plus valable</h1>
        <p className="mt-2 text-muted">Il a expiré ou a déjà été utilisé.</p>
        <Link href="/connexion" className="btn btn-primary mt-5">
          Recevoir un nouveau lien
        </Link>
      </div>
    );
  }
  return (
    <div className="card p-8 text-center">
      <span className="bg-brand-gradient mx-auto grid h-14 w-14 place-items-center rounded-2xl text-ink">
        <PartyPopper className="h-7 w-7" />
      </span>
      <h1 className="mt-5 display text-4xl">Bienvenue !</h1>
      <form action={confirmLogin} className="mt-5">
        <input type="hidden" name="token" value={token as string} />
        <button type="submit" className="btn btn-primary px-6 py-3">
          Ouvrir mes Wraps
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

export default function VerifyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-muted">Vérification du lien…</p>}>
        <Verification searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
