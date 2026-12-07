"use client";

import { LoaderCircle, Send } from "lucide-react";
import { useActionState, useState } from "react";
import type { FormState } from "@/lib/server/validation";
import { requestCustomAction } from "../actions";
import { LogoInput } from "../LogoInput";

const STARTERS = [
  { title: "Première fois à l'événement ?", answers: "Oui, toute première fois\nNon, je suis un habitué\nJ'étais là à la toute première" },
  { title: "Ton super-pouvoir du jour ?", answers: "Prendre des notes\nParler à tout le monde\nÊtre premier au buffet" },
  { title: "Une chose que tu ramènes à la maison ?", answers: "Une idée de projet\nPlein de contacts\nUne motivation à bloc" },
];

const DEFAULT_COLORS = ["#FF5C39", "#151334", "#FFC93C", "#2FD4A0"];

/**
 * A custom wrap request: the event, three to six questions with their
 * answers (or open to the user's own words), four colours and a logo. The
 * WrapCraft team turns it into a quiz wrap.
 */
export function RequestForm({ event, logo }: { event: string; logo: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(requestCustomAction, null);
  const [count, setCount] = useState(4);
  return (
    <form action={action} className="mt-6 grid gap-5">
      <div className="card grid gap-4 p-5">
        <label>
          <span className="text-sm font-semibold">Nom de l&apos;événement</span>
          <input name="event" defaultValue={event} maxLength={60} required placeholder="DevFest Lomé 2026" className="field mt-1.5" />
        </label>
        <div>
          <span className="text-sm font-semibold">Logo</span>
          <div className="mt-1.5">
            <LogoInput name="logo" initial={logo} />
          </div>
        </div>
        <div>
          <span className="text-sm font-semibold">Vos quatre couleurs</span>
          <div className="mt-1.5 flex flex-wrap gap-3">
            {DEFAULT_COLORS.map((color, i) => (
              <label key={i} className="flex items-center gap-2 rounded-xl bg-surface p-2 pr-3 text-sm">
                <input type="color" name={`c${i}`} defaultValue={color} className="h-9 w-9 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
                Couleur {i + 1}
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3">
        <p className="text-sm text-muted">Des questions courtes et drôles, une réponse en un tap. Pas de note sur 10 : c&apos;est un Wrap à partager, pas un questionnaire.</p>
        {Array.from({ length: count }, (_, i) => (
          <fieldset key={i} className="card grid gap-3 p-5">
            <legend className="sr-only">Question {i + 1}</legend>
            <label>
              <span className="text-sm font-semibold">Question {i + 1}</span>
              <input name={`q${i}`} maxLength={90} defaultValue={STARTERS[i]?.title} placeholder="Ta phrase de la journée ?" className="field mt-1.5" />
            </label>
            <label>
              <span className="text-sm font-semibold">Réponses proposées, une par ligne (5 au plus)</span>
              <textarea name={`a${i}`} rows={4} defaultValue={STARTERS[i]?.answers} className="field mt-1.5" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={`o${i}`} className="h-4 w-4 accent-brand" />
              Le public peut aussi écrire sa propre réponse
            </label>
          </fieldset>
        ))}
        {count < 6 && (
          <button type="button" onClick={() => setCount((n) => n + 1)} className="btn btn-secondary justify-self-start">
            Ajouter une question
          </button>
        )}
      </div>

      <label className="card p-5">
        <span className="text-sm font-semibold">Autre chose à nous dire ? (facultatif)</span>
        <textarea name="notes" rows={3} maxLength={800} placeholder="Le ton, une blague interne, la date de l'événement…" className="field mt-1.5" />
      </label>

      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      <button className="btn btn-primary justify-self-start py-3" disabled={pending}>
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        Envoyer la demande
      </button>
    </form>
  );
}
