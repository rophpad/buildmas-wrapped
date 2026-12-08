import { Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDay } from "@/lib/format";
import { listWraps, pageOf, requireAdmin } from "@/lib/server/admin";
import { deleteWrapAction, wrapShareAction } from "../actions";
import { Badge, cell, Loading, one, PageHeader, Pager, Panel, row, Table, Toolbar } from "../parts";
import { AutoSelect, ConfirmModal, RowAction } from "../ui";

export const metadata: Metadata = { title: "Liens partagés", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;

/*
 * The only wraps the server has: the ones whose author created a share link.
 * To send that link to people, the slides must be stored here. The team can
 * cut a link (an abuse, a request from the author) or remove the copy.
 */
async function SharedWraps({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const params = await searchParams;
  const q = one(params.q);
  const shared = one(params.shared) === "1";
  const page = pageOf(params.page);
  const { rows, total, types } = await listWraps({ q, shared, page });
  return (
    <>
      <PageHeader title="Liens partagés" description="Les Wraps envoyés au serveur parce que leur auteur a créé un lien de partage." />
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-sky/30 bg-sky/5 px-4 py-3 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
        <p className="text-ink/80">
          Un Wrap reste sur l&apos;appareil de son auteur. Il n&apos;arrive ici que lorsque l&apos;auteur touche « Créer un lien de partage » (après avoir débloqué un export) : le lien montre les slides à d&apos;autres personnes, il faut donc les garder sur le serveur. Couper le lien ou supprimer la copie n&apos;efface pas le brouillon sur l&apos;appareil.
        </p>
      </div>
      {types.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {types.map((t) => (
            <Badge key={t.type}>
              {t.type} · {t.n}
            </Badge>
          ))}
        </div>
      )}
      <Panel flush>
        <Toolbar q={q} placeholder="Titre ou e-mail">
          <AutoSelect name="shared" value={shared ? "1" : ""} options={{ "": "Tous", "1": "Lien ouvert" }} />
        </Toolbar>
        <Table head={["Titre", "Type", "Auteur", "Lien", "Modifié", ""]} empty={!rows.length} emptyText="Aucun lien de partage.">
          {rows.map((w) => (
            <tr key={w.id} className={row}>
              <td className={`${cell} max-w-56 truncate font-medium`}>{w.title}</td>
              <td className={`${cell} text-muted`}>{w.type}</td>
              <td className={`${cell} max-w-52`}>
                {w.userId ? (
                  <Link href={`/admin/utilisateurs/${w.userId}`} className="block truncate hover:underline">
                    {w.email}
                  </Link>
                ) : (
                  <span className="text-muted">Sans compte</span>
                )}
              </td>
              <td className={cell}>
                {w.shareEnabled && w.shareId ? (
                  <Link href={`/s/${w.shareId}`} target="_blank" className="font-medium text-brand-deep hover:underline">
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
        <Pager page={page} total={total} path="/admin/wraps" params={{ q, ...(shared ? { shared: "1" } : {}) }} />
      </Panel>
    </>
  );
}

export default function SharedWrapsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Loading />}>
      <SharedWraps searchParams={searchParams} />
    </Suspense>
  );
}
