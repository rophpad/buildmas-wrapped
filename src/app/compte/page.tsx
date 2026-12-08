import { BadgeCheck, Coins, LayoutDashboard, LogOut, Mail } from "lucide-react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { formatDay } from "@/lib/format";
import { creditLabel } from "@/lib/pricing";
import { isAdmin } from "@/lib/server/business";
import { accountState } from "@/lib/server/credits";
import { accountUser } from "@/lib/server/payments";
import { SignIn } from "../connexion/SignIn";
import { logout } from "../connexion/actions";

export const metadata: Metadata = { title: "Mon compte", robots: { index: false } };

async function Account() {
  await io(); // The session is read per request.
  const user = await accountUser();
  if (!user) {
    return (
      <>
        <h1 className="display text-5xl">Mon compte</h1>
        <p className="mt-2 text-muted">Des crédits ? Retrouvez-les avec votre e-mail. Pas de mot de passe à retenir.</p>
        <SignIn next="/compte" />
        <Link href="/paiement?suite=/compte" className="btn btn-secondary mt-4">
          <Coins className="h-4 w-4" />
          Acheter des crédits
        </Link>
      </>
    );
  }
  const { credits, subscribed, subscribedUntil } = accountState(user);
  return (
    <>
      <h1 className="display text-5xl">Mon compte</h1>
      <div className="card mt-6 grid gap-5 p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-lg font-bold uppercase text-white">{user.email[0]}</span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <Mail className="h-4 w-4 shrink-0" />
              E-mail
            </p>
            <p className="truncate font-semibold">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-soft p-4">
          <div>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <Coins className="h-4 w-4 shrink-0 text-brand-deep" />
              Crédits
            </p>
            <p className="display text-4xl">{creditLabel(credits)}</p>
          </div>
          <Link href="/paiement?suite=/compte" className="btn btn-primary">
            Acheter des crédits
          </Link>
        </div>
        {subscribed && subscribedUntil && (
          <p className="flex items-start gap-2 text-sm text-emerald-700">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" />
            Abonnement actif jusqu&apos;au {formatDay(subscribedUntil)} : rien ne vous coûte de crédits d&apos;ici là.
          </p>
        )}
      </div>
      <form action={logout} className="mt-4 flex flex-wrap gap-2">
        {isAdmin(user) && (
          <Link href="/admin" className="btn btn-primary">
            <LayoutDashboard className="h-4 w-4" />
            Administration
          </Link>
        )}
        <button className="btn btn-secondary">
          <LogOut className="h-4 w-4" />
          Se déconnecter
        </button>
      </form>
    </>
  );
}

export default function AccountPage() {
  return (
    <PageShell back="/mes-wraps">
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Account />
      </Suspense>
    </PageShell>
  );
}
