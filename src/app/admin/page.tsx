import { Banknote, Clock, Coins, Gift, Inbox, Link2, ShoppingBag, Sparkles, Ticket, UserPlus, Users, WalletCards } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatNumber, formatPrice } from "@/lib/format";
import { overview, REASONS, recentActivity, requireAdmin } from "@/lib/server/admin";
import { cell, DayBars, Delta, formatDateTime, Loading, PageHeader, Panel, row, Stat, Table } from "./parts";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

/* The product at a glance: accounts, money, credits, Pro, and what just happened. */
async function Overview() {
  await requireAdmin();
  const [o, activity] = await Promise.all([overview(), recentActivity(10)]);
  return (
    <>
      <PageHeader title="Vue d'ensemble" description="Les comptes, l'argent encaissé, les crédits et WrapCraft Pro." />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={Users} tone="ink" label="Comptes" value={o.users.total} detail={`+${o.users.week} cette semaine · +${o.users.month} en 30 j`} href="/admin/utilisateurs" />
        <Stat icon={Banknote} tone="mint" label="Encaissé" value={formatPrice(o.payments.revenue)} detail={`${formatPrice(o.payments.revenueMonth)} sur 30 jours`} href="/admin/paiements?status=completed" />
        <Stat icon={ShoppingBag} tone="sky" label="Clients" value={o.payments.buyers} detail={`${formatNumber(o.payments.paid)} paiements réussis`} href="/admin/utilisateurs?filter=buyers" />
        <Stat icon={Clock} tone="sun" label="Paiements en attente" value={o.payments.waiting} detail="Commencés ces 3 derniers jours" href="/admin/paiements?status=pending" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <DayBars title="Nouveaux comptes" points={o.series.signups} />
        <DayBars title="Crédits dépensés" points={o.series.spending} />
        <DayBars title="Encaissé" points={o.series.revenue} format={formatPrice} />
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-muted">Crédits</h2>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={WalletCards} tone="brand" label="Sur les comptes" value={o.users.credits} detail={`${formatNumber(o.users.withCredits)} comptes en ont`} href="/admin/utilisateurs?filter=credits" />
        <Stat icon={Coins} tone="brand" label="Vendus" value={o.credits.sold} detail={`+ ${formatNumber(o.credits.given)} ajoutés par l'équipe`} href="/admin/credits?reason=pack" />
        <Stat icon={Sparkles} tone="violet" label="Dépensés" value={o.credits.spent} detail={`${formatNumber(o.credits.spentMonth)} sur 30 jours`} href="/admin/credits" />
        <Stat icon={UserPlus} tone="violet" label="Wraps ouverts" value={o.credits.opened} detail={`${formatNumber(o.credits.images)} exports images · ${formatNumber(o.credits.videos)} vidéos`} href="/admin/credits?reason=wrap" />
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-muted">WrapCraft Pro</h2>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={Ticket} tone="mint" label="Pass actifs" value={o.pro.active} detail={`sur ${formatNumber(o.pro.businesses)} organisateurs`} href="/admin/organisateurs" />
        <Stat icon={Inbox} tone={o.pro.requests ? "brand" : "ink"} label="Demandes à préparer" value={o.pro.requests} detail="Wraps sur mesure" href="/admin/demandes" />
        <Stat icon={Gift} tone="sky" label="Wraps offerts" value={o.credits.linkWraps} detail={`${formatNumber(o.pro.listed)} événements à l'affiche`} />
        <Stat icon={Banknote} tone="mint" label="Pass vendus" value={formatPrice(o.payments.passRevenue)} detail="Encaissé sur Chariow" href="/admin/paiements?product=business" />
      </div>

      <div className="mt-8 grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Panel
          title="Derniers mouvements de crédits"
          flush
          actions={
            <Link href="/admin/credits" className="text-sm font-semibold text-brand-deep hover:underline">
              Tout voir
            </Link>
          }
        >
          <Table head={["Compte", "Mouvement", "Crédits", "Date"]} empty={!activity.length} emptyText="Aucun mouvement pour l'instant.">
            {activity.map((a) => (
              <tr key={a.id} className={row}>
                <td className={`${cell} max-w-64`}>
                  <Link href={`/admin/utilisateurs/${a.userId}`} className="block truncate font-medium hover:underline">
                    {a.email}
                  </Link>
                </td>
                <td className={`${cell} text-muted`}>{REASONS[a.reason] ?? a.reason}</td>
                <td className={cell}>
                  <Delta value={a.delta} />
                </td>
                <td className={`${cell} whitespace-nowrap text-muted`}>{formatDateTime(a.createdAt)}</td>
              </tr>
            ))}
          </Table>
        </Panel>
        <Panel title="Liens partagés" description="Les Wraps envoyés au serveur pour avoir un lien de partage.">
          <div className="grid grid-cols-2 gap-3">
            <Link href="/admin/wraps" className="rounded-lg bg-admin-bg p-4 hover:bg-admin-line/60">
              <p className="text-xs font-medium text-muted">Sur le serveur</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{formatNumber(o.wraps.stored)}</p>
            </Link>
            <Link href="/admin/wraps?shared=1" className="rounded-lg bg-admin-bg p-4 hover:bg-admin-line/60">
              <p className="flex items-center gap-1 text-xs font-medium text-muted">
                <Link2 className="h-3 w-3" /> Liens ouverts
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{formatNumber(o.wraps.shared)}</p>
            </Link>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted">Tous les autres Wraps restent seulement sur l&apos;appareil de leur auteur.</p>
        </Panel>
      </div>
    </>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Overview />
    </Suspense>
  );
}
