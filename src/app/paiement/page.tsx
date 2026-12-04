import { Coins } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { formatPrice } from "@/lib/format";
import { CREDIT_COSTS, CREDIT_PACKS, creditLabel, findPack } from "@/lib/pricing";
import { insidePath } from "@/lib/server/magic-link";
import { currentUser } from "@/lib/server/session";
import { canEditWrap, findWrap } from "@/lib/server/wraps";
import { CheckoutForm } from "./CheckoutForm";

export const metadata: Metadata = { title: "Acheter des crédits", robots: { index: false } };

const ERRORS: Record<string, string> = {
  paiement: "Nous n'avons pas pu vérifier le paiement. Réessayez.",
  "paiement-annule": "Le paiement a été annulé ou a échoué. Vous pouvez réessayer.",
};

/** What a pack is enough for, in a few words. */
function packNote(credits: number) {
  const images = Math.floor(credits / CREDIT_COSTS.images);
  const videos = Math.floor(credits / CREDIT_COSTS.video);
  return `${images} export${images > 1 ? "s" : ""} en images, ou ${videos} en vidéo`;
}

async function Checkout({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { wrap: wrapId, erreur, pack: packParam, suite } = await searchParams;
  await io(); // DB and session reads below must run per request.
  const wrap = typeof wrapId === "string" ? await findWrap(wrapId) : null;
  if (typeof wrapId === "string" && (!wrap || !(await canEditWrap(wrap)))) {
    return (
      <div className="card p-6">
        <h1 className="display text-4xl">Wrap introuvable</h1>
        <p className="mt-2 text-muted">Ouvrez votre Wrap dans l&apos;éditeur puis touchez « Exporter ».</p>
        <Link href="/mes-wraps" className="btn btn-primary mt-5">
          Mes Wraps
        </Link>
      </div>
    );
  }
  const user = await currentUser();
  const selected = findPack(packParam) ?? CREDIT_PACKS[0];
  const packs = CREDIT_PACKS.map((pack) => ({ key: pack.key, credits: pack.credits, price: formatPrice(pack.amount), note: packNote(pack.credits) }));
  return (
    <>
      <h1 className="display text-4xl sm:text-5xl">Achetez des crédits</h1>
      <p className="mt-2 text-muted">
        {wrap ? `Pour exporter « ${wrap.title} ». ` : ""}
        Un nouveau Wrap coûte {creditLabel(CREDIT_COSTS.wrap)}, l&apos;export en images {CREDIT_COSTS.images}, l&apos;export en vidéo {CREDIT_COSTS.video}. Les crédits restent sur votre compte, sans date limite.
      </p>
      {user && (
        <p className="mt-4 flex items-center gap-2 text-sm font-semibold">
          <Coins className="h-4 w-4 text-brand-deep" />
          Vous avez {creditLabel(user.credits)}.
        </p>
      )}
      {typeof erreur === "string" && ERRORS[erreur] && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{ERRORS[erreur]}</p>}
      <CheckoutForm wrapId={wrap?.id ?? ""} back={wrap ? "" : (insidePath(suite) ?? "")} email={user?.email ?? ""} packs={packs} selected={selected.key} />
    </>
  );
}

export default function PaymentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PageShell back="/mes-wraps">
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Checkout searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
