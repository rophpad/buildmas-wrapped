"use client";

import { ChevronLeft, CloudCheck, CloudOff, Crown, Download, EyeOff, LoaderCircle, Lock, Play, Redo2, SlidersHorizontal, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StoryPlayer } from "@/components/player/StoryPlayer";
import { LazySlide } from "@/components/slide/LazySlide";
import { track } from "@/lib/analytics";
import { CREDIT_COSTS, type ExportFormat, FREE_SLIDES, needsOpening } from "@/lib/pricing";
import { fingerprint } from "@/lib/wrap/fingerprint";
import { blankSlide } from "@/lib/wrap/generate";
import { saveLocalWrap } from "@/lib/wrap/local-store";
import { duplicateElement, duplicateSlide, insertSlide, maskSlide, moveSlide, removeElement, removeSlide, updateElement, updateSlide } from "@/lib/wrap/ops";
import type { Element, Wrap } from "@/lib/wrap/types";
import { ContextBar } from "./ContextBar";
import { ExportDialog } from "./ExportDialog";
import { OpenDialog } from "./OpenDialog";
import { Panel, type PanelId, PANELS } from "./panels";
import { Properties } from "./Properties";
import { SlideStrip } from "./SlideStrip";
import { useHistory } from "./useHistory";

/**
 * `full`: the account has spent a credit on this wrap, every slide is visible. `unlocked`: export formats of this wrap
 * paid for with credits. `credits`: what the signed-in account has left.
 * `paid`: the account still has a subscription sold before credits, which opens everything.
 */
export type ServerState = { exists: boolean; paid: boolean; subscribedUntil: string | null; signedIn: boolean; credits: number; full: boolean; unlocked: ExportFormat[]; canEdit: boolean; shareUrl: string | null };

type Props = { initial: Wrap; server: ServerState };

function useBoxSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize({ w: Math.floor(entry.contentRect.width), h: Math.floor(entry.contentRect.height) }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

async function saveToServer(wrap: Wrap) {
  const response = await fetch(`/api/wraps/${wrap.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ document: wrap }),
  });
  if (!response.ok) throw new Error("Sauvegarde impossible");
}

export function Editor({ initial, server: initialServer }: Props) {
  const router = useRouter();
  const history = useHistory(initial);
  const wrap = history.present;
  const apply = history.apply;
  const [server, setServer] = useState(initialServer);
  const [slideId, setSlideId] = useState(initial.slides[0]?.id ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelId | "edit">("modeles");
  const [sheet, setSheet] = useState<PanelId | "props" | null>(null);
  const [preview, setPreview] = useState(false);
  // Back from buying credits ("?paye=1"): carry on with what they were bought for.
  const [exporting, setExporting] = useState(() => new URLSearchParams(window.location.search).has("paye"));
  const autoOpened = useRef(false);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [unlocking, setUnlocking] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const mobileTextRef = useRef<HTMLTextAreaElement>(null);
  const [boxRef, box] = useBoxSize<HTMLDivElement>();

  const slide = wrap.slides.find((s) => s.id === slideId) ?? wrap.slides[0];
  const slideIndex = wrap.slides.findIndex((s) => s.id === slide.id);
  const selected: Element | null = slide.elements.find((e) => e.id === selectedId) ?? null;
  const paid = server.paid;
  // A wrap made without credits shows its first slides: the others are blurred, and slides stay in place, until a credit is spent on it.
  const locked = !paid && !server.full && needsOpening(wrap.slides.length);
  const blurred = locked && slideIndex >= FREE_SLIDES;
  // What a blurred slide shows: its layout without its content, so there is nothing to unblur.
  const masked = useMemo(() => (blurred && slide ? maskSlide(slide) : null), [blurred, slide]);
  // The big watermark stays until an export of this wrap is paid for; then the small credit can be hidden.
  const opened = paid || server.unlocked.length > 0;
  const watermark = opened ? (wrap.hideCredit ? "none" : "credit") : "full";
  const canvasW = Math.max(0, Math.floor(Math.min(box.w, box.h * (9 / 16))));

  useEffect(() => {
    track("editor_opened", { type: wrap.type, paid });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Coming back from the payment page shows this screen again with its old state:
  // re-read what the server knows (credits, unlocked exports, share link) each time it appears.
  useEffect(() => {
    let alive = true;
    fingerprint(initial)
      .then((print) => fetch(`/api/wraps/${initial.id}?f=${print}`, { cache: "no-store" }))
      .then((response) => (response.ok ? (response.json() as Promise<ServerState>) : null))
      .then((json) => {
        if (!alive) return;
        if (json) setServer((s) => ({ ...json, exists: s.exists || json.exists, full: s.full || !!json.full, shareUrl: json.shareUrl ?? s.shareUrl }));
        setUnlocking(false);
        // The credits just bought were for this wrap: spend one on it without asking again.
        // The address is read now: this screen may have been kept as it was while the payment page was shown.
        const backFromPayment = new URLSearchParams(window.location.search).has("paye");
        // Made from a business's link while offline: its pass pays, ask again.
        const fromLink = !!initial.linkSlug && json && !json.full && !json.paid;
        if (json && !autoOpened.current && (fromLink || (backFromPayment && !json.paid && !json.full && json.credits >= CREDIT_COSTS.wrap && needsOpening(initial.slides.length)))) {
          autoOpened.current = true;
          void openFull(!!fromLink);
        }
      })
      .catch(() => alive && setUnlocking(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per wrap
  }, [initial.id]);

  // Autosave: on the device right away, and on the server when the wrap has a share link there.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setSaveState("saving");
    const local = setTimeout(() => void saveLocalWrap(wrap), 400);
    const remote = setTimeout(async () => {
      if (!server.exists || !server.canEdit) {
        setSaveState("saved");
        return;
      }
      try {
        await saveToServer(wrap);
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 2000);
    return () => {
      clearTimeout(local);
      clearTimeout(remote);
    };
  }, [wrap, server.exists, server.canEdit]);

  const select = useCallback((id: string | null) => setSelectedId(id), []);

  const onChange = useCallback(
    (id: string, patch: Partial<Element>) => apply((w) => updateElement(w, slide.id, id, patch)),
    [apply, slide.id],
  );

  const onEditText = useCallback(
    (id: string) => {
      setSelectedId(id);
      if (window.matchMedia("(min-width: 1024px)").matches) {
        setPanel("edit");
        setTimeout(() => textRef.current?.focus(), 30);
      } else {
        setSheet("props");
        setTimeout(() => mobileTextRef.current?.focus(), 250);
      }
    },
    [],
  );

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        if (typing) return;
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
      } else if (mod && e.key.toLowerCase() === "y" && !typing) {
        e.preventDefault();
        history.redo();
      } else if (blurred) {
        // A blurred slide cannot be edited.
        if (e.key === "Escape") setSelectedId(null);
      } else if (!typing && selectedId && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        apply((w) => removeElement(w, slide.id, selectedId));
        setSelectedId(null);
      } else if (!typing && selectedId && mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        apply((w) => duplicateElement(w, slide.id, selectedId).wrap);
      } else if (!typing && selectedId && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 50 : 10;
        const el = slide.elements.find((x) => x.id === selectedId);
        if (!el) return;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        apply((w) => updateElement(w, slide.id, selectedId, { x: el.x + dx, y: el.y + dy }), `nudge-${selectedId}`);
      } else if (e.key === "Escape") {
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [apply, blurred, history, selectedId, slide]);

  function goToSlide(id: string) {
    setSlideId(id);
    setSelectedId(null);
  }

  /** Goes to the payment page to buy a pack of credits, and comes back to this wrap. The wrap itself stays on the device. */
  async function buyCredits(pack?: string) {
    setUnlocking(true);
    await saveLocalWrap(wrap);
    track("checkout_started", { offer: pack ?? "credits" });
    router.push(`/paiement?suite=${encodeURIComponent(`/editeur/${wrap.id}?paye=1`)}${pack ? `&pack=${pack}` : ""}`);
  }

  /**
   * Spends a credit to open every slide of this wrap. Returns what went wrong,
   * or null. `linkOnly`: only if the business's link still pays for it.
   */
  async function openFull(linkOnly = false): Promise<string | null> {
    await saveLocalWrap(wrap);
    try {
      const response = await fetch(`/api/wraps/${wrap.id}/open`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fingerprint: await fingerprint(wrap), ...(wrap.linkSlug ? { link: wrap.linkSlug } : {}), ...(linkOnly ? { linkOnly: true } : {}) }) });
      const json = (await response.json().catch(() => null)) as (ServerState & { error?: string }) | null;
      if (!response.ok || !json) {
        // The balance shown was out of date (credits spent elsewhere).
        if (response.status === 402 && typeof json?.credits === "number") setServer((s) => ({ ...s, credits: json.credits }));
        return json?.error ?? "Le déblocage a échoué. Réessayez.";
      }
      setServer((s) => ({ ...json, exists: s.exists || json.exists, shareUrl: json.shareUrl ?? s.shareUrl }));
      setExporting(false);
      track("wrap_opened", { slides: wrap.slides.length });
      return null;
    } catch {
      return "Vérifiez votre connexion, puis réessayez.";
    }
  }

  /** Spends credits to open one format of this wrap. Returns what went wrong, or null. */
  async function unlock(format: ExportFormat): Promise<string | null> {
    await saveLocalWrap(wrap);
    try {
      const response = await fetch(`/api/wraps/${wrap.id}/unlock`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ format, slides: wrap.slides.length, fingerprint: await fingerprint(wrap) }) });
      const json = (await response.json().catch(() => null)) as (ServerState & { error?: string }) | null;
      if (!response.ok || !json) {
        // The balance shown was out of date (credits spent elsewhere).
        if (response.status === 402 && typeof json?.credits === "number") setServer((s) => ({ ...s, credits: json.credits }));
        return json?.error ?? "Le déblocage a échoué. Réessayez.";
      }
      setServer((s) => ({ ...json, exists: s.exists || json.exists, shareUrl: json.shareUrl ?? s.shareUrl }));
      track("export_unlocked", { format });
      return null;
    } catch {
      return "Vérifiez votre connexion, puis réessayez.";
    }
  }

  // One request at a time: a second tap waits for the first and gets the same link.
  const sharing = useRef<Promise<string | null> | null>(null);
  function createShare(): Promise<string | null> {
    sharing.current ??= (async () => {
      try {
        await saveToServer(wrap);
        const response = await fetch(`/api/wraps/${wrap.id}/share`, { method: "POST" });
        if (!response.ok) return null;
        const { url } = (await response.json()) as { url: string };
        setServer((s) => ({ ...s, shareUrl: url }));
        return url;
      } catch {
        return null;
      } finally {
        sharing.current = null;
      }
    })();
    return sharing.current;
  }

  const panelProps = { wrap, slide, selected, paid, apply, select, locked, onUnlock: () => setExporting(true) };
  const visibleCount = useMemo(() => wrap.slides.filter((s) => !s.hidden).length, [wrap.slides]);
  // The preview plays what can be seen.
  const playable = locked ? { ...wrap, slides: wrap.slides.slice(0, FREE_SLIDES) } : wrap;
  const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches;

  const slideActions = {
    onMove: (d: 1 | -1) => apply((w) => moveSlide(w, slideIndex, slideIndex + d)),
    onDuplicate: () => {
      let id = "";
      apply((w) => {
        const r = duplicateSlide(w, slide.id);
        id = r.newId;
        return r.wrap;
      });
      setTimeout(() => id && goToSlide(id), 0);
    },
    onHide: () => apply((w) => updateSlide(w, slide.id, (s) => ({ ...s, hidden: !s.hidden }))),
    onDelete: () => {
      const next = wrap.slides[slideIndex + 1] ?? wrap.slides[slideIndex - 1];
      apply((w) => removeSlide(w, slide.id));
      if (next) goToSlide(next.id);
      setSheet(null);
    },
  };

  // Shown in place of the tools while a blurred slide is on screen.
  const lockedNotice = (
    <div className="rounded-2xl bg-surface p-5 text-center">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-white text-ink">
        <Lock className="h-5 w-5" />
      </span>
      <p className="mt-3 font-semibold">Slide verrouillée</p>
      <button
        type="button"
        onClick={() => {
          setSheet(null);
          setExporting(true);
        }}
        className="btn btn-primary mt-4 w-full"
      >
        Débloquer le Wrap
      </button>
    </div>
  );

  const editTitle = selected ? `Modifier · ${labelFor(selected)}` : `Slide ${slideIndex + 1}`;
  const desktopPanel: PanelId | "edit" = panel === "edit" ? "edit" : panel;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-canvas">
      {/* Top bar */}
      <header className="bg-brand-gradient flex h-14 shrink-0 items-center gap-1 px-2 text-ink sm:gap-2 sm:px-3">
        <Link href="/mes-wraps" aria-label="Mes Wraps" title="Mes Wraps" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-black/10">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <Link href="/" aria-label="Accueil" className="hidden h-9 items-center rounded-lg px-2 text-sm font-semibold hover:bg-black/10 md:flex">
          Accueil
        </Link>
        <span className="mx-1 hidden h-6 w-px bg-ink/20 md:block" />
        <TopIcon label="Annuler" disabled={!history.canUndo} onClick={history.undo}>
          <Undo2 className="h-[18px] w-[18px]" />
        </TopIcon>
        {/* On a phone the wrap's name needs the room: redo stays on the keyboard and on wider screens. */}
        <span className="hidden sm:contents">
          <TopIcon label="Rétablir" disabled={!history.canRedo} onClick={history.redo}>
            <Redo2 className="h-[18px] w-[18px]" />
          </TopIcon>
        </span>
        <span
          className="hidden h-9 w-9 place-items-center text-ink/70 sm:grid"
          title={saveState === "saving" ? "Enregistrement…" : saveState === "error" ? "Non synchronisé" : "Enregistré"}
        >
          {saveState === "saving" ? <LoaderCircle className="h-[18px] w-[18px] animate-spin" /> : saveState === "error" ? <CloudOff className="h-[18px] w-[18px]" /> : <CloudCheck className="h-[18px] w-[18px]" />}
        </span>
        <input
          aria-label="Nom du Wrap"
          value={wrap.title}
          maxLength={60}
          onChange={(e) => apply((w) => ({ ...w, title: e.target.value }), "title")}
          className="mx-auto min-w-0 flex-1 truncate rounded-lg bg-transparent px-1.5 py-1.5 text-center display text-lg text-ink outline-none placeholder:text-ink/50 hover:bg-black/5 focus:bg-black/10 sm:max-w-xs sm:px-2 sm:text-xl"
        />
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button type="button" onClick={() => setPreview(true)} className="btn h-9 px-3 text-ink ring-1 ring-ink/25 hover:bg-black/10" aria-label="Aperçu">
            <Play className="h-4 w-4" />
            <span className="hidden sm:inline">Aperçu</span>
          </button>
          <button type="button" onClick={() => setExporting(true)} className="btn btn-primary h-9 px-3 sm:px-4">
            <span className="hidden sm:contents">{locked ? <Lock className="h-4 w-4" /> : opened ? <Download className="h-4 w-4" /> : <Crown className="h-4 w-4 text-sun" />}</span>
            {locked ? "Débloquer" : "Exporter"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left rail + side panel (desktop) */}
        <aside className="hidden shrink-0 lg:flex">
          <nav className="flex w-[72px] flex-col gap-1 border-r border-line bg-white px-1.5 py-2">
            {PANELS.map((p) => (
              <RailButton key={p.id} active={desktopPanel === p.id} label={p.label} onClick={() => setPanel(p.id)}>
                <p.icon className="h-[22px] w-[22px]" strokeWidth={1.75} />
              </RailButton>
            ))}
            <RailButton active={desktopPanel === "edit"} label="Modifier" onClick={() => setPanel("edit")}>
              <SlidersHorizontal className="h-[22px] w-[22px]" strokeWidth={1.75} />
            </RailButton>
          </nav>
          <div className="flex w-80 flex-col border-r border-line bg-white">
            <div className="flex h-12 shrink-0 items-center px-4">
              <h2 className="display text-2xl">{desktopPanel === "edit" ? editTitle : PANELS.find((p) => p.id === desktopPanel)?.label}</h2>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
              {blurred && desktopPanel !== "themes" ? lockedNotice : desktopPanel === "edit" ? <Properties ref={textRef} {...panelProps} /> : <Panel id={desktopPanel} {...panelProps} />}
            </div>
          </div>
        </aside>

        {/* Canvas */}
        <main className="flex min-w-0 flex-1 flex-col">
          <ContextBar
            wrap={wrap}
            slide={slide}
            slideIndex={slideIndex}
            selected={selected}
            apply={apply}
            select={select}
            onOpenEdit={() => (isDesktop() ? setPanel("edit") : setSheet("props"))}
            onOpenDesign={() => (isDesktop() ? setPanel("modeles") : setSheet("modeles"))}
            slideActions={slideActions}
            canArrange={!locked}
          />
          <div className="relative min-h-0 flex-1" onPointerDown={(e) => e.target === e.currentTarget && select(null)}>
            <div ref={boxRef} className="pointer-events-none absolute inset-4 flex items-center justify-center sm:inset-8">
              {canvasW > 0 && (
                <div className="pointer-events-auto relative overflow-hidden rounded-sm bg-white shadow-float" style={{ width: canvasW }}>
                  {blurred ? (
                    <>
                      {/* Blurred, and out of reach of clicks and of assistive tools. */}
                      <div className="pointer-events-none scale-110 select-none blur-lg" aria-hidden>
                        <LazySlide wrap={wrap} slide={masked ?? slide} width={canvasW} watermark="none" />
                      </div>
                      <div className="absolute inset-0 grid place-items-center bg-ink/25 p-3">
                        <div className="w-full max-w-[17rem] rounded-2xl bg-white p-4 text-center shadow-float sm:p-5">
                          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-brand-deep">
                            <Lock className="h-5 w-5" />
                          </span>
                          <p className="mt-2.5 display text-2xl leading-tight">Slide verrouillée</p>
                          <button type="button" onClick={() => setExporting(true)} className="btn btn-primary mt-3 w-full">
                            Débloquer le Wrap
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <LazySlide
                      wrap={wrap}
                      slide={slide}
                      width={canvasW}
                      editable
                      selectedId={selectedId}
                      onSelect={select}
                      onChange={onChange}
                      onEditText={onEditText}
                      watermark={watermark}
                    />
                  )}
                </div>
              )}
            </div>
            {slide.hidden && (
              <span className="chip absolute left-1/2 top-3 -translate-x-1/2 bg-white text-muted shadow-soft">
                <EyeOff className="h-3.5 w-3.5" />
                Slide masquée
              </span>
            )}
          </div>

          {/* Pages */}
          <div className="flex shrink-0 items-center border-t border-line bg-white">
            <div className="min-w-0 flex-1">
              <SlideStrip
                wrap={wrap}
                currentId={slide.id}
                onSelect={goToSlide}
                onMove={(from, to) => apply((w) => moveSlide(w, from, to))}
                onAdd={() => {
                  const s = blankSlide(wrap.slides.length);
                  apply((w) => insertSlide(w, s, slide.id));
                  goToSlide(s.id);
                }}
                lockedFrom={locked ? FREE_SLIDES : undefined}
                onLocked={() => setExporting(true)}
              />
            </div>
            <p className="hidden shrink-0 px-4 text-xs font-medium text-muted sm:block">
              {slideIndex + 1} / {wrap.slides.length}
            </p>
          </div>
        </main>
      </div>

      {/* Mobile toolbar */}
      <nav className="grid shrink-0 grid-cols-7 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {PANELS.map((p) => (
          <button key={p.id} type="button" onClick={() => setSheet(p.id)} className="flex flex-col items-center gap-1 py-2 text-[10px] font-medium text-muted active:bg-surface">
            <p.icon className="h-5 w-5 text-ink" strokeWidth={1.75} />
            {p.label}
          </button>
        ))}
        <button type="button" onClick={() => setSheet("props")} className="flex flex-col items-center gap-1 py-2 text-[10px] font-medium text-muted active:bg-surface">
          <SlidersHorizontal className="h-5 w-5 text-ink" strokeWidth={1.75} />
          Modifier
        </button>
      </nav>

      {/* Mobile bottom sheet */}
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/30 lg:hidden" onClick={() => setSheet(null)}>
          <div className="animate-fade-up max-h-[70dvh] w-full overflow-y-auto rounded-t-2xl bg-white px-4 pb-8 pt-2 shadow-float" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" />
            <div className="mb-4 flex items-center justify-between">
              <h2 className="display text-2xl">{sheet === "props" ? editTitle : PANELS.find((p) => p.id === sheet)?.label}</h2>
              <button type="button" onClick={() => setSheet(null)} aria-label="Fermer" className="btn btn-ghost h-9 w-9 p-0">
                <X className="h-5 w-5" />
              </button>
            </div>
            {blurred && sheet !== "themes" ? (
              lockedNotice
            ) : sheet === "props" ? (
              <Properties ref={mobileTextRef} {...panelProps} />
            ) : (
              <Panel
                id={sheet}
                {...panelProps}
                select={(id) => {
                  select(id);
                  if (id) setSheet(null);
                }}
              />
            )}
          </div>
        </div>
      )}

      {preview && (
        <StoryPlayer
          wrap={playable}
          watermark={watermark}
          startAt={Math.max(0, playable.slides.filter((s) => !s.hidden).findIndex((s) => s.id === slide.id))}
          onClose={() => setPreview(false)}
          endCard={
            locked ? (
              <button
                type="button"
                onClick={() => {
                  setPreview(false);
                  setExporting(true);
                }}
                className="btn w-full bg-white py-3.5 text-base text-ink shadow-float hover:bg-white/90"
              >
                <Lock className="h-4 w-4 text-brand-deep" />
                Voir la suite
              </button>
            ) : undefined
          }
        />
      )}

      {exporting && locked && (
        <OpenDialog wrapId={wrap.id} signedIn={server.signedIn} credits={server.credits} onClose={() => setExporting(false)} onOpen={() => openFull()} onBuyCredits={(pack) => void buyCredits(pack)} />
      )}

      {exporting && !locked && (
        <ExportDialog
          wrap={wrap}
          paid={paid}
          unlocked={server.unlocked}
          subscribedUntil={server.subscribedUntil}
          signedIn={server.signedIn}
          credits={server.credits}
          shareUrl={server.shareUrl}
          onClose={() => setExporting(false)}
          onUnlock={unlock}
          onBuyCredits={(pack) => void buyCredits(pack)}
          onGift={(gift) => apply((w) => ({ ...w, gift }), "gift")}
          onCreateShare={createShare}
          onToggleCredit={() => apply((w) => ({ ...w, hideCredit: !w.hideCredit }))}
        />
      )}

      {unlocking && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-white/80 backdrop-blur">
          <p className="flex items-center gap-3 font-semibold">
            <LoaderCircle className="h-5 w-5 animate-spin text-brand-deep" />
            Préparation du paiement…
          </p>
        </div>
      )}

      <span className="sr-only" aria-live="polite">
        {visibleCount} slides
      </span>
    </div>
  );
}

function labelFor(el: Element) {
  return { text: "Texte", image: "Photo", sticker: "Sticker", shape: "Forme", chart: "Graphique" }[el.kind];
}

function TopIcon({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-lg text-ink transition-colors hover:bg-black/10 disabled:opacity-35 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function RailButton({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="group flex flex-col items-center gap-1 py-1.5 text-[11px] font-medium">
      <span className={`grid h-10 w-10 place-items-center rounded-xl transition-colors ${active ? "bg-brand text-ink" : "text-ink group-hover:bg-surface"}`}>{children}</span>
      <span className={`text-[10px] font-semibold ${active ? "text-ink" : "text-muted"}`}>{label}</span>
    </button>
  );
}
