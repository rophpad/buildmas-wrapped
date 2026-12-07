import { Mail } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { SignIn } from "./SignIn";

export const metadata: Metadata = { title: "Connexion" };

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { suite, erreur } = await searchParams;
  return (
    <>
      {erreur === "google" && <p className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">La connexion avec Google n&apos;a pas abouti. Réessayez, ou recevez un code par e-mail.</p>}
      {erreur === "lien" && <p className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">Ce lien a expiré ou a déjà servi. Demandez un nouveau code.</p>}
      <SignIn next={typeof suite === "string" ? suite : undefined} />
    </>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PageShell>
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
        <Mail className="h-6 w-6" />
      </span>
      <h1 className="mt-5 display text-5xl">Retrouvez vos crédits</h1>
      <p className="mt-2 text-muted">Pas de mot de passe à retenir.</p>
      <Suspense>
        <Content searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
