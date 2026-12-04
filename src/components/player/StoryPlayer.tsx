"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LazySlide } from "@/components/slide/LazySlide";
import type { WatermarkMode } from "@/components/slide/SlideStage";
import type { Wrap } from "@/lib/wrap/types";

type Props = {
  wrap: Wrap;
  watermark: WatermarkMode;
  onClose?: () => void;
  startAt?: number;
  /** Shown over the last slide (e.g. "Créez le vôtre"). */
  endCard?: React.ReactNode;
};

function useViewport() {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const update = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}

/** Full-screen story playback: tap right to advance, left to go back, hold to pause. */
export function StoryPlayer({ wrap, watermark, onClose, startAt = 0, endCard }: Props) {
  const slides = wrap.slides.filter((s) => !s.hidden);
  const [index, setIndex] = useState(Math.min(startAt, Math.max(0, slides.length - 1)));
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const holdStart = useRef(0);
  const { w, h } = useViewport();
  const slide = slides[index];
  const isLast = index === slides.length - 1;

  const go = useCallback(
    (delta: number) => {
      setProgress(0);
      setIndex((i) => {
        const next = i + delta;
        if (next < 0) return 0;
        if (next >= slides.length) return i;
        return next;
      });
    },
    [slides.length],
  );

  useEffect(() => {
    if (!slide || paused) return;
    const duration = slide.durationMs || 4000;
    const start = performance.now() - progress * duration;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setProgress(p);
      if (p >= 1) {
        if (!isLast) go(1);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, paused, slide?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  if (!slide) return null;
  const width = Math.floor(Math.min(w, (h - 24) * (9 / 16), 520));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0b0d10]/95 backdrop-blur">
      <div className="relative overflow-hidden rounded-2xl bg-black shadow-float" style={{ width, height: Math.round(width * (16 / 9)) }}>
        {width > 0 && <LazySlide key={slide.id} wrap={wrap} slide={slide} width={width} watermark={watermark} />}

        {/* Progress bars */}
        <div className="absolute inset-x-2 top-2 z-10 flex gap-1">
          {slides.map((s, i) => (
            <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/40">
              <div className="h-full bg-white" style={{ width: `${i < index ? 100 : i === index ? progress * 100 : 0}%` }} />
            </div>
          ))}
        </div>

        {/* Tap zones */}
        <div
          className="absolute inset-0 flex"
          onPointerDown={() => {
            holdStart.current = Date.now();
            setPaused(true);
          }}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
        >
          <button type="button" aria-label="Slide précédente" className="h-full w-1/3 outline-none" onClick={() => Date.now() - holdStart.current < 250 && go(-1)} />
          <button type="button" aria-label="Slide suivante" className="h-full w-2/3 outline-none" onClick={() => Date.now() - holdStart.current < 250 && go(1)} />
        </div>

        {isLast && endCard && progress > 0.6 && <div className="absolute inset-x-4 bottom-24 z-20 animate-fade-up">{endCard}</div>}
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer l'aperçu"
          className="absolute right-4 top-4 z-[110] grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
