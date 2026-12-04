"use client";

import { LoaderCircle, MailCheck, Send } from "lucide-react";
import { useActionState } from "react";
import type { FormState } from "@/lib/server/validation";
import { requestLink } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(requestLink, null);
  if (state?.success) {
    return (
      <div className="card mt-6 flex gap-3 p-5">
        <MailCheck className="h-6 w-6 shrink-0 text-emerald-600" />
        <div className="min-w-0">
        <p className="font-semibold">{state.success}</p>
        {state.devLink && (
          <a href={state.devLink} className="mt-3 block break-all text-sm text-brand-deep underline">
            (dev) Ouvrir le lien : {state.devLink}
          </a>
        )}
        </div>
      </div>
    );
  }
  return (
    <form action={action} className="card mt-6 grid gap-4 p-5">
      {next && <input type="hidden" name="suite" value={next} />}
      <label>
        <span className="text-sm font-medium">Votre e-mail</span>
        <input name="email" type="email" required autoComplete="email" className="field mt-1" placeholder="vous@exemple.com" />
      </label>
      {state?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary py-3">
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {pending ? "Envoi…" : "Recevoir mon lien de connexion"}
      </button>
    </form>
  );
}
