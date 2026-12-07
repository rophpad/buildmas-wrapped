"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { CREDIT_COSTS, creditLabel } from "@/lib/pricing";
import { pendingLink } from "@/lib/wrap/link-pass";

type Account = { signedIn: boolean; credits: number; subscribed: boolean };

const DEFAULT = "Vous pourrez tout modifier ensuite.";
const Note = createContext(DEFAULT);

/** One short line for the create button's bar: what creating this wrap takes from the account, if anything. */
export function useCreateNote() {
  return useContext(Note);
}

/**
 * Around every create page. Nobody has to sign in to create a wrap; when the
 * account on this browser has credits, the wrap about to be made uses one, and
 * the bar by the create button says so.
 */
export function CreditNote({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  // Opened from a business's link: the wrap is theirs to offer.
  const [sponsor, setSponsor] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const link = pendingLink();
    // Read once on arrival: sessionStorage is not there during the server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (link) setSponsor(link.business);
    fetch("/api/compte", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<Account>) : null))
      .then((json) => alive && setAccount(json))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const cost = CREDIT_COSTS.wrap;
  const note = sponsor ? `Offert par ${sponsor}` : account?.subscribed ? "Inclus dans votre abonnement." : account && account.credits >= cost ? `${creditLabel(cost)} · il en restera ${account.credits - cost}` : DEFAULT;
  return <Note.Provider value={note}>{children}</Note.Provider>;
}
