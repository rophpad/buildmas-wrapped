"use client";

import { KeyRound, LoaderCircle, MailCheck, Send } from "lucide-react";
import { useActionState, useState } from "react";
import type { FormState } from "@/lib/server/validation";
import { requestLink, verifyCode } from "./actions";

/** Google's own "G", as its sign-in buttons show it. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/**
 * Sign-in without a password: Google in one tap when it is set up, or an
 * e-mail address, then the 6-digit code sent to it (the e-mail also has a
 * link, for whoever reads it on the same device).
 */
export function LoginForm({ next, google = false }: { next?: string; google?: boolean }) {
  // Starting over with another address remounts the form, clearing what was sent.
  const [round, setRound] = useState(0);
  return <Steps key={round} next={next} google={google} onRestart={() => setRound((n) => n + 1)} />;
}

function Steps({ next, google, onRestart }: { next?: string; google: boolean; onRestart: () => void }) {
  const [sent, request, sending] = useActionState<FormState, FormData>(requestLink, null);
  const [checked, verify, verifying] = useActionState<FormState, FormData>(verifyCode, null);
  const email = sent?.success && sent.email ? sent.email : null;

  if (email) {
    return (
      <form action={verify} className="card mt-6 flex flex-col gap-4 p-5">
        <input type="hidden" name="email" value={email} />
        <div className="flex gap-3">
          <MailCheck className="h-6 w-6 shrink-0 text-emerald-600" />
          <p className="min-w-0">
            <span className="font-semibold">{sent?.success}</span>
            <span className="block text-sm text-muted">Tapez le code à 6 chiffres reçu par e-mail, ou touchez le bouton dans l&apos;e-mail.</span>
          </p>
        </div>
        <label>
          <span className="text-sm font-medium">Code</span>
          <input
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            autoFocus
            placeholder="123456"
            className="field mt-1 text-center font-mono text-2xl tracking-[0.4em]"
          />
        </label>
        {checked?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{checked.error}</p>}
        <button type="submit" disabled={verifying} className="btn btn-primary py-3">
          {verifying ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Se connecter
        </button>
        <button type="button" onClick={onRestart} className="text-sm font-semibold text-brand-deep">
          Changer d&apos;adresse ou renvoyer un code
        </button>
        {sent?.devCode && (
          <p className="break-all text-sm text-muted">
            (dev) Code : <strong className="font-mono text-ink">{sent.devCode}</strong> ·{" "}
            <a href={sent.devLink} className="text-brand-deep underline">
              ouvrir le lien
            </a>
          </p>
        )}
      </form>
    );
  }

  return (
    <div className="card mt-6 flex flex-col gap-4 p-5">
      {google && (
        <>
          <a href={`/api/auth/google${next ? `?suite=${encodeURIComponent(next)}` : ""}`} className="btn btn-secondary py-3">
            <GoogleMark />
            Continuer avec Google
          </a>
          <div className="flex items-center gap-3 text-xs font-semibold text-muted" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            ou
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}
      <form action={request} className="flex flex-col gap-4">
        {next && <input type="hidden" name="suite" value={next} />}
        <label>
          <span className="text-sm font-medium">Votre e-mail</span>
          <input name="email" type="email" required autoComplete="email" defaultValue={sent?.email} className="field mt-1" placeholder="vous@exemple.com" />
        </label>
        {sent?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{sent.error}</p>}
        <button type="submit" disabled={sending} className="btn btn-primary py-3">
          {sending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {sending ? "Envoi…" : "Recevoir un code"}
        </button>
      </form>
    </div>
  );
}
