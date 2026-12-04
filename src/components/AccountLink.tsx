"use client";

import { Coins } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export type Account = { signedIn: boolean; email: string | null; credits: number };
const NOBODY: Account = { signedIn: false, email: null, credits: 0 };

// The header asks once per page, even when several of its parts want to know.
let asking: Promise<Account> | null = null;
function askAccount() {
  asking ??= fetch("/api/compte", { cache: "no-store" })
    .then((response) => (response.ok ? (response.json() as Promise<Account>) : NOBODY))
    .catch(() => NOBODY)
    .finally(() => setTimeout(() => (asking = null), 1000));
  return asking;
}

/** Who is signed in on this browser, and their credits. Null until known. */
export function useAccount() {
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    let alive = true;
    void askAccount().then((json) => alive && setAccount(json));
    return () => {
      alive = false;
    };
  }, []);
  return account;
}

/** Header entry to the account: "Connexion" when signed out; the credits left and the account's initial when signed in. */
export function AccountLink({ brand }: { brand: boolean }) {
  const account = useAccount();

  // Nothing until known: no "Connexion" flashing at someone who is signed in.
  if (!account) return <span className="h-9 w-9" aria-hidden />;
  if (account.signedIn) {
    const credits = `${account.credits} crédit${account.credits > 1 ? "s" : ""}`;
    return (
      <Link
        href="/compte"
        title={`${account.email ?? "Mon compte"} · ${credits}`}
        aria-label={`Mon compte, ${credits}`}
        className={`flex h-9 items-center gap-2 rounded-full pl-3 pr-1 text-sm font-semibold text-ink transition-colors ${brand ? "bg-black/10 hover:bg-black/15" : "bg-surface hover:bg-line"}`}
      >
        <Coins className="h-4 w-4" />
        {account.credits}
        <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs font-bold uppercase text-white">{account.email?.[0] ?? "?"}</span>
      </Link>
    );
  }
  return (
    <Link href="/connexion" className={`rounded-lg px-2 py-2 text-sm font-semibold text-ink sm:px-3 ${brand ? "hover:bg-black/10" : "hover:bg-surface"}`}>
      Connexion
    </Link>
  );
}
