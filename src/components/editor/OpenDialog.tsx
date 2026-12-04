"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { CREDIT_COSTS } from "@/lib/pricing";
import { CreditOffer } from "./CreditOffer";

type Props = {
  wrapId: string;
  signedIn: boolean;
  credits: number;
  onClose: () => void;
  /** Spends a credit on the wrap. Resolves to what went wrong, or null. */
  onOpen: () => Promise<string | null>;
  onBuyCredits: (pack: string) => void;
};

/** For a wrap made without credits: spend one on it, or buy a pack first. */
export function OpenDialog({ wrapId, signedIn, credits, onClose, onOpen, onBuyCredits }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    track("paywall_shown", { wrap: wrapId });
  }, [wrapId]);

  async function open() {
    setMessage(null);
    setBusy(true);
    const problem = await onOpen();
    setBusy(false);
    if (problem) setMessage(problem);
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-label="Débloquer le Wrap" className="animate-fade-up max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-float sm:rounded-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <h2 className="display text-3xl">Débloquer le Wrap</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="btn btn-ghost -mr-2 -mt-1 h-9 w-9 shrink-0 p-0">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          <CreditOffer
            title="Wrap complet"
            detail="Toutes les slides, à modifier et réorganiser librement."
            cost={CREDIT_COSTS.wrap}
            wrapId={wrapId}
            signedIn={signedIn}
            credits={credits}
            busy={busy}
            onUnlock={() => void open()}
            onBuyCredits={onBuyCredits}
          />
        </div>

        {message && <p className="mt-4 rounded-xl bg-ink px-4 py-3 text-sm text-white">{message}</p>}
      </div>
    </div>
  );
}
