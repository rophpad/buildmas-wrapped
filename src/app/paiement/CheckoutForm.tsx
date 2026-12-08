"use client";

import { BadgeCheck, Check, Coins, LoaderCircle, LockKeyhole } from "lucide-react";
import { useActionState, useState } from "react";
import { DEFAULT_PHONE_COUNTRY, PHONE_COUNTRIES } from "@/lib/server/config";
import type { FormState } from "@/lib/server/validation";
import { startCheckout } from "./actions";

type Pack = { key: string; name: string; price: string; note: string };
/** `pass`: the Pro pass is bought, not credits. */
type Props = { wrapId: string; back: string; email: string; packs: Pack[]; selected: string; pass?: boolean };

export function CheckoutForm({ wrapId, back, email, packs, selected, pass = false }: Props) {
  const Icon = pass ? BadgeCheck : Coins;
  const [state, action, pending] = useActionState<FormState, FormData>(startCheckout, null);
  const [choice, setChoice] = useState(selected);
  const pack = packs.find((entry) => entry.key === choice) ?? packs[0];
  return (
    <form action={action} className="mt-6 grid gap-4">
      {wrapId && <input type="hidden" name="wrapId" value={wrapId} />}
      {back && <input type="hidden" name="suite" value={back} />}
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">{pass ? "Offre" : "Pack de crédits"}</legend>
        {packs.map((entry) => {
          const on = entry.key === pack.key;
          return (
            <label key={entry.key} className={`relative cursor-pointer rounded-2xl p-5 transition-colors ${on ? "bg-brand-soft shadow-[inset_0_0_0_2px_var(--color-brand)]" : "bg-white shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-surface"}`}>
              <input type="radio" name="pack" value={entry.key} checked={on} onChange={() => setChoice(entry.key)} className="sr-only" />
              {on && <Check className="absolute right-4 top-4 h-5 w-5 text-brand-deep" />}
              <span className="flex items-center gap-2 font-bold">
                <Icon className="h-4 w-4 text-brand-deep" />
                {entry.name}
              </span>
              <span className="display mt-2 block text-3xl">{entry.price}</span>
              <span className="mt-1 block text-sm text-muted">{entry.note}</span>
            </label>
          );
        })}
      </fieldset>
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
        <span className="mt-1 block text-xs text-muted">{pass ? "Le pass est ajouté au compte de cette adresse. Pas de mot de passe." : "Vos crédits sont ajoutés au compte de cette adresse. Pas de mot de passe."}</span>
      </label>
      <div>
        <span className="text-sm font-medium">Téléphone</span>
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
        <span className="mt-1 block text-xs text-muted">Demandé par Chariow. Vous choisissez comment payer à l&apos;étape suivante.</span>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-medium text-brand-deep">J&apos;ai un code promo</summary>
        <input name="promoCode" className="field mt-2" autoCapitalize="characters" />
      </details>
      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary py-3 text-base">
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
        {pending ? "Un instant…" : `Payer ${pack.price}`}
      </button>
      <p className="text-center text-xs text-muted">Paiement sécurisé par Chariow · Mobile Money ou carte</p>
      </div>
    </form>
  );
}
