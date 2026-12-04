"use client";

import { BadgeCheck, CloudUpload, Copy, Crown, LayoutGrid, LoaderCircle, LogOut, PencilLine, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import { formatDay } from "@/lib/format";
import { deleteLocalWrap, listLocalWraps, saveLocalWrap } from "@/lib/wrap/local-store";
import { uid, type Wrap } from "@/lib/wrap/types";
import { logout } from "../connexion/actions";

type ServerWrap = { id: string; title: string; type: string; updatedAt: string; slides: number };
type Remote = { signedIn: boolean; subscribed: boolean; subscribedUntil: string | null; wraps: ServerWrap[] };

export function MyWraps() {
  const [local, setLocal] = useState<Wrap[] | null>(null);
  const [remote, setRemote] = useState<Remote>({ signedIn: false, subscribed: false, subscribedUntil: null, wraps: [] });

  async function refresh() {
    setLocal(await listLocalWraps());
    try {
      const r = await fetch("/api/wraps", { cache: "no-store" });
      if (r.ok) setRemote(await r.json());
    } catch {
      // Offline: local drafts only.
    }
  }

  useEffect(() => {
    // Load drafts after mount (IndexedDB is browser-only).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, []);

  if (!local) return <LoaderCircle className="mx-auto mt-16 block h-8 w-8 animate-spin text-brand-deep" />;

  const remoteById = new Map(remote.wraps.map((w) => [w.id, w]));
  const ids = [...new Set([...local.map((w) => w.id), ...remote.wraps.map((w) => w.id)])];

  async function remove(id: string) {
    if (!confirm("Supprimer ce Wrap ? Ses slides et ses photos seront effacées. C'est définitif.")) return;
    await deleteLocalWrap(id);
    if (remoteById.has(id)) await fetch(`/api/wraps/${id}`, { method: "DELETE" });
    void refresh();
  }

  async function duplicate(wrap: Wrap) {
    const copy: Wrap = { ...wrap, id: crypto.randomUUID(), title: `${wrap.title} (copie)`, slides: wrap.slides.map((s) => ({ ...s, id: uid("s") })), updatedAt: new Date().toISOString(), hideCredit: false };
    await saveLocalWrap(copy);
    void refresh();
  }

  async function saveToAccount(wrap: Wrap) {
    const r = await fetch("/api/wraps", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ document: wrap }) });
    if (!r.ok) alert("Impossible d'enregistrer ce Wrap dans votre compte.");
    void refresh();
  }

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        {remote.signedIn &&
          (remote.subscribed && remote.subscribedUntil ? (
            <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 font-medium text-emerald-800">
              <BadgeCheck className="h-4 w-4" />
              Abonnement actif jusqu&apos;au {formatDay(remote.subscribedUntil)}
              <Link href="/paiement?prolonger=1" className="ml-1 font-semibold underline">
                Ajouter un mois
              </Link>
            </p>
          ) : (
            <p className="flex items-center gap-1.5 rounded-lg bg-surface px-3 py-2 text-muted">
              <Crown className="h-4 w-4" />
              {remote.subscribedUntil ? `Abonnement terminé le ${formatDay(remote.subscribedUntil)}.` : "Pas d'abonnement en cours."}
              <Link href="/paiement" className="ml-1 font-semibold text-brand-deep hover:underline">
                {remote.subscribedUntil ? "Renouveler" : "S'abonner"}
              </Link>
            </p>
          ))}
        {remote.signedIn ? (
          <form action={logout}>
            <button className="btn btn-ghost px-2 py-1.5 text-sm text-muted">
              <LogOut className="h-4 w-4" />
              Se déconnecter
            </button>
          </form>
        ) : (
          <p className="rounded-lg bg-surface px-3 py-2 text-muted">
            Vos brouillons sont sur cet appareil.{" "}
            <Link href="/connexion" className="font-semibold text-brand-deep hover:underline">
              Connectez-vous
            </Link>{" "}
            pour retrouver vos Wraps et votre abonnement.
          </p>
        )}
      </div>

      {ids.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border-2 border-dashed border-line p-12 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
            <LayoutGrid className="h-7 w-7" />
          </span>
          <p className="mt-4 text-lg font-semibold">Aucun Wrap pour l&apos;instant</p>
          <p className="mt-1 text-sm text-muted">Importez une discussion WhatsApp pour créer le premier.</p>
          <Link href="/creer" className="btn btn-primary mt-5">
            <Plus className="h-4 w-4" />
            Créer mon premier Wrap
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
          {ids.map((id) => {
            const wrap = local.find((w) => w.id === id);
            const server = remoteById.get(id);
            const title = wrap?.title ?? server?.title ?? "Mon Wrap";
            return (
              <li key={id} className="group flex flex-col">
                <Link href={`/editeur/${id}`} className="relative block aspect-[9/16] overflow-hidden rounded-xl bg-surface ring-1 ring-line transition-shadow group-hover:shadow-float">
                  {wrap ? <Cover wrap={wrap} /> : <div className="bg-brand-gradient grid h-full place-items-center p-4 text-center text-lg font-bold text-ink">{title}</div>}
                </Link>
                <p className="mt-2.5 truncate text-sm font-semibold">{title}</p>
                <div className="mt-1 flex items-center gap-0.5 text-muted">
                  <Link href={`/editeur/${id}`} title="Modifier" aria-label="Modifier" className="grid h-8 w-8 place-items-center rounded-md hover:bg-surface hover:text-ink">
                    <PencilLine className="h-4 w-4" />
                  </Link>
                  {wrap && (
                    <button type="button" title="Dupliquer" aria-label="Dupliquer" onClick={() => void duplicate(wrap)} className="grid h-8 w-8 place-items-center rounded-md hover:bg-surface hover:text-ink">
                      <Copy className="h-4 w-4" />
                    </button>
                  )}
                  {wrap && remote.signedIn && !server && (
                    <button type="button" title="Enregistrer dans mon compte" aria-label="Enregistrer dans mon compte" onClick={() => void saveToAccount(wrap)} className="grid h-8 w-8 place-items-center rounded-md hover:bg-surface hover:text-ink">
                      <CloudUpload className="h-4 w-4" />
                    </button>
                  )}
                  <button type="button" title="Supprimer" aria-label="Supprimer" onClick={() => void remove(id)} className="ml-auto grid h-8 w-8 place-items-center rounded-md hover:bg-red-50 hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Cover({ wrap }: { wrap: Wrap }) {
  const [width, setWidth] = useState(0);
  return (
    <div ref={(el) => { if (el && !width) setWidth(el.clientWidth); }} className="h-full w-full">
      {width > 0 && wrap.slides[0] && <LazySlide wrap={wrap} slide={wrap.slides[0]} width={width} />}
    </div>
  );
}
