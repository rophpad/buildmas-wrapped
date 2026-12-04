"use client";

import { BadgeCheck, CloudUpload, Coins, Copy, LayoutGrid, LoaderCircle, LogOut, PencilLine, Plus, Smartphone, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import { formatDay } from "@/lib/format";
import { creditLabel } from "@/lib/pricing";
import { deleteLocalWrap, listLocalWraps, saveLocalWrap } from "@/lib/wrap/local-store";
import { uid, type Wrap } from "@/lib/wrap/types";
import { logout } from "../connexion/actions";

type ServerWrap = { id: string; title: string; type: string; updatedAt: string; slides: number };
type Remote = { signedIn: boolean; email: string | null; credits: number; freeWrap: boolean; subscribed: boolean; subscribedUntil: string | null; wraps: ServerWrap[] };

export function MyWraps() {
  const [local, setLocal] = useState<Wrap[] | null>(null);
  const [remote, setRemote] = useState<Remote>({ signedIn: false, email: null, credits: 0, freeWrap: false, subscribed: false, subscribedUntil: null, wraps: [] });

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
      <Account remote={remote} />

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

/** The account this browser is signed in to, with what it has paid for; or the way to sign in. */
function Account({ remote }: { remote: Remote }) {
  if (!remote.signedIn) {
    return (
      <section id="compte" className="panel mt-6 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink">
            <Smartphone className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Vos brouillons sont sur cet appareil</p>
            <p className="text-sm text-muted">Connectez-vous avec votre e-mail pour retrouver vos crédits et créer un nouveau Wrap.</p>
          </div>
        </div>
        <Link href="/connexion?suite=/mes-wraps" className="btn btn-secondary shrink-0 self-start sm:self-auto">
          Se connecter
        </Link>
      </section>
    );
  }
  const active = remote.subscribed && remote.subscribedUntil;
  return (
    <section id="compte" className="panel mt-6 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-base font-bold uppercase text-white">{remote.email?.[0] ?? "?"}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{remote.email ?? "Mon compte"}</p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
            <Coins className="h-4 w-4 shrink-0 text-brand-deep" />
            <span className="font-semibold text-ink">{creditLabel(remote.credits)}</span>
            {remote.freeWrap && <span>· votre premier Wrap est offert</span>}
          </p>
          {active && (
            <p className="flex items-center gap-1.5 text-sm text-emerald-700">
              <BadgeCheck className="h-4 w-4 shrink-0" />
              Abonnement actif jusqu&apos;au {formatDay(remote.subscribedUntil!)} : rien ne vous coûte de crédits d&apos;ici là.
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Link href="/paiement" className="btn btn-secondary">
          Acheter des crédits
        </Link>
        <form action={logout}>
          <button className="btn btn-ghost text-muted" title={remote.email ? `Se déconnecter de ${remote.email}` : undefined}>
            <LogOut className="h-4 w-4" />
            Se déconnecter
          </button>
        </form>
      </div>
    </section>
  );
}
