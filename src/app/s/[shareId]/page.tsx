import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { wraps } from "@/db/schema";
import { db } from "@/lib/server/db";
import { giftFor } from "@/lib/server/wraps";
import { GiftLocked } from "./GiftGate";
import { SharePlayer } from "./SharePlayer";

export const metadata: Metadata = { title: "Un Wrap pour vous", robots: { index: false } };

async function Shared({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  await io(); // DB and session reads below must run per request.
  const [row] = /^[\w-]{10,40}$/.test(shareId)
    ? await db()
        .select({ document: wraps.document })
        .from(wraps)
        .where(and(eq(wraps.shareId, shareId), eq(wraps.shareEnabled, true)))
        .limit(1)
    : [];
  if (!row) {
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
  const { stats: _stats, gift: saved, ...document } = row.document;
  void _stats;
  // Gift page: nothing but the countdown leaves the server before the reveal date.
  const { gift, locked } = giftFor(saved);
  if (gift && locked) return <GiftLocked to={gift.to} from={gift.from} revealAt={gift.revealAt} />;
  return <SharePlayer wrap={{ ...document, stats: null }} gift={gift} />;
}

export default function SharePage({ params }: { params: Promise<{ shareId: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#0b0d10]" />}>
      <Shared params={params} />
    </Suspense>
  );
}
