import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDay } from "@/lib/format";
import { requireAdmin } from "@/lib/server/admin";
import { allCustomWraps } from "@/lib/server/business";
import { Badge, cell, Loading, PageHeader, Panel, row, Table } from "../parts";
import { btn } from "../styles";

export const metadata: Metadata = { title: "Demandes de Wraps sur mesure", robots: { index: false } };

const LABELS: Record<string, string> = { requested: "À préparer", published: "Publié", rejected: "Refusé" };
const TONES = { requested: "brand", published: "good", rejected: "bad" } as const;

/* What Pro organisers asked for: the requests waiting first. */
async function Requests() {
  await requireAdmin();
  const rows = await allCustomWraps();
  const waiting = rows.filter(({ wrap }) => wrap.status === "requested").length;
  return (
    <>
      <PageHeader title="Demandes de Wraps sur mesure" description={waiting ? `${waiting} demande${waiting > 1 ? "s" : ""} à préparer. Les demandes en attente passent en premier.` : "Aucune demande en attente."} />
      <Panel flush>
        <Table head={["Événement", "Organisateur", "Questions", "Reçue le", "Statut", ""]} empty={!rows.length} emptyText="Aucune demande pour l'instant.">
          {rows.map(({ wrap, name, email }) => (
            <tr key={wrap.id} className={row}>
              <td className={`${cell} max-w-64`}>
                <Link href={`/admin/demandes/${wrap.id}`} className="block truncate font-medium hover:underline">
                  {wrap.request.event}
                </Link>
              </td>
              <td className={`${cell} max-w-56`}>
                <Link href={`/admin/utilisateurs/${wrap.ownerId}`} className="block truncate hover:underline">
                  {name || email}
                </Link>
              </td>
              <td className={`${cell} tabular-nums text-muted`}>{wrap.request.questions.length}</td>
              <td className={`${cell} whitespace-nowrap text-muted`}>{formatDay(wrap.createdAt)}</td>
              <td className={cell}>
                <Badge tone={TONES[wrap.status as keyof typeof TONES] ?? "plain"}>{LABELS[wrap.status] ?? wrap.status}</Badge>
              </td>
              <td className={`${cell} text-right`}>
                <Link href={`/admin/demandes/${wrap.id}`} className={wrap.status === "requested" ? btn.rowPrimary : btn.row}>
                  {wrap.status === "requested" ? "Préparer" : "Ouvrir"}
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}

export default function RequestsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Requests />
    </Suspense>
  );
}
