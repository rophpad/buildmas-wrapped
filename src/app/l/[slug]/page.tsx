import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { QuizFlow } from "@/components/create/QuizFlow";
import { PageShell } from "@/components/PageShell";
import { bump, linkBySlug, linkState, linkTarget } from "@/lib/server/business";
import { Start } from "./Start";

export const metadata: Metadata = { title: "Votre Wrap", robots: { index: false } };

/*
 * A business's private link (or its QR code). Whoever opens it makes the wrap
 * without an account: the business's pass pays, every slide shows and every
 * export is open. Each visit is counted, nothing about the visitor is kept.
 */
async function Landing({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await io(); // Read and counted per visit.
  const found = await linkBySlug(slug);
  const target = found ? await linkTarget(found.link) : null;
  const state = found ? await linkState(found.link, found.business) : "off";
  const business = found?.business.name.trim() || "l'organisateur";

  if (!found || !target || state !== "open") {
    return (
      <PageShell>
        <div className="card p-8 text-center">
          <h1 className="display text-4xl">Ce lien n&apos;est pas ouvert pour le moment</h1>
          <p className="mt-2 text-muted">{found ? `Revenez un peu plus tard, ou demandez à ${business}.` : "Vérifiez le lien ou le QR code."}</p>
          <Link href="/" className="btn btn-secondary mt-6">
            Découvrir WrapCraft
          </Link>
        </div>
      </PageShell>
    );
  }

  await bump(found.link.id, "visits");

  if (target.kind === "quiz") return <QuizFlow definition={target.definition} link={{ slug, business }} backHref="/" />;

  return (
    <PageShell>
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3">
          {found.business.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={found.business.logoUrl} alt="" className="h-12 w-12 rounded-xl object-contain ring-1 ring-line" />
          )}
          <p className="text-sm font-semibold text-brand-deep">Proposé par {business}</p>
        </div>
        <h1 className="display mt-4 text-4xl sm:text-5xl">{found.link.title}</h1>
        <p className="mt-2 text-muted">Votre Wrap « {target.title} », en entier, à télécharger en images ou en vidéo. Offert, sans compte.</p>
        <Start slug={slug} business={business} href={target.href} />
      </div>
    </PageShell>
  );
}

export default function LinkPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <Landing params={params} />
    </Suspense>
  );
}
