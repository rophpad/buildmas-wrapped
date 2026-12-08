import { Mail, Minus, Plus, Ticket, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDay, formatPrice } from "@/lib/format";
import { PAYMENT_STATUSES, PRODUCTS, REASONS, requireAdmin, userDetail } from "@/lib/server/admin";
import { ownerLinks, passActive, passHistory, wrapsUsed } from "@/lib/server/business";
import { isSubscribed } from "@/lib/server/credits";
import { BUSINESS_PASS } from "@/lib/pricing";
import { changeEmailAction, creditsAction, deleteUserAction, deleteWrapAction, givePassToUserAction, linkActiveAdminAction, stopPassAction, syncPaymentAction, wrapShareAction } from "../../actions";
import { Badge, cell, Delta, Field, formatDateTime, Loading, OPEN_STATUSES, PageHeader, Panel, paymentTone, row, Stat, Table } from "../../parts";
import { btn, input, label } from "../../styles";
import { Cancel, ConfirmModal, Modal, ModalForm, RowAction, Submit } from "../../ui";

export const metadata: Metadata = { title: "Compte", robots: { index: false } };

/* Everything about one account, and what the team can do to it. */
async function Account({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin();
  const { id } = await params;
  const found = await userDetail(id);
  if (!found) notFound();
  const { user, business, events, payments, wraps, totals } = found;
  const [history, links, used] = business ? await Promise.all([passHistory(user.id), ownerLinks(user.id), wrapsUsed(user.id)]) : [[], [], 0];
  const pro = passActive(business);
  return (
    <>
      <PageHeader
        back={{ href: "/admin/utilisateurs", label: "Utilisateurs" }}
        title={user.email}
        description={
          <span className="flex flex-wrap items-center gap-2">
            Inscrit le {formatDay(user.createdAt)}
            {pro && <Badge tone="good">Pass Pro</Badge>}
            {isSubscribed(user) && <Badge tone="warn">Abonné</Badge>}
            {user.id === me.id && <Badge>Vous</Badge>}
          </span>
        }
        actions={
          <>
            <Modal
              trigger={
                <>
                  <Plus className="h-4 w-4" />
                  Ajouter des crédits
                </>
              }
              triggerClassName={btn.primary}
              title="Ajouter des crédits"
              description={`Solde actuel : ${user.credits}. Pour une vente hors Chariow (WhatsApp, espèces) ou un geste. Inscrit au registre comme « Équipe ».`}
            >
              <ModalForm action={creditsAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="mode" value="give" />
                <div className="grid grid-cols-2 gap-3">
                  <label className={label}>
                    Crédits
                    <input type="number" name="credits" min={1} max={10000} required autoFocus placeholder="5" className={input} />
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
                  <Submit>Ajouter</Submit>
                </div>
              </ModalForm>
            </Modal>
            <Modal
              trigger={
                <>
                  <Minus className="h-4 w-4" />
                  Retirer
                </>
              }
              title="Retirer des crédits"
              description={`Solde actuel : ${user.credits}. Pour corriger une erreur ou après un remboursement.`}
            >
              <ModalForm action={creditsAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="mode" value="remove" />
                <label className={label}>
                  Crédits à retirer
                  <input type="number" name="credits" min={1} max={Math.max(1, user.credits)} required autoFocus placeholder="1" className={input} />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <Cancel />
                  <Submit className={btn.danger}>Retirer</Submit>
                </div>
              </ModalForm>
            </Modal>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Crédits" value={user.credits} />
        <Stat label="Achetés" value={totals.bought} detail={`${totals.given >= 0 ? "+" : ""}${totals.given} par l'équipe`} />
        <Stat label="Dépensés" value={totals.spent} />
        <Stat label="Payé" value={formatPrice(totals.paid)} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_2fr]">
        <div className="grid content-start gap-4">
          <Panel
            title="Profil"
            actions={
              <Modal
                trigger={
                  <>
                    <Mail className="h-3.5 w-3.5" />
                    Changer l&apos;e-mail
                  </>
                }
                triggerClassName={btn.row}
                title="Changer l'e-mail"
                description="La personne se connectera ensuite avec le nouvel e-mail."
              >
                <ModalForm action={changeEmailAction}>
                  <input type="hidden" name="id" value={user.id} />
                  <label className={label}>
                    Nouvel e-mail
                    <input type="email" name="email" required autoFocus defaultValue={user.email} className={input} />
                  </label>
                  <div className="flex justify-end gap-2 pt-2">
                    <Cancel />
                    <Submit>Enregistrer</Submit>
                  </div>
                </ModalForm>
              </Modal>
            }
          >
            <dl className="-my-2.5 divide-y divide-admin-line">
              <Field label="E-mail">
                <span className="break-all">{user.email}</span>
              </Field>
              <Field label="Inscrit le">{formatDay(user.createdAt)}</Field>
              <Field label="Ancien abonnement">{user.subscribedUntil ? `jusqu'au ${formatDay(user.subscribedUntil)}` : "—"}</Field>
              <Field label="Identifiant">
                <span className="font-mono text-xs text-muted">{user.id}</span>
              </Field>
            </dl>
          </Panel>

          <Panel
            title="WrapCraft Pro"
            description={pro ? `Pass actif jusqu'au ${formatDay(business!.planUntil!)}` : business?.planUntil ? `Pass terminé le ${formatDay(business.planUntil)}` : "Jamais de pass"}
            actions={
              <>
                <ConfirmModal
                  action={givePassToUserAction}
                  fields={{ id: user.id }}
                  trigger={
                    <>
                      <Ticket className="h-3.5 w-3.5" />+{BUSINESS_PASS.days} j
                    </>
                  }
                  triggerClassName={btn.row}
                  title={`Donner ${BUSINESS_PASS.days} jours de pass`}
                  message={`${user.email} reçoit ${BUSINESS_PASS.days} jours de WrapCraft Pro, à la suite du pass en cours s'il y en a un. Noté « Donné par l'équipe ».`}
                  confirm={`Donner ${BUSINESS_PASS.days} jours`}
                  confirmClassName={btn.primary}
                  toast="Pass prolongé."
                />
                {pro && (
                  <ConfirmModal
                    action={stopPassAction}
                    fields={{ id: user.id }}
                    trigger="Arrêter"
                    title="Arrêter le pass maintenant ?"
                    message="Ses liens et ses événements à l'affiche ferment tout de suite."
                    confirm="Arrêter le pass"
                    toast="Pass arrêté."
                  />
                )}
              </>
            }
          >
            {pro && (
              <div className="mb-4">
                <div className="flex justify-between text-xs text-muted">
                  <span>Wraps offerts ce mois-ci</span>
                  <span className="tabular-nums">
                    {used} / {BUSINESS_PASS.wraps}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-admin-bg">
                  <div className="h-full rounded-full bg-mint" style={{ width: `${Math.min(100, (used / BUSINESS_PASS.wraps) * 100)}%` }} />
                </div>
              </div>
            )}
            {history.length > 0 ? (
              <ul className="grid gap-1.5 text-sm">
                {history.map((s) => (
                  <li key={s.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-admin-bg px-3 py-2">
                    <span>
                      {formatDay(s.startsAt)} → {formatDay(s.endedAt && s.endedAt < s.endsAt ? s.endedAt : s.endsAt)}
                      {s.endReason && <span className="text-red-700"> · {s.endReason === "team" ? "arrêté" : "accès retiré"}</span>}
                    </span>
                    <span className="text-xs text-muted">{s.source === "payment" ? "Paiement" : s.source === "team" ? "Équipe" : "Avant le registre"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Aucune période de pass.</p>
            )}
            {links.length > 0 && (
              <>
                <p className="mb-2 mt-5 text-xs font-medium text-muted">Liens</p>
                <ul className="grid gap-1.5 text-sm">
                  {links.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-2 rounded-lg border border-admin-line px-3 py-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <Link href={`/l/${l.slug}`} className="truncate font-medium hover:underline" target="_blank">
                          {l.title}
                        </Link>
                        {l.listed && <Badge tone="brand">Affiche</Badge>}
                        {!l.active && <Badge>Désactivé</Badge>}
                      </span>
                      <RowAction action={linkActiveAdminAction} fields={{ id: l.id, active: l.active ? "0" : "1" }} toast={l.active ? "Lien désactivé." : "Lien réactivé."}>
                        {l.active ? "Désactiver" : "Réactiver"}
                      </RowAction>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>

          {user.id !== me.id && (
            <Panel title="Zone sensible">
              <p className="text-sm text-muted">Supprimer le compte efface aussi ses crédits, paiements, liens partagés, pass Pro et liens.</p>
              <div className="mt-4">
                <ConfirmModal
                  action={deleteUserAction}
                  fields={{ id: user.id }}
                  trigger={
                    <>
                      <Trash2 className="h-4 w-4" />
                      Supprimer le compte
                    </>
                  }
                  triggerClassName={btn.dangerSoft}
                  title="Supprimer ce compte ?"
                  message={
                    <>
                      <strong className="text-ink">{user.email}</strong> et tout ce qui y est attaché seront effacés définitivement. Impossible à annuler.
                    </>
                  }
                  confirm="Supprimer définitivement"
                />
              </div>
            </Panel>
          )}
        </div>

        <div className="grid min-w-0 content-start gap-4">
          <Panel title="Registre des crédits" description="Les 100 derniers mouvements." flush>
            <Table head={["Date", "Mouvement", "Crédits", "Wrap"]} empty={!events.length} emptyText="Aucun mouvement.">
              {events.map((e) => (
                <tr key={e.id} className={row}>
                  <td className={`${cell} whitespace-nowrap text-muted`}>{formatDateTime(e.createdAt)}</td>
                  <td className={cell}>{REASONS[e.reason] ?? e.reason}</td>
                  <td className={cell}>
                    <Delta value={e.delta} />
                  </td>
                  <td className={`${cell} font-mono text-xs text-muted`}>{e.wrapId?.slice(0, 8) ?? "—"}</td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="Paiements" flush>
            <Table head={["Date", "Produit", "Montant", "Statut", ""]} empty={!payments.length} emptyText="Aucun paiement.">
              {payments.map((p) => (
                <tr key={p.id} className={row}>
                  <td className={`${cell} whitespace-nowrap text-muted`}>{formatDateTime(p.createdAt)}</td>
                  <td className={cell}>
                    {PRODUCTS[p.product] ?? p.product}
                    {p.credits > 0 && <span className="text-muted"> · {p.credits} crédits</span>}
                  </td>
                  <td className={`${cell} whitespace-nowrap tabular-nums`}>{formatPrice(p.amount)}</td>
                  <td className={cell}>
                    <Badge tone={paymentTone(p.status)}>{PAYMENT_STATUSES[p.status] ?? p.status}</Badge>
                  </td>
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
          </Panel>

          <Panel title="Liens partagés" description="Les Wraps que cette personne a envoyés au serveur en créant un lien de partage." flush>
            <Table head={["Titre", "Type", "Lien", "Modifié", ""]} empty={!wraps.length} emptyText="Aucun lien de partage : ses Wraps restent sur son appareil.">
              {wraps.map((w) => (
                <tr key={w.id} className={row}>
                  <td className={`${cell} max-w-56 truncate font-medium`}>{w.title}</td>
                  <td className={`${cell} text-muted`}>{w.type}</td>
                  <td className={cell}>
                    {w.shareEnabled && w.shareId ? (
                      <Link href={`/s/${w.shareId}`} target="_blank" className="text-brand-deep hover:underline">
                        Ouvrir
                      </Link>
                    ) : (
                      <Badge>Coupé</Badge>
                    )}
                  </td>
                  <td className={`${cell} whitespace-nowrap text-muted`}>{formatDay(w.updatedAt)}</td>
                  <td className={cell}>
                    <span className="flex justify-end gap-1.5">
                      {w.shareId && (
                        <RowAction action={wrapShareAction} fields={{ id: w.id, shared: w.shareEnabled ? "0" : "1" }} toast={w.shareEnabled ? "Lien coupé." : "Lien rouvert."}>
                          {w.shareEnabled ? "Couper" : "Rouvrir"}
                        </RowAction>
                      )}
                      <ConfirmModal action={deleteWrapAction} fields={{ id: w.id }} trigger="Supprimer" title="Supprimer ce Wrap du serveur ?" message={`« ${w.title} » ne sera plus sur le serveur et son lien de partage ne marchera plus. Le brouillon sur l'appareil de son auteur reste.`} confirm="Supprimer" toast="Wrap supprimé du serveur." />
                    </span>
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <Account params={params} />
    </Suspense>
  );
}
