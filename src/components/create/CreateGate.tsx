"use client";

import { Coins, LoaderCircle, Mail } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { LoginForm } from "@/app/connexion/LoginForm";
import { FlowHeader } from "@/components/FlowHeader";
import { formatPrice } from "@/lib/format";
import { CREDIT_COSTS, CREDIT_PACKS, creditLabel } from "@/lib/pricing";

type Account = { signedIn: boolean; credits: number; freeWrap: boolean; subscribed: boolean };

const Note = createContext("Vous pourrez tout modifier ensuite.");

/** What creating this wrap will cost, in one short line, for the create button's bar. */
export function useCreateNote() {
  return useContext(Note);
}

/**
 * Stands in front of every create page: an account (an e-mail) is needed to
 * create a wrap, the first one is free and each one after costs a credit.
 */
export function CreateGate({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  // This page, to come back to after signing in or buying credits.
  const [here, setHere] = useState("/creer");

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
    setHere(window.location.pathname + window.location.search);
    fetch("/api/compte", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<Account>) : null))
      .then((json) => alive && setAccount(json ?? { signedIn: false, credits: 0, freeWrap: false, subscribed: false }))
      .catch(() => alive && setAccount({ signedIn: false, credits: 0, freeWrap: false, subscribed: false }));
    return () => {
      alive = false;
    };
  }, []);

  if (account?.signedIn && (account.subscribed || account.freeWrap || account.credits >= CREDIT_COSTS.wrap)) {
    const note = account.subscribed
      ? "Inclus dans votre abonnement."
      : account.freeWrap
        ? "Votre premier Wrap est offert."
        : `Ce Wrap utilise ${creditLabel(CREDIT_COSTS.wrap)} · il vous en reste ${account.credits}.`;
    return <Note.Provider value={note}>{children}</Note.Provider>;
  }

  return (
    <div className="min-h-screen bg-white">
      <FlowHeader step={2} backHref="/creer" />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-10 sm:px-6">
        {!account ? (
          <LoaderCircle className="mx-auto mt-16 block h-8 w-8 animate-spin text-brand-deep" />
        ) : !account.signedIn ? (
          <>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
              <Mail className="h-6 w-6" />
            </span>
            <h1 className="mt-5 display text-4xl sm:text-5xl">Votre e-mail pour commencer</h1>
            <p className="mt-3 text-muted">Votre premier Wrap est offert. Pas de mot de passe : on vous envoie un lien, et vous revenez ici.</p>
            <LoginForm next={here} />
          </>
        ) : (
          <>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
              <Coins className="h-6 w-6" />
            </span>
            <h1 className="mt-5 display text-4xl sm:text-5xl">Il vous faut {creditLabel(CREDIT_COSTS.wrap)}</h1>
            <p className="mt-3 text-muted">
              Votre premier Wrap offert est déjà créé. Chaque nouveau Wrap coûte {creditLabel(CREDIT_COSTS.wrap)} ; l&apos;export en images {CREDIT_COSTS.images}, en vidéo {CREDIT_COSTS.video}.
            </p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {CREDIT_PACKS.map((pack) => (
                <Link key={pack.key} href={`/paiement?pack=${pack.key}&suite=${encodeURIComponent(here)}`} className="rounded-2xl bg-white p-5 shadow-[inset_0_0_0_1px_var(--color-line)] transition-colors hover:bg-brand-soft">
                  <span className="flex items-center gap-2 font-bold">
                    <Coins className="h-4 w-4 text-brand-deep" />
                    {pack.credits} crédits
                  </span>
                  <span className="display mt-2 block text-3xl">{formatPrice(pack.amount)}</span>
                </Link>
              ))}
            </div>
            <p className="mt-4 text-sm text-muted">Mobile Money ou carte. Les crédits restent sur votre compte, sans date limite.</p>
          </>
        )}
      </main>
    </div>
  );
}
