"use client";

import { Coins, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "./AccountLink";

type Item = { href: string; label: string };

/** The header's links on a phone: one button that opens them as a list under the bar. */
export function HeaderMenu({ items, brand }: { items: Item[]; brand: boolean }) {
  const [open, setOpen] = useState(false);
  const account = useAccount();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);
  const row = "flex items-center justify-between gap-3 rounded-xl px-3 py-3 text-base font-semibold text-ink active:bg-surface";
  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
        aria-expanded={open}
        className={`grid h-10 w-10 place-items-center rounded-lg text-ink ${brand && !open ? "hover:bg-black/10" : "hover:bg-surface"}`}
      >
        {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
      </button>
      {open && (
        <>
          {/* Anything outside the list closes it. Placed from the header: its blur would trap a fixed layer. */}
          <button type="button" aria-hidden tabIndex={-1} onClick={close} className="absolute inset-x-0 top-16 z-40 h-[100dvh] cursor-default bg-ink/30" />
          <nav className="animate-fade-up absolute inset-x-0 top-16 z-50 max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-white p-3 shadow-float" aria-label="Menu">
            {items.map((item) => (
              <Link key={item.href} href={item.href} onClick={close} className={row}>
                {item.label}
              </Link>
            ))}
            <div className="mt-2 border-t border-line pt-2">
              {account?.signedIn ? (
                <Link href="/compte" onClick={close} className={row}>
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold uppercase text-white">{account.email?.[0] ?? "?"}</span>
                    <span className="truncate">Mon compte</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-sm">
                    <Coins className="h-4 w-4" />
                    {account.credits} crédit{account.credits > 1 ? "s" : ""}
                  </span>
                </Link>
              ) : (
                <Link href="/connexion" onClick={close} className={row}>
                  Connexion
                </Link>
              )}
            </div>
          </nav>
        </>
      )}
    </div>
  );
}
