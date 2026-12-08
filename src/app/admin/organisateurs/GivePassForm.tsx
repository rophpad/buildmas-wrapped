"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState } from "react";
import type { FormState } from "@/lib/server/validation";
import { givePassAction } from "../actions";

/** 30 days of pass for an organiser, by e-mail (an account is made if there is none). */
export function GivePassForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(givePassAction, null);
  return (
    <form action={action} className="grid gap-2 sm:grid-cols-[1fr_auto]">
      <input type="email" name="email" required placeholder="organisateur@exemple.com" className="field" />
      <button className="btn btn-primary" disabled={pending}>
        {pending && <LoaderCircle className="h-4 w-4 animate-spin" />}
        Ajouter 30 jours
      </button>
      {state?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800 sm:col-span-2">{state.error}</p>}
      {state?.success && <p className="rounded-xl bg-mint/20 p-3 text-sm font-semibold text-emerald-800 sm:col-span-2">{state.success}</p>}
    </form>
  );
}
