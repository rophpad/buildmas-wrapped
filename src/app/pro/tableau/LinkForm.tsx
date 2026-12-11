"use client";

import { LoaderCircle, Plus } from "lucide-react";
import { useActionState } from "react";
import type { FormState } from "@/lib/server/validation";
import { createLinkAction } from "../actions";

/** A new private link: a name for the business, and the wrap it opens. */
export function LinkForm({ kinds, defaultKind }: { kinds: { kind: string; title: string; group: string }[]; defaultKind?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createLinkAction, null);
  const groups = [...new Set(kinds.map((k) => k.group))];
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label>
        <span className="text-sm font-semibold">Nom du lien</span>
        <input name="title" maxLength={60} required placeholder="DevFest Lomé 2026" className="field mt-1.5" />
      </label>
      <label>
        <span className="text-sm font-semibold">Wrap</span>
        <select name="kind" defaultValue={kinds.some((k) => k.kind === defaultKind) ? defaultKind : kinds[0]?.kind} className="field mt-1.5">
          {groups.map((group) => (
            <optgroup key={group} label={group}>
              {kinds
                .filter((k) => k.group === group)
                .map((k) => (
                  <option key={k.kind} value={k.kind}>
                    {k.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="flex items-start gap-2.5 text-sm sm:order-last sm:col-span-3">
        <input type="checkbox" name="listed" defaultChecked className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
        <span>
          <span className="font-semibold">Mettre à l&apos;affiche sur WrapCraft</span>
          <span className="block text-muted">Tout le monde le trouve dans « À l&apos;affiche » et fait son Wrap, tant que votre pass est actif. Sinon, seuls ceux qui ont le lien ou le QR code.</span>
        </span>
      </label>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        Créer le lien
      </button>
      {state?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800 sm:col-span-3">{state.error}</p>}
    </form>
  );
}
