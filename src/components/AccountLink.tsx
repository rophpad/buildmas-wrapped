"use client";

import { Coins } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type Account = { signedIn: boolean; email: string | null; credits: number };
const NOBODY: Account = { signedIn: false, email: null, credits: 0 };

/** Header entry to the account: "Connexion" when signed out; the credits left and the account's initial when signed in. */
export function AccountLink({ brand }: { brand: boolean }) {
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/compte", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<Account>) : null))
      .then((json) => alive && setAccount(json ?? NOBODY))
      .catch(() => alive && setAccount(NOBODY));
    return () => {
      alive = false;
    };
  }, []);

  // Nothing until known: no "Connexion" flashing at someone who is signed in.
  if (!account) return <span className="h-9 w-9" aria-hidden />;
  if (account.signedIn) {
    const credits = `${account.credits} crédit${account.credits > 1 ? "s" : ""}`;
    return (
      <Link
        href="/mes-wraps#compte"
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
    <Link href="/connexion" className={`rounded-lg px-3 py-2 text-sm font-semibold text-ink ${brand ? "hover:bg-black/10" : "hover:bg-surface"}`}>
      Connexion
    </Link>
  );
}
