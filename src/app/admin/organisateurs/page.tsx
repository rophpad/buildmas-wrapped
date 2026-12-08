import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDay } from "@/lib/format";
import { requireAdmin } from "@/lib/server/admin";
import { allBusinesses, ownerLinks, passActive, passHistory, wrapsUsed } from "@/lib/server/business";
import { BUSINESS_PASS } from "@/lib/pricing";
import { givePassAction, linkActiveAdminAction, listLinkAdminAction, renameBusinessAction, stopPassAction } from "../actions";
import { Badge, cell, Loading, PageHeader, Panel, row, Table } from "../parts";
import { btn, input, label } from "../styles";
import { Cancel, ConfirmModal, Modal, ModalForm, RowAction, Submit } from "../ui";

export const metadata: Metadata = { title: "Organisateurs", robots: { index: false } };

const SOURCES: Record<string, string> = { payment: "Paiement Chariow", team: "Donné par l'équipe", "before-ledger": "Pass d'avant le registre" };
const ENDS: Record<string, string> = { revoked: "accès retiré sur Chariow", team: "arrêté par l'équipe" };

/* The team's view of every organiser: its pass, its wraps this month, its links in « À l'affiche ». */
async function Organisers() {
  await requireAdmin();
  const rows = await allBusinesses();
  const details = await Promise.all(rows.map(async ({ business }) => ({ history: await passHistory(business.userId), links: await ownerLinks(business.userId), used: passActive(business) ? await wrapsUsed(business.userId) : 0 })));
  const active = rows.filter(({ business }) => passActive(business)).length;
  return (
    <>
      <PageHeader
        title="Organisateurs Pro"
        description={`${active} pass actif${active > 1 ? "s" : ""} sur ${rows.length} organisateur${rows.length > 1 ? "s" : ""}.`}
        actions={
          <Modal
            trigger={
              <>
                <Plus className="h-4 w-4" />
                Donner un pass
              </>
            }
            triggerClassName={btn.primary}
            title={`Donner ${BUSINESS_PASS.days} jours de pass`}
            description="Pour un pass payé hors Chariow, ou offert. Un compte est créé si l'e-mail n'en a pas. Ajouté au registre comme « Donné par l'équipe »."
          >
            <ModalForm action={givePassAction}>
              <label className={label}>
                E-mail de l&apos;organisateur
                <input type="email" name="email" required autoFocus placeholder="organisateur@exemple.com" className={input} />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Cancel />
                <Submit>Ajouter {BUSINESS_PASS.days} jours</Submit>
              </div>
            </ModalForm>
          </Modal>
        }
      />
      <Panel flush>
        <Table head={["Organisateur", "Pass", "Wraps ce mois-ci", "Liens", ""]} empty={!rows.length} emptyText="Aucun organisateur pour l'instant.">
          {rows.map(({ business, email }, i) => {
            const on = passActive(business);
            const { history, links, used } = details[i];
            const listed = links.filter((l) => l.listed).length;
            return (
              <tr key={business.userId} className={row}>
                <td className={`${cell} max-w-72`}>
                  <Link href={`/admin/utilisateurs/${business.userId}`} className="group block min-w-0">
                    <span className="block truncate font-medium group-hover:underline">{business.name || "Sans nom"}</span>
                    <span className="block truncate text-xs text-muted">{email}</span>
                  </Link>
                </td>
                <td className={cell}>
                  {on ? <Badge tone="good">Jusqu&apos;au {formatDay(business.planUntil!)}</Badge> : business.planUntil ? <Badge>Terminé le {formatDay(business.planUntil)}</Badge> : <Badge>Jamais de pass</Badge>}
                </td>
                <td className={`${cell} w-48`}>
                  {on ? (
                    <div>
                      <span className="text-xs tabular-nums text-muted">
                        {used} / {BUSINESS_PASS.wraps}
                      </span>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-admin-bg">
                        <div className="h-full rounded-full bg-mint" style={{ width: `${Math.min(100, (used / BUSINESS_PASS.wraps) * 100)}%` }} />
                      </div>
                    </div>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className={`${cell} whitespace-nowrap text-muted`}>
                  {links.length} {listed > 0 && <Badge tone="brand">{listed} à l&apos;affiche</Badge>}
                </td>
                <td className={cell}>
                  <span className="flex justify-end gap-1.5">
                    <Modal trigger="Détails" triggerClassName={btn.row} size="lg" title={business.name || email} description={email}>
                      <h3 className="text-sm font-semibold">Périodes de pass</h3>
                      {history.length ? (
                        <ul className="mt-2 grid gap-1.5 text-sm">
                          {history.map((s) => (
                            <li key={s.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-admin-bg px-3 py-2">
                              <span>
                                {s.endedAt && s.endedAt <= s.startsAt ? `Prévu à partir du ${formatDay(s.startsAt)}, jamais commencé` : `${formatDay(s.startsAt)} → ${formatDay(s.endedAt && s.endedAt < s.endsAt ? s.endedAt : s.endsAt)}`}
                                {s.endReason && <span className="text-red-700"> · {ENDS[s.endReason] ?? s.endReason}</span>}
                              </span>
                              <span className="text-xs text-muted">{SOURCES[s.source] ?? s.source}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-muted">Aucune période.</p>
                      )}
                      <h3 className="mt-6 text-sm font-semibold">Liens</h3>
                      {links.length ? (
                        <ul className="mt-2 grid gap-1.5 text-sm">
                          {links.map((l) => (
                            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-admin-line px-3 py-2">
                              <span className="flex min-w-0 items-center gap-2">
                                <Link href={`/l/${l.slug}`} target="_blank" className="truncate font-medium hover:underline">
                                  {l.title}
                                </Link>
                                {l.listed && <Badge tone="brand">À l&apos;affiche</Badge>}
                                {!l.active && <Badge>Désactivé</Badge>}
                              </span>
                              <span className="flex gap-1.5">
                                {l.listed && (
                                  <RowAction action={listLinkAdminAction} fields={{ id: l.id, listed: "0" }} toast="Retiré de l'affiche.">
                                    Retirer de l&apos;affiche
                                  </RowAction>
                                )}
                                <RowAction action={linkActiveAdminAction} fields={{ id: l.id, active: l.active ? "0" : "1" }} toast={l.active ? "Lien désactivé." : "Lien réactivé."}>
                                  {l.active ? "Désactiver" : "Réactiver"}
                                </RowAction>
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-muted">Aucun lien.</p>
                      )}
                    </Modal>
                    <Modal trigger="Renommer" triggerClassName={btn.row} title="Renommer l'organisateur" description="Le nom montré au public : « Proposé par … ».">
                      <ModalForm action={renameBusinessAction}>
                        <input type="hidden" name="id" value={business.userId} />
                        <label className={label}>
                          Nom
                          <input name="name" defaultValue={business.name} maxLength={80} autoFocus placeholder="GDG Lomé" className={input} />
                        </label>
                        <div className="flex justify-end gap-2 pt-2">
                          <Cancel />
                          <Submit>Enregistrer</Submit>
                        </div>
                      </ModalForm>
                    </Modal>
                    {on && (
                      <ConfirmModal
                        action={stopPassAction}
                        fields={{ id: business.userId }}
                        trigger="Arrêter"
                        title="Arrêter le pass maintenant ?"
                        message={`Les liens de ${business.name || email} et ses événements à l'affiche ferment tout de suite.`}
                        confirm="Arrêter le pass"
                        toast="Pass arrêté."
                      />
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </Table>
      </Panel>
    </>
  );
}

export default function OrganisersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Organisers />
    </Suspense>
  );
}
