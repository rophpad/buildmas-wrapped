"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { type SampleKind, sampleWrap } from "@/lib/wrap/sample";
import type { Wrap } from "@/lib/wrap/types";
import { LazySlide } from "./slide/LazySlide";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const samples = new Map<string, Wrap>();

/** Built on the client only (it stamps dates and random ids). */
function sample(kind: SampleKind) {
  let wrap = samples.get(kind);
  if (!wrap) {
    wrap = sampleWrap(kind);
    samples.set(kind, wrap);
  }
  return wrap;
}

export function SampleSlide({ kind = "couple", slideIndex, className = "" }: { kind?: SampleKind; slideIndex: number; className?: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const measured = width > 0;
  const wrap = useMemo(() => (measured ? sample(kind) : null), [kind, measured]);
  const slide = wrap?.slides[slideIndex % wrap.slides.length];
  return (
    <div className={`overflow-hidden rounded-xl bg-surface shadow-soft ${className}`}>
      <div ref={ref} className="aspect-[9/16] w-full">
        {wrap && slide && <LazySlide wrap={wrap} slide={slide} width={width} />}
      </div>
    </div>
  );
}

const KINDS: { kind: SampleKind; label: string; style: string; slides: number[] }[] = [
  { kind: "couple", label: "Couple WhatsApp", style: "Style WhatsApp", slides: [0, 1, 2, 3, 4, 9, 11, 14] },
  { kind: "business", label: "Entreprise", style: "Style Vitrine", slides: [0, 1, 2, 3, 4, 5, 6, 7] },
  { kind: "couple_manual", label: "Notre 2026", style: "Style Album", slides: [0, 1, 2, 5, 6, 7, 8, 9] },
  { kind: "organisation", label: "Organisation", style: "Style Communauté", slides: [0, 1, 2, 3, 4, 5, 9, 10] },
  { kind: "custom", label: "Sur mesure", style: "Style Studio", slides: [0, 1, 2, 3, 4, 5, 6] },
];

/** Template browser: one tab per kind of wrap, each in its own style. */
export function TemplateRow() {
  const [kind, setKind] = useState<SampleKind>("couple");
  const current = KINDS.find((k) => k.kind === kind) ?? KINDS[0];
  return (
    <div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            onClick={() => setKind(k.kind)}
            className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold transition-colors ${kind === k.kind ? "bg-ink text-white" : "bg-white/40 text-ink hover:bg-white/60"}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm font-semibold text-ink/70">{current.style}</p>
      <div className="no-scrollbar mt-3 flex snap-x gap-3 overflow-x-auto pb-1">
        {current.slides.map((i) => (
          <div key={`${kind}-${i}`} className="w-[42vw] max-w-[210px] shrink-0 snap-start transition-transform hover:-translate-y-1">
            <SampleSlide kind={kind} slideIndex={i} />
          </div>
        ))}
      </div>
    </div>
  );
}
