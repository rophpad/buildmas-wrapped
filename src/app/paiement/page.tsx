import { BadgeCheck } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { formatDay, formatPrice } from "@/lib/format";
import { SUBSCRIPTION, SUBSCRIPTION_FEATURES } from "@/lib/pricing";
import { activeSubscription, currentUser } from "@/lib/server/session";
import { canEditWrap, findWrap } from "@/lib/server/wraps";
import { CheckoutForm } from "./CheckoutForm";

export const metadata: Metadata = { title: "Abonnement", robots: { index: false } };

const ERRORS: Record<string, string> = {
  paiement: "Nous n'avons pas pu vérifier le paiement. Réessayez.",
  "paiement-annule": "Le paiement a été annulé ou a échoué. Vous pouvez réessayer.",
};

async function Checkout({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { wrap: wrapId, erreur, prolonger } = await searchParams;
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
  const back = wrap ? `/editeur/${wrap.id}` : "/mes-wraps";
  const until = await activeSubscription();
  if (until && prolonger !== "1") {
    return (
      <div className="card p-6">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
          <BadgeCheck className="h-6 w-6" />
        </span>
        <h1 className="mt-4 display text-4xl">Votre abonnement est actif</h1>
        <p className="mt-2 text-muted">Vous pouvez exporter tous vos Wraps jusqu&apos;au {formatDay(until)}.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={back} className="btn btn-primary">
            {wrap ? "Ouvrir l'éditeur" : "Mes Wraps"}
          </Link>
          <Link href={`/paiement?prolonger=1${wrap ? `&wrap=${wrap.id}` : ""}`} className="btn btn-secondary">
            Ajouter un mois
          </Link>
        </div>
      </div>
    );
  }
  const user = await currentUser();
  return (
    <>
      <h1 className="display text-4xl sm:text-5xl">{until ? "Prolongez votre abonnement" : wrap ? `Exportez « ${wrap.title} »` : "Abonnez-vous à WrapCraft"}</h1>
      <p className="mt-2 text-muted">
        {until ? `Un mois de plus, ajouté après le ${formatDay(until)}.` : "Un seul abonnement pour exporter tous vos Wraps. Pas de renouvellement automatique."}
      </p>
      {typeof erreur === "string" && ERRORS[erreur] && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{ERRORS[erreur]}</p>}
      <CheckoutForm wrapId={wrap?.id ?? ""} email={user?.email ?? ""} label={SUBSCRIPTION.label} price={formatPrice(SUBSCRIPTION.amount)} period={SUBSCRIPTION.period} features={SUBSCRIPTION_FEATURES} />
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
