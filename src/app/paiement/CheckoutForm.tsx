"use client";

import { Check, LoaderCircle, LockKeyhole } from "lucide-react";
import { useActionState } from "react";
import { DEFAULT_PHONE_COUNTRY, PHONE_COUNTRIES } from "@/lib/server/config";
import type { FormState } from "@/lib/server/validation";
import { startCheckout } from "./actions";

type Props = { wrapId: string; email: string; label: string; price: string; period: string; features: string[] };

export function CheckoutForm({ wrapId, email, label, price, period, features }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(startCheckout, null);
  return (
    <form action={action} className="mt-6 grid gap-4">
      {wrapId && <input type="hidden" name="wrapId" value={wrapId} />}
      <div className="rounded-2xl bg-brand-soft p-5 shadow-[inset_0_0_0_2px_var(--color-brand)]">
        <p className="font-bold">{label}</p>
        <p className="mt-2 flex items-baseline gap-1.5">
          <span className="display text-3xl">{price}</span>
          <span className="text-sm font-semibold text-muted">/ {period}</span>
        </p>
        <ul className="mt-3 grid gap-1.5 text-sm text-muted">
          {features.map((feature) => (
            <li key={feature} className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" />
              {feature}
            </li>
          ))}
        </ul>
      </div>
      <div className="card grid gap-4 p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="text-sm font-medium">Prénom</span>
          <input name="firstName" required autoComplete="given-name" className="field mt-1" />
        </label>
        <label>
          <span className="text-sm font-medium">Nom</span>
          <input name="lastName" required autoComplete="family-name" className="field mt-1" />
        </label>
      </div>
      <label>
        <span className="text-sm font-medium">E-mail</span>
        <input name="email" type="email" required defaultValue={email} autoComplete="email" className="field mt-1" />
        <span className="mt-1 block text-xs text-muted">Votre abonnement est lié à cette adresse. Pas de mot de passe.</span>
      </label>
      <div>
        <span className="text-sm font-medium">Téléphone (Mobile Money)</span>
        <div className="mt-1 grid grid-cols-[8rem_1fr] gap-2">
          <select name="country" defaultValue={DEFAULT_PHONE_COUNTRY} className="field px-2">
            {PHONE_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.dial} {c.name}
              </option>
            ))}
          </select>
          <input name="phone" type="tel" required inputMode="tel" autoComplete="tel-national" placeholder="97 00 00 00" className="field" />
        </div>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-medium text-brand-deep">J&apos;ai un code promo</summary>
        <input name="promoCode" className="field mt-2" autoCapitalize="characters" />
      </details>
      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary py-3 text-base">
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
        {pending ? "Un instant…" : `Payer ${price}`}
      </button>
      <p className="text-center text-xs text-muted">Paiement sécurisé par Chariow · Mobile Money ou carte</p>
      </div>
    </form>
  );
}
