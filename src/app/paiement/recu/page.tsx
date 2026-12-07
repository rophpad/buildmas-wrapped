import { eq } from "drizzle-orm";
import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { payments, users } from "@/db/schema";
import { BUSINESS_PASS } from "@/lib/pricing";
import { db } from "@/lib/server/db";
import { UUID } from "@/lib/server/validation";

export const metadata: Metadata = { title: "Paiement reçu", robots: { index: false } };

/** "a•••@gmail.com": enough for the buyer to know which inbox to open. */
function masked(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}•••@${domain}`;
}

async function emailFor(paymentId: string) {
  if (!UUID.test(paymentId)) return null;
  await connection();
  const [row] = await db().select({ email: users.email, product: payments.product }).from(payments).innerJoin(users, eq(users.id, payments.userId)).where(eq(payments.id, paymentId)).limit(1);
  return row ? { email: masked(row.email), pass: row.product === BUSINESS_PASS.key } : null;
}

async function Received({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { p } = await searchParams;
  const found = typeof p === "string" ? await emailFor(p) : null;
  const email = found?.email;
  return (
    <div className="card p-8 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
        <MailCheck className="h-7 w-7" />
      </span>
      <h1 className="mt-5 display text-4xl">Paiement reçu</h1>
      <p className="mt-2 text-muted">
        {found?.pass ? "Votre pass Pro est actif." : "Vos crédits sont sur votre compte."} Ouvrez le lien que nous venons d&apos;envoyer à {email ? <strong className="text-ink">{email}</strong> : "votre adresse e-mail"} pour les utiliser sur cet appareil.
      </p>
    </div>
  );
}

export default function ReceivedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PageShell back="/mes-wraps">
      <Suspense>
        <Received searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
