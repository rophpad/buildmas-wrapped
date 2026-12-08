import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { EventCards } from "@/components/EventCards";
import { SiteFooter, SiteHeader } from "@/components/site";
import { liveEvents } from "@/lib/server/business";

export const metadata: Metadata = {
  title: "À l'affiche",
  description: "Les Wraps offerts par les organisateurs d'événements : faites le vôtre, en entier, sans compte.",
};

async function Events() {
  await io(); // Worked out per request: a pass that ends takes its event off at once.
  const events = await liveEvents();
  if (!events.length) {
    return (
      <div className="card mt-8 p-8 text-center">
        <p className="font-semibold">Aucun événement à l&apos;affiche aujourd&apos;hui.</p>
        <p className="mt-1 text-sm text-muted">Votre événement ici, et un Wrap offert à votre public ?</p>
        <Link href="/pro" className="btn btn-secondary mt-5">
          WrapCraft Pro
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-8">
      <EventCards events={events} />
    </div>
  );
}

export default function EventsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
        <h1 className="display text-5xl sm:text-6xl">À l&apos;affiche</h1>
        <p className="mt-2 max-w-xl text-muted">Des Wraps offerts par les organisateurs. Faites le vôtre, en entier, sans compte et sans payer.</p>
        <Suspense fallback={<div className="mt-8 h-48 animate-pulse rounded-3xl bg-surface" />}>
          <Events />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
