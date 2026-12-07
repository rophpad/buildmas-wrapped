"use client";

import { EyeOff, Lock, Plus } from "lucide-react";
import { memo, useMemo, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import { maskSlide } from "@/lib/wrap/ops";
import type { Slide, Wrap } from "@/lib/wrap/types";

const THUMB_W = 64;

const Thumb = memo(function Thumb({ wrap, slide }: { wrap: Pick<Wrap, "themeId" | "data" | "theme">; slide: Slide }) {
  return <LazySlide wrap={wrap} slide={slide} width={THUMB_W} />;
});

type Props = {
  wrap: Wrap;
  currentId: string;
  onSelect: (id: string) => void;
  onMove: (from: number, to: number) => void;
  onAdd: () => void;
  /** Slides from this position on are blurred, and slides cannot be added or reordered: the wrap is not opened in full yet. */
  lockedFrom?: number;
  /** Asks to open the wrap (the tile that stands in for "add a slide"). */
  onLocked?: () => void;
};

export function SlideStrip({ wrap, currentId, onSelect, onMove, onAdd, lockedFrom, onLocked }: Props) {
  const locked = lockedFrom !== undefined;
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const thumbWrap = { themeId: wrap.themeId, data: wrap.data, theme: wrap.theme };
  // Locked slides are drawn without their content: only their blurred layout shows.
  const drawn = useMemo(() => wrap.slides.map((slide, i) => (lockedFrom !== undefined && i >= lockedFrom ? maskSlide(slide) : slide)), [wrap.slides, lockedFrom]);

  return (
    <div className="no-scrollbar flex items-start gap-3 overflow-x-auto px-4 py-2.5">
      {wrap.slides.map((slide, i) => {
        return (
          <div key={slide.id} className="flex shrink-0 flex-col items-center gap-1">
          <button
            type="button"
            draggable={!locked}
            onDragStart={() => setDragFrom(i)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(i);
            }}
            onDragEnd={() => {
              setDragFrom(null);
              setDragOver(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null && !locked) onMove(dragFrom, i);
              setDragFrom(null);
              setDragOver(null);
            }}
            onClick={() => onSelect(slide.id)}
            aria-label={locked && i >= lockedFrom ? `Slide ${i + 1}, à débloquer` : `Slide ${i + 1}`}
            className={`relative overflow-hidden rounded-lg bg-white transition-shadow ${
              slide.id === currentId ? "ring-2 ring-brand ring-offset-2" : "ring-1 ring-black/10 hover:ring-2 hover:ring-brand/40"
            } ${dragOver === i && dragFrom !== i ? "ring-2 ring-teal" : ""}`}
            style={{ width: THUMB_W, height: Math.round(THUMB_W * (16 / 9)) }}
          >
            <div className={`pointer-events-none ${locked && i >= lockedFrom ? "scale-110 blur-[5px]" : ""}`}>
              <Thumb wrap={thumbWrap} slide={drawn[i]} />
            </div>
            {locked && i >= lockedFrom && (
              <span className="absolute inset-0 grid place-items-center bg-ink/20 text-white">
                <Lock className="h-4 w-4 drop-shadow" />
              </span>
            )}
            {slide.hidden && (
              <span className="absolute inset-0 grid place-items-center bg-white/75 text-muted">
                <EyeOff className="h-5 w-5" />
              </span>
            )}
          </button>
          <span className={`text-[11px] font-medium ${slide.id === currentId ? "text-brand-deep" : "text-muted"}`}>{i + 1}</span>
          </div>
        );
      })}
      <button
        type="button"
        onClick={locked ? onLocked : onAdd}
        aria-label={locked ? "Débloquer le Wrap pour ajouter des slides" : "Ajouter une slide"}
        title={locked ? "Débloquez le Wrap pour ajouter des slides" : undefined}
        className="grid shrink-0 place-items-center rounded-lg bg-surface text-muted ring-1 ring-line transition-colors hover:bg-brand-soft hover:text-brand-deep"
        style={{ width: THUMB_W, height: Math.round(THUMB_W * (16 / 9)) }}
      >
        {locked ? <Lock className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
      </button>
    </div>
  );
}
