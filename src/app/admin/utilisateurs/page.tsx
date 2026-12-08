import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDay, formatPrice } from "@/lib/format";
import { listUsers, pageOf, requireAdmin, USER_FILTERS, USER_SORTS, type UserFilter, type UserSort } from "@/lib/server/admin";
import { passActive } from "@/lib/server/business";
import { isSubscribed } from "@/lib/server/credits";
import { createUserAction } from "../actions";
import { Badge, cell, Loading, one, PageHeader, Pager, Panel, row, Table, Toolbar } from "../parts";
import { btn, input, label } from "../styles";
import { AutoSelect, Cancel, Modal, ModalForm, Submit } from "../ui";

export const metadata: Metadata = { title: "Utilisateurs", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;

async function Users({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const params = await searchParams;
  const q = one(params.q);
  const filter = (one(params.filter) in USER_FILTERS ? one(params.filter) : "all") as UserFilter;
  const sort = (one(params.sort) in USER_SORTS ? one(params.sort) : "recent") as UserSort;
  const page = pageOf(params.page);
  const { rows, total } = await listUsers({ q, filter, sort, page });
  return (
    <>
      <PageHeader
        title="Utilisateurs"
        description="Chaque compte, ses crédits et ce qu'il a payé."
        actions={
          <Modal
            trigger={
              <>
                <Plus className="h-4 w-4" />
                Créer un compte
              </>
            }
            triggerClassName={btn.primary}
            title="Créer un compte"
            description="La personne se connectera avec cet e-mail. Des crédits peuvent être ajoutés tout de suite, pour une vente hors Chariow par exemple."
          >
            <ModalForm action={createUserAction}>
              <label className={label}>
                E-mail
                <input type="email" name="email" required autoFocus placeholder="personne@exemple.com" className={input} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className={label}>
                  <span>
                    Crédits <span className="font-normal text-muted">(facultatif)</span>
                  </span>
                  <input type="number" name="credits" min={1} max={10000} placeholder="0" className={input} />
                </label>
                <label className={label}>
                  <span>
                    Reçu en FCFA <span className="font-normal text-muted">(facultatif)</span>
                  </span>
                  <input type="number" name="amount" min={0} placeholder="0" className={input} />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Cancel />
                <Submit>Créer le compte</Submit>
              </div>
            </ModalForm>
          </Modal>
        }
      />
      <Panel flush>
        <Toolbar q={q} placeholder="Rechercher un e-mail">
          <AutoSelect name="filter" value={filter} options={USER_FILTERS} />
          <AutoSelect name="sort" value={sort} options={USER_SORTS} />
        </Toolbar>
        <Table head={["Compte", "Crédits", "Dépensés", "Payé", "Liens partagés", "Statut", "Inscrit le"]} empty={!rows.length} emptyText="Aucun compte ne correspond.">
          {rows.map((u) => (
            <tr key={u.id} className={row}>
              <td className={`${cell} max-w-72`}>
                <Link href={`/admin/utilisateurs/${u.id}`} className="group flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/5 text-xs font-bold uppercase text-ink">{u.email[0]}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium group-hover:underline">{u.email}</span>
                    {u.business && <span className="block truncate text-xs text-muted">{u.business}</span>}
                  </span>
                </Link>
              </td>
              <td className={`${cell} font-semibold tabular-nums`}>{u.credits}</td>
              <td className={`${cell} tabular-nums text-muted`}>{u.spent}</td>
              <td className={`${cell} whitespace-nowrap tabular-nums text-muted`}>{u.paid ? formatPrice(u.paid) : "—"}</td>
              <td className={`${cell} tabular-nums text-muted`}>{u.stored}</td>
              <td className={cell}>
                <span className="flex flex-wrap gap-1">
                  {passActive(u) && <Badge tone="good">Pro</Badge>}
                  {isSubscribed(u) && <Badge tone="warn">Abonné</Badge>}
                  {u.paid > 0 && <Badge tone="violet">Client</Badge>}
                  {!passActive(u) && !isSubscribed(u) && u.paid === 0 && <span className="text-muted">—</span>}
                </span>
              </td>
              <td className={`${cell} whitespace-nowrap text-muted`}>{formatDay(u.createdAt)}</td>
            </tr>
          ))}
        </Table>
        <Pager page={page} total={total} path="/admin/utilisateurs" params={{ q, filter, sort }} />
      </Panel>
    </>
  );
}

export default function UsersPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Loading />}>
      <Users searchParams={searchParams} />
    </Suspense>
  );
}
