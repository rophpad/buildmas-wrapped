import type { Metadata } from "next";
import { cacheLife, io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { giftFor, sharedWrap } from "@/lib/server/wraps";
import { GiftLocked } from "./GiftGate";
import { SharePlayer } from "./SharePlayer";

const SITE = { type: "website", siteName: "WrapCraft", locale: "fr_FR" } as const;

/**
 * What a link preview needs, kept a few minutes: the title, the number of
 * stories, and whether it is a gift (which stays a surprise: no title, no names).
 */
async function previewOf(shareId: string) {
  "use cache";
  cacheLife("minutes");
  const wrap = await sharedWrap(shareId);
  if (!wrap) return null;
  return {
    title: wrap.title.trim(),
    stories: wrap.slides.filter((slide) => !slide.hidden).length,
    gift: Boolean(giftFor(wrap.gift).gift),
  };
}

/**
 * What a link preview shows (WhatsApp, X, LinkedIn…): the wrap's own title, and
 * its cover drawn by opengraph-image.tsx. Pages stay out of search results.
 */
export async function generateMetadata({ params }: PageProps<"/s/[shareId]">): Promise<Metadata> {
  const { shareId } = await params;
  const preview = await previewOf(shareId);
  const robots = { index: false, follow: false };
  if (!preview) return { title: "Un Wrap pour vous", robots };
  const title = preview.gift ? "Un cadeau vous attend" : preview.title || "Un Wrap pour vous";
  const description = preview.gift ? "Un Wrap en stories, fait pour vous. Ouvrez-le." : `${preview.stories} stories à regarder. Fait avec WrapCraft.`;
  return {
    title,
    description,
    robots,
    openGraph: { ...SITE, title, description, url: `/s/${shareId}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

async function Shared({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  await io(); // DB and session reads below must run per request.
  const shared = await sharedWrap(shareId);
  if (!shared) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-surface p-6 text-center">
        <div className="card max-w-sm p-8">
          <h1 className="display text-4xl">Ce lien n&apos;est plus actif</h1>
          <p className="mt-2 text-muted">Son auteur l&apos;a peut-être désactivé.</p>
          <Link href="/" className="btn btn-primary mt-6">
            Créer mon Wrap
          </Link>
        </div>
      </div>
    );
  }
  // Only the slides go to the browser: never the stats behind them.
  const { stats: _stats, gift: saved, ...document } = shared;
  void _stats;
  // Gift page: nothing but the countdown leaves the server before the reveal date.
  const { gift, locked } = giftFor(saved);
  if (gift && locked) return <GiftLocked to={gift.to} from={gift.from} revealAt={gift.revealAt} />;
  return <SharePlayer wrap={{ ...document, stats: null }} gift={gift} />;
}

export default function SharePage({ params }: PageProps<"/s/[shareId]">) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#0b0d10]" />}>
      <Shared params={params} />
    </Suspense>
  );
}
