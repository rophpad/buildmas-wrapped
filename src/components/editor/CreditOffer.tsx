"use client";

import { Coins, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { CREDIT_PACKS, creditLabel, packFor } from "@/lib/pricing";

type Props = {
  /** What the credits open: "Débloquer les images". */
  title: string;
  detail: string;
  cost: number;
  wrapId: string;
  signedIn: boolean;
  credits: number;
  busy: boolean;
  onUnlock: () => void;
  onBuyCredits: (pack: string) => void;
};

/** Something that is not paid for yet: spend credits on it, or buy the pack that is missing. */
export function CreditOffer({ title, detail, cost, wrapId, signedIn, credits, busy, onUnlock, onBuyCredits }: Props) {
  const missing = Math.max(0, cost - credits);
  const suggested = packFor(missing);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-2xl bg-brand-soft p-4 shadow-[inset_0_0_0_2px_var(--color-brand)]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="font-bold">{title}</p>
          <p className="display flex items-center gap-1.5 whitespace-nowrap text-2xl">
            <Coins className="h-5 w-5 text-brand-deep" />
            {creditLabel(cost)}
          </p>
        </div>
        <p className="mt-1 text-sm text-muted">{detail}</p>
        {missing === 0 ? (
          <>
            <button type="button" disabled={busy} onClick={onUnlock} className="btn btn-primary mt-3 w-full py-3">
              {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
              Débloquer pour {creditLabel(cost)}
            </button>
            <p className="mt-2 text-center text-xs text-muted">
              Vous avez {creditLabel(credits)} : il vous en restera {credits - cost}.
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm font-semibold text-brand-deep">{signedIn ? `Vous avez ${creditLabel(credits)} : il vous en manque ${missing}.` : "Achetez un pack de crédits pour commencer."}</p>
        )}
      </div>
      {missing > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {CREDIT_PACKS.map((pack) => (
              <button
                key={pack.key}
                type="button"
                onClick={() => onBuyCredits(pack.key)}
                className={`rounded-2xl p-4 text-left transition-colors hover:bg-brand-soft ${pack.key === suggested.key ? "shadow-[inset_0_0_0_2px_var(--color-ink)]" : "shadow-[inset_0_0_0_1px_var(--color-line)]"}`}
              >
                <span className="block text-sm font-bold">{pack.credits} crédits</span>
                <span className="display mt-1 block text-xl min-[360px]:text-2xl">{formatPrice(pack.amount)}</span>
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-muted">Mobile Money ou carte · les crédits restent sur votre compte</p>
          {!signedIn && (
            <p className="text-center text-sm text-muted">
              Déjà des crédits ?{" "}
              <Link href={`/connexion?suite=/editeur/${wrapId}`} className="font-semibold text-brand-deep hover:underline">
                Se connecter
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  );
}
