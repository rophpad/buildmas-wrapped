import { Gift } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { FlowHeader } from "@/components/FlowHeader";
import { liveEvents } from "@/lib/server/business";
import { WrapChooser } from "./WrapChooser";

export const metadata: Metadata = { title: "Créer mon Wrap" };

/** The chooser with « À l'affiche »: read per request, since an event leaves the moment its pass ends. */
async function WithEvents() {
  await io();
  return <WrapChooser events={await liveEvents()} />;
}

export default function ChooseTypePage() {
  return (
    <div className="min-h-screen bg-white">
      <FlowHeader step={1} />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
        <h1 className="display text-5xl sm:text-6xl">Pour qui créez-vous votre Wrap ?</h1>
        <p className="mt-2 text-muted">Choisissez un type. Vous pourrez tout modifier ensuite.</p>
        {/* The types show at once; the events join them when they are read. */}
        <Suspense fallback={<WrapChooser events={[]} />}>
          <WithEvents />
        </Suspense>
        <p className="mt-8 flex items-center gap-2 text-sm text-muted">
          <Gift className="h-4 w-4" />
          Envie de l&apos;offrir ? Ajoutez une page cadeau au moment d&apos;exporter : message et date de révélation.
        </p>
      </main>
    </div>
  );
}
