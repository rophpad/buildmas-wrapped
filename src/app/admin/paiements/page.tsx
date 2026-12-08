import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatPrice } from "@/lib/format";
import { listPayments, pageOf, PAYMENT_STATUSES, PRODUCTS, requireAdmin } from "@/lib/server/admin";
import { syncPaymentAction } from "../actions";
import { Badge, cell, formatDateTime, Loading, one, OPEN_STATUSES, PageHeader, Pager, Panel, paymentTone, row, Table, Toolbar } from "../parts";
import { AutoSelect, RowAction } from "../ui";

export const metadata: Metadata = { title: "Paiements", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;

const STATUS_FILTER: Record<string, string> = { "": "Tous les statuts", completed: "Payé", manual: "Ajout de l'équipe", pending: "En attente", failed: "Échoué", abandoned: "Abandonné" };

async function Payments({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const params = await searchParams;
  const q = one(params.q);
  const status = one(params.status) in STATUS_FILTER ? one(params.status) : "";
  const product = one(params.product) in PRODUCTS ? one(params.product) : "";
  const page = pageOf(params.page);
  const { rows, total, amount } = await listPayments({ q, status, product, page });
  return (
    <>
      <PageHeader
        title="Paiements"
        description="Les ventes Chariow et les ajouts faits par l'équipe."
        actions={
          <div className="rounded-lg border border-admin-line bg-white px-4 py-2 text-right">
            <p className="text-xs text-muted">Reçu pour cette vue</p>
            <p className="font-bold tabular-nums">{formatPrice(amount)}</p>
          </div>
        }
      />
      <Panel flush>
        <Toolbar q={q} placeholder="E-mail ou id de vente Chariow">
          <AutoSelect name="status" value={status} options={STATUS_FILTER} />
          <AutoSelect name="product" value={product} options={{ "": "Tous les produits", ...PRODUCTS }} />
        </Toolbar>
        <Table head={["Date", "Compte", "Produit", "Montant", "Statut", "Vente Chariow", ""]} empty={!rows.length} emptyText="Aucun paiement ne correspond.">
          {rows.map(({ payment: p, email }) => (
            <tr key={p.id} className={row}>
              <td className={`${cell} whitespace-nowrap text-muted`}>{formatDateTime(p.createdAt)}</td>
              <td className={`${cell} max-w-56`}>
                <Link href={`/admin/utilisateurs/${p.userId}`} className="block truncate font-medium hover:underline">
                  {email}
                </Link>
              </td>
              <td className={cell}>
                {PRODUCTS[p.product] ?? p.product}
                {p.product === "manual" && p.credits > 0 && <span className="text-muted"> · {p.credits} crédits</span>}
              </td>
              <td className={`${cell} whitespace-nowrap font-medium tabular-nums`}>{formatPrice(p.amount)}</td>
              <td className={cell}>
                <Badge tone={paymentTone(p.status)}>{PAYMENT_STATUSES[p.status] ?? p.status}</Badge>
              </td>
              <td className={`${cell} max-w-40 truncate font-mono text-xs text-muted`}>{p.chariowSaleId ?? "—"}</td>
              <td className={`${cell} text-right`}>
                {OPEN_STATUSES.includes(p.status) && p.chariowSaleId && (
                  <RowAction action={syncPaymentAction} fields={{ id: p.id }} toast="Paiement revérifié.">
                    Revérifier
                  </RowAction>
                )}
              </td>
            </tr>
          ))}
        </Table>
        <Pager page={page} total={total} path="/admin/paiements" params={{ q, status, product }} />
      </Panel>
    </>
  );
}

export default function PaymentsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Loading />}>
      <Payments searchParams={searchParams} />
    </Suspense>
  );
}
