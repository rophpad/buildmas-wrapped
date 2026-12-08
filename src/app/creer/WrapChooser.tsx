"use client";

import { ArrowUpRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EventCards } from "@/components/EventCards";
import { TypeIcon } from "@/components/TypeIcon";
import type { LiveEvent } from "@/lib/server/business";
import { CATALOGUE } from "@/lib/wrap/catalogue";

/** Lower case, without accents: "Événement" is found with "evenement". */
function plain(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Every word typed is in the wrap's name (or what it is made from: "WhatsApp", "Quiz"…). */
function matches(query: string, ...texts: string[]) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const haystack = plain(texts.join(" "));
  return words.every((word) => haystack.includes(word));
}

/** The wraps to choose from, « À l'affiche » first, with a search on their names. */
export function WrapChooser({ events }: { events: LiveEvent[] }) {
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;
  const foundEvents = searching ? events.filter((e) => matches(query, e.title, e.wrap, e.business)) : events.slice(0, 3);
  const found = searching ? CATALOGUE.filter((entry) => matches(query, entry.title, entry.source)) : CATALOGUE;

  return (
    <>
      <div className="relative mt-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un Wrap : couple, GitHub, DevFest…"
          aria-label="Rechercher un Wrap"
          className="field pl-12 pr-11 [&::-webkit-search-cancel-button]:hidden"
        />
        {searching && (
          <button type="button" onClick={() => setQuery("")} aria-label="Effacer la recherche" className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {foundEvents.length > 0 && (
        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="display text-3xl">À l&apos;affiche</h2>
            <Link href="/evenements" className="text-sm font-semibold text-brand-deep">
              Tout voir
            </Link>
          </div>
          <p className="mt-1 text-sm text-muted">Offerts par les organisateurs : en entier, sans compte et sans payer.</p>
          <div className="mt-4">
            <EventCards events={foundEvents} />
          </div>
        </section>
      )}

      {found.length > 0 && (
        <div className="panel mt-8 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
          {found.map((entry) => (
            <Link key={entry.type} href={entry.href} className="group rounded-2xl bg-white p-6 transition-shadow hover:shadow-float">
              <div className="flex items-start justify-between gap-2">
                <span className={`grid h-12 w-12 place-items-center rounded-2xl ${entry.tint}`}>
                  <TypeIcon type={entry.type} className="h-6 w-6" />
                </span>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-white transition-transform group-hover:rotate-45">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <h2 className="display mt-6 text-3xl">{entry.title}</h2>
              <p className="mt-1 text-sm text-muted">{entry.pitch}</p>
              <p className="mt-4 text-xs font-semibold text-ink/50">
                {entry.source} · {entry.slides}
              </p>
            </Link>
          ))}
        </div>
      )}

      {searching && !found.length && !foundEvents.length && (
        <div className="card mt-8 p-8 text-center">
          <p className="font-semibold">Aucun Wrap ne correspond à « {query.trim()} ».</p>
          <button type="button" onClick={() => setQuery("")} className="btn btn-secondary mt-4">
            Voir tous les Wraps
          </button>
        </div>
      )}
    </>
  );
}
