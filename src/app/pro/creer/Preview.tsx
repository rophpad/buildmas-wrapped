"use client";

import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import type { Wrap } from "@/lib/wrap/types";

type Slide = Wrap["slides"][number];

/** What each slide shows, in words: the cover, a question's slide, the badge. */
function labelOf(slide: Slide, titles: Record<string, string>) {
  const part = slide.templateId.split("/").pop() ?? "";
  if (part === "cover") return "Couverture";
  if (part === "badge") return "Badge";
  return titles[part] ?? "Question";
}

/** A slide drawn at the width of its box, whatever the screen. */
function Fit({ wrap, slide, className = "" }: { wrap: Wrap; slide: Slide; className?: string }) {
  const [width, setWidth] = useState(0);
  return (
    <div
      ref={(el) => {
        if (el && el.clientWidth !== width) setWidth(el.clientWidth);
      }}
      className={`aspect-[9/16] overflow-hidden ${className}`}
    >
      {width > 0 && <LazySlide wrap={wrap} slide={slide} width={width} />}
    </div>
  );
}

/** Previous and next with the arrow keys and a swipe; `index` stays within the slides. */
function useStepper(count: number) {
  const [index, setIndex] = useState(0);
  const at = Math.min(index, Math.max(0, count - 1));
  const go = useCallback((to: number) => setIndex(Math.max(0, Math.min(count - 1, to))), [count]);
  const start = useRef<number | null>(null);
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => (start.current = e.clientX),
    onPointerUp: (e: React.PointerEvent) => {
      if (start.current === null) return;
      const dx = e.clientX - start.current;
      start.current = null;
      if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1));
    },
  };
  return { at, go, swipe };
}

function Arrow({ side, disabled, onClick, big = false }: { side: "left" | "right"; disabled: boolean; onClick: () => void; big?: boolean }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === "left" ? "Slide précédente" : "Slide suivante"}
      className={`grid shrink-0 place-items-center rounded-full transition-colors disabled:opacity-30 ${big ? "h-12 w-12 bg-white/10 text-white hover:bg-white/20" : "h-9 w-9 bg-surface text-ink hover:bg-line"}`}
    >
      <Icon className={big ? "h-6 w-6" : "h-5 w-5"} />
    </button>
  );
}

/**
 * The wrap's slides, one at a time: the current one large, arrows (and a
 * swipe) to move, small slides to jump, and a full-screen view to read each
 * slide clearly.
 */
export function Preview({ wrap, titles }: { wrap: Wrap | null; titles: Record<string, string> }) {
  const slides = wrap?.slides ?? [];
  const { at, go, swipe } = useStepper(slides.length);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const bigStrip = useRef<HTMLDivElement>(null);

  // The small slide of the current one stays in view.
  useEffect(() => {
    for (const bar of [strip.current, bigStrip.current]) {
      const thumb = bar?.querySelector<HTMLElement>(`[data-index="${at}"]`);
      if (bar && thumb) bar.scrollTo({ left: thumb.offsetLeft - bar.clientWidth / 2 + thumb.clientWidth / 2, behavior: "smooth" });
    }
  }, [at, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(at + 1);
      if (e.key === "ArrowLeft") go(at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, at, go]);

  if (!wrap || !slides.length) return <p className="mt-3 text-sm text-muted">Ajoutez une question pour voir les slides.</p>;
  const slide = slides[at];
  const show = () => {
    setOpen(true);
    dialog.current?.showModal();
  };

  return (
    <>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-semibold">
          <span className="tabular-nums text-muted">
            {at + 1} / {slides.length}
          </span>{" "}
          · {labelOf(slide, titles)}
        </p>
        <button type="button" onClick={show} className="btn btn-secondary shrink-0 px-3 py-1.5 text-xs">
          <Maximize2 className="h-3.5 w-3.5" />
          Voir en grand
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <Arrow side="left" disabled={at === 0} onClick={() => go(at - 1)} />
        <button type="button" onClick={show} {...swipe} aria-label="Voir cette slide en grand" className="mx-auto block w-full max-w-[15rem] cursor-zoom-in touch-pan-y select-none">
          <Fit wrap={wrap} slide={slide} className="pointer-events-none rounded-xl shadow-float ring-1 ring-line" />
        </button>
        <Arrow side="right" disabled={at === slides.length - 1} onClick={() => go(at + 1)} />
      </div>

      <div ref={strip} className="no-scrollbar relative mt-3 flex gap-1.5 overflow-x-auto pb-1">
        {slides.map((s, i) => (
          <button key={s.id} type="button" data-index={i} onClick={() => go(i)} aria-label={`Slide ${i + 1} : ${labelOf(s, titles)}`} aria-current={i === at ? "true" : undefined} className={`w-11 shrink-0 rounded-md p-0.5 transition-shadow ${i === at ? "ring-2 ring-brand" : "opacity-70 hover:opacity-100"}`}>
            <Fit wrap={wrap} slide={s} className="pointer-events-none rounded" />
          </button>
        ))}
      </div>

      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink/95 p-0 text-white backdrop:bg-ink/60"
      >
        {open && (
          <div className="flex h-full flex-col" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <p className="min-w-0 truncate text-sm font-semibold">
                <span className="tabular-nums text-white/60">
                  {at + 1} / {slides.length}
                </span>{" "}
                · {labelOf(slide, titles)}
              </p>
              <button type="button" onClick={() => dialog.current?.close()} aria-label="Fermer" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex min-h-0 flex-1 items-center justify-center gap-3 px-2 sm:gap-6 sm:px-6">
              <span className="hidden sm:block">
                <Arrow big side="left" disabled={at === 0} onClick={() => go(at - 1)} />
              </span>
              {/* As tall as the screen allows, never wider than it. */}
              <div {...swipe} className="flex h-full max-h-full items-center touch-pan-y select-none" style={{ aspectRatio: "9 / 16", maxWidth: "calc(100vw - 1rem)" }}>
                <Fit key={slide.id} wrap={wrap} slide={slide} className="pointer-events-none mx-auto max-h-full w-full rounded-2xl shadow-float" />
              </div>
              <span className="hidden sm:block">
                <Arrow big side="right" disabled={at === slides.length - 1} onClick={() => go(at + 1)} />
              </span>
            </div>

            <div className="flex items-center gap-2 px-3 pb-4 pt-3 sm:px-6">
              <span className="sm:hidden">
                <Arrow big side="left" disabled={at === 0} onClick={() => go(at - 1)} />
              </span>
              <div ref={bigStrip} className="no-scrollbar relative mx-auto flex min-w-0 gap-2 overflow-x-auto py-1">
                {slides.map((s, i) => (
                  <button key={s.id} type="button" data-index={i} onClick={() => go(i)} aria-label={`Slide ${i + 1} : ${labelOf(s, titles)}`} aria-current={i === at ? "true" : undefined} className={`w-12 shrink-0 rounded-md p-0.5 transition ${i === at ? "ring-2 ring-white" : "opacity-50 hover:opacity-90"}`}>
                    <Fit wrap={wrap} slide={s} className="pointer-events-none rounded" />
                  </button>
                ))}
              </div>
              <span className="sm:hidden">
                <Arrow big side="right" disabled={at === slides.length - 1} onClick={() => go(at + 1)} />
              </span>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
