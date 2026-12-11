"use client";

import { ArrowRight, Copy, LayoutGrid, LoaderCircle, PencilLine, Plus, Ticket, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import { formatDay } from "@/lib/format";
import { fingerprint } from "@/lib/wrap/fingerprint";
import { deleteLocalWrap, listLocalWraps, saveLocalWrap } from "@/lib/wrap/local-store";
import { uid, type Wrap } from "@/lib/wrap/types";

type ServerWrap = { id: string; title: string; type: string; updatedAt: string; slides: number };
/** The account's WrapCraft Pro space, when it has one (even with the pass over, to renew it there). */
type Pro = { name: string; active: boolean; until: string | null };
type Remote = { signedIn: boolean; email: string | null; credits: number; subscribed: boolean; subscribedUntil: string | null; pro: Pro | null; wraps: ServerWrap[] };

export function MyWraps() {
  const [local, setLocal] = useState<Wrap[] | null>(null);
  const [remote, setRemote] = useState<Remote>({ signedIn: false, email: null, credits: 0, subscribed: false, subscribedUntil: null, pro: null, wraps: [] });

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
    // The copy of a wrap this account has spent a credit on is complete too; nothing happens when it was not.
    // The original is shown to the server first, so a credit spent before fingerprints were kept learns its data.
    try {
      const print = await fingerprint(wrap);
      await fetch(`/api/wraps/${wrap.id}?f=${print}`, { cache: "no-store" });
      await fetch(`/api/wraps/${copy.id}/open`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: wrap.id, fingerprint: print }) });
    } catch {
      // Offline: the copy opens with its first slides.
    }
    void refresh();
  }

  return (
    <>
      {remote.pro && <ProSpace pro={remote.pro} />}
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

/** The way into the Pro space, for an account that has one. */
function ProSpace({ pro }: { pro: Pro }) {
  const status = pro.active && pro.until ? `Pass actif jusqu'au ${formatDay(pro.until)}` : pro.until ? "Pass terminé : renouvelez-le pour rouvrir vos liens" : "Pass pas encore activé";
  return (
    <Link href="/pro/tableau" className="group mt-8 flex items-center gap-4 rounded-2xl bg-ink p-4 text-white transition-colors hover:bg-[#2a2759] sm:p-5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand text-white">
        <Ticket className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Espace Pro{pro.name ? ` · ${pro.name}` : ""}</span>
        <span className={`block truncate text-sm ${pro.active ? "text-white/70" : "text-sun"}`}>{status}</span>
      </span>
      <span className="hidden items-center gap-1.5 text-sm font-semibold sm:flex">
        Ouvrir
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </span>
      <ArrowRight className="h-5 w-5 shrink-0 sm:hidden" aria-hidden />
    </Link>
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
