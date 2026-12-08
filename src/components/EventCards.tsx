import { ArrowUpRight, Ticket } from "lucide-react";
import Link from "next/link";
import type { LiveEvent } from "@/lib/server/business";

/** The wraps « À l'affiche »: each opens its organiser's link, where the wrap is made for free. */
export function EventCards({ events }: { events: LiveEvent[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => (
        <Link key={event.slug} href={`/l/${event.slug}`} className="group card flex flex-col p-6 transition-shadow hover:shadow-float">
          <div className="flex items-start justify-between gap-2">
            {event.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.logoUrl} alt="" className="h-12 w-12 rounded-2xl bg-white object-contain ring-1 ring-line" />
            ) : (
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
                <Ticket className="h-6 w-6" />
              </span>
            )}
            <span className="pill bg-mint/30 text-emerald-800">Offert</span>
          </div>
          <h3 className="display mt-6 text-3xl">{event.title}</h3>
          <p className="mt-1 text-sm text-muted">
            {event.wrap} · par {event.business}
          </p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-deep">
            Faire mon Wrap
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:rotate-45" />
          </span>
        </Link>
      ))}
    </div>
  );
}
