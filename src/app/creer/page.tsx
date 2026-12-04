import { ArrowUpRight, Gift } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FlowHeader } from "@/components/FlowHeader";
import { TypeIcon } from "@/components/TypeIcon";
import { CATALOGUE } from "@/lib/wrap/catalogue";

export const metadata: Metadata = { title: "Créer mon Wrap" };

export default function ChooseTypePage() {
  return (
    <div className="min-h-screen bg-white">
      <FlowHeader step={1} />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
        <h1 className="display text-5xl sm:text-6xl">Pour qui créez-vous votre Wrap ?</h1>
        <p className="mt-2 text-muted">Choisissez un type. Vous pourrez tout modifier ensuite.</p>
        <div className="panel mt-8 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATALOGUE.map((entry) => (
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
        <p className="mt-8 flex items-center gap-2 text-sm text-muted">
          <Gift className="h-4 w-4" />
          Envie de l&apos;offrir ? Ajoutez une page cadeau au moment d&apos;exporter : message et date de révélation.
        </p>
      </main>
    </div>
  );
}
