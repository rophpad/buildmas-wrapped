import { ArrowRight, CircleHelp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExportGuide } from "@/components/ExportGuide";
import { SiteFooter, SiteHeader } from "@/components/site";

export const metadata: Metadata = { title: "Exporter une discussion WhatsApp" };

const TIPS = [
  <>Choisissez le fichier <strong>.txt</strong> (Android) ou <strong>.zip</strong> (iPhone) tel quel, sans le renommer.</>,
  <>
    Vous l&apos;avez déjà envoyé dans une discussion WhatsApp (avec vous-même, par exemple) ? Touchez le fichier dans la discussion, puis Partager : « Enregistrer dans Fichiers » sur iPhone, <strong>WrapCraft</strong> sur Android.
  </>,
  <>« Exporter la discussion » n&apos;apparaît pas ? Mettez WhatsApp à jour.</>,
  <>Toujours bloqué ? Écrivez-nous avec un extrait anonymisé de 3 lignes (remplacez les noms et les messages).</>,
];

export default function GuidePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
        <h1 className="display text-5xl sm:text-6xl">Exporter une discussion WhatsApp</h1>
        <p className="mt-3 max-w-2xl text-muted">
          20 secondes, sans rien installer. Choisissez toujours « Sans médias » : le fichier est plus léger et WrapCraft n&apos;a pas besoin des photos.
        </p>
        <div className="mt-8">
          <ExportGuide />
        </div>
        <section className="mt-10 rounded-2xl bg-surface p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <CircleHelp className="h-5 w-5 text-brand-deep" />
            Ça ne marche pas ?
          </h2>
          <ul className="mt-4 grid gap-2.5 text-sm text-muted">
            {TIPS.map((tip, i) => (
              <li key={i} className="flex gap-3">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-[11px] font-semibold text-ink shadow-soft">{i + 1}</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
        <Link href="/creer" className="btn btn-primary mt-8 px-6 py-3">
          Créer mon Wrap
          <ArrowRight className="h-4 w-4" />
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
