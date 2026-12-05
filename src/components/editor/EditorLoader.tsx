"use client";

import { FileQuestion, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { fingerprint } from "@/lib/wrap/fingerprint";
import { getLocalWrap, saveLocalWrap } from "@/lib/wrap/local-store";
import type { Wrap } from "@/lib/wrap/types";
import { Editor, type ServerState } from "./Editor";

type Loaded = { wrap: Wrap; server: ServerState } | { missing: true };

export function EditorLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [state, setState] = useState<Loaded | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const local = await getLocalWrap(id);
      let server: ServerState = { exists: false, paid: false, subscribedUntil: null, signedIn: false, credits: 0, full: false, unlocked: [], canEdit: true, shareUrl: null };
      let remote: Wrap | null = null;
      try {
        const query = local ? `?f=${await fingerprint(local)}` : "";
        const response = await fetch(`/api/wraps/${id}${query}`, { cache: "no-store" });
        if (response.ok) {
          const json = (await response.json()) as ServerState & { document: Wrap | null };
          server = { exists: json.exists, paid: json.paid, subscribedUntil: json.subscribedUntil ?? null, signedIn: !!json.signedIn, credits: json.credits ?? 0, full: !!json.full, unlocked: json.unlocked ?? [], canEdit: json.canEdit, shareUrl: json.shareUrl };
          remote = json.document;
        }
      } catch {
        // Offline: the local draft is enough to edit.
      }
      // Keep the most recent copy.
      let wrap = local;
      if (remote && (!local || remote.updatedAt > local.updatedAt)) {
        wrap = remote;
        await saveLocalWrap(remote);
      }
      if (!alive) return;
      setState(wrap ? { wrap, server } : { missing: true });
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  if (!state) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-canvas">
        <LoaderCircle className="h-8 w-8 animate-spin text-brand-deep" />
      </div>
    );
  }

  if ("missing" in state) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-surface p-6 text-center">
        <div className="card max-w-md p-8">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
            <FileQuestion className="h-7 w-7" />
          </span>
          <h1 className="mt-5 display text-4xl">Wrap introuvable</h1>
          <p className="mt-2 text-muted">Ce Wrap n&apos;est pas sur cet appareil. Un Wrap reste sur l&apos;appareil où il a été créé.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/creer" className="btn btn-primary">
              Créer un Wrap
            </Link>
            <Link href="/mes-wraps" className="btn btn-secondary">
              Mes Wraps
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <Editor initial={state.wrap} server={state.server} />;
}
