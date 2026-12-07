"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState } from "react";
import type { FormState } from "@/lib/server/validation";
import { saveProfileAction } from "../actions";
import { LogoInput } from "../LogoInput";

/** The name and logo the audience sees: "Proposé par …". */
export function ProfileForm({ name, logo }: { name: string; logo: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfileAction, null);
  return (
    <form action={action} className="grid gap-4">
      <label>
        <span className="text-sm font-semibold">Nom de votre événement ou de votre marque</span>
        <input name="name" defaultValue={name} maxLength={40} required placeholder="GDG Lomé" className="field mt-1.5" />
        <span className="mt-1 block text-xs text-muted">Votre public verra « Proposé par » ce nom.</span>
      </label>
      <div>
        <span className="text-sm font-semibold">Logo (facultatif)</span>
        <div className="mt-1.5">
          <LogoInput name="logo" initial={logo} />
        </div>
      </div>
      {state?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      {state?.success && <p className="text-sm font-semibold text-emerald-700">{state.success}</p>}
      <button className="btn btn-secondary justify-self-start" disabled={pending}>
        {pending && <LoaderCircle className="h-4 w-4 animate-spin" />}
        Enregistrer
      </button>
    </form>
  );
}
