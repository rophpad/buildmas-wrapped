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

const KINDS: { kind: SampleKind; label: string; short: string; style: string; slides: number[] }[] = [
  { kind: "couple", label: "Couple WhatsApp", short: "Couple", style: "3 styles : Rendez-vous, Néon, WhatsApp", slides: [0, 1, 2, 3, 4, 9, 11, 14] },
  { kind: "vibe", label: "Vibe coder", short: "Vibe coder", style: "Style Bureau", slides: [0, 9, 3, 8, 19, 1, 2, 17, 18] },
  { kind: "devfest", label: "Mon DevFest", short: "DevFest", style: "Style DevFest", slides: [0, 2, 3, 4, 5, 6, 1] },
  { kind: "basket", label: "Basketteur", short: "Basket", style: "Style Cartoon", slides: [0, 1, 2, 12, 13, 5, 9, 14] },
  { kind: "solo", label: "Mon année à moi", short: "Mon année", style: "Style Collage", slides: [0, 1, 6, 8, 13, 3, 7, 15] },
  { kind: "business", label: "Entreprise", short: "Entreprise", style: "Style Enseigne", slides: [0, 1, 2, 3, 4, 5, 6, 7] },
  { kind: "couple_manual", label: "Notre 2026", short: "Notre 2026", style: "Style Album", slides: [0, 1, 2, 5, 6, 7, 8, 9] },
  { kind: "organisation", label: "Organisation", short: "Communauté", style: "Style Communauté", slides: [0, 1, 2, 3, 4, 5, 9, 10] },
  { kind: "custom", label: "Sur mesure", short: "Sur mesure", style: "Style Studio", slides: [0, 1, 2, 3, 4, 5, 6] },
];

/** Slides of each wrap played in the hero. */
const STORY_LENGTH = 5;

/** The dashed ring of a story: one dash per slide, starting at the top. */
function StoryRing({ parts }: { parts: number }) {
  const gap = 5;
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
      <circle cx="50" cy="50" r="47.5" fill="none" stroke="currentColor" strokeWidth="4" pathLength={100} strokeDasharray={`${100 / parts - gap} ${gap}`} strokeDashoffset={-gap / 2} />
    </svg>
  );
}

/** A wrap waiting its turn: its cover in a circle, inside a story ring. */
function StoryCircle({ kind, label, onSelect }: { kind: SampleKind; label: string; onSelect: () => void }) {
  const [ref, width] = useWidth<HTMLSpanElement>();
  const measured = width > 0;
  const wrap = useMemo(() => (measured ? sample(kind) : null), [kind, measured]);
  // Drawn larger than the circle and centred: the middle of the cover, not a tiny whole slide.
  const zoom = Math.round(width * 1.5);
  return (
    <button type="button" onClick={onSelect} aria-label={`Voir le Wrap ${label}`} className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5 sm:w-[72px] md:w-[88px] lg:w-[116px] lg:gap-2">
      <span className="relative block aspect-square w-full text-white transition-transform group-hover:scale-105">
        <StoryRing parts={STORY_LENGTH} />
        <span ref={ref} className="absolute inset-[6px] overflow-hidden rounded-full bg-ink/15 md:inset-[8px] lg:inset-[10px]">
          {wrap && (
            <span className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2" style={{ width: zoom, height: Math.round((zoom * 16) / 9) }}>
              <LazySlide wrap={wrap} slide={wrap.slides[0]} width={zoom} />
            </span>
          )}
        </span>
      </span>
      <span className="whitespace-nowrap text-center text-[10px] font-bold text-ink sm:text-xs lg:text-sm">{label}</span>
    </button>
  );
}

/**
 * Hero illustration, laid out like a row of stories: two wraps waiting, the
 * one being played (its slides follow each other on their own), two more
 * waiting. When a wrap is over, the next one takes its place.
 */
export function HeroStories() {
  const [active, setActive] = useState(0);
  const [step, setStep] = useState(0);
  const [ref, width] = useWidth<HTMLDivElement>();
  const current = KINDS[active];
  const measured = width > 0;
  const wrap = useMemo(() => (measured ? sample(current.kind) : null), [current.kind, measured]);
  // Slides that wait for the user's own photo show an empty frame in a sample: left out here.
  const slides = current.slides.filter((index) => !wrap || !wrap.slides[index]?.elements.some((element) => element.kind === "image" && !element.url)).slice(0, STORY_LENGTH);
  const slide = wrap?.slides[slides[step] % wrap.slides.length];
  const at = (offset: number) => (active + offset + KINDS.length) % KINDS.length;

  const play = (index: number) => {
    setActive(index);
    setStep(0);
  };
  const next = () => (step + 1 < slides.length ? setStep(step + 1) : play(at(1)));

  const circles = (offsets: number[]) => (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-4 md:gap-5 lg:gap-6">
      {offsets.map((offset) => {
        const index = at(offset);
        return <StoryCircle key={KINDS[index].kind} kind={KINDS[index].kind} label={KINDS[index].short} onSelect={() => play(index)} />;
      })}
    </div>
  );

  return (
    <div className="flex items-center justify-center gap-2.5 sm:gap-5 md:gap-7 lg:gap-10">
      {circles([-2, -1])}
      <div className="w-[48vw] max-w-[320px] shrink-0 sm:w-[220px] md:w-[270px] lg:w-[320px]">
        <button type="button" onClick={next} aria-label="Slide suivante" className="relative block w-full overflow-hidden rounded-2xl bg-surface text-left shadow-float lg:rounded-3xl">
          <div ref={ref} className="aspect-[9/16] w-full">
            {wrap && slide && <LazySlide wrap={wrap} slide={slide} width={width} />}
          </div>
          {/* Nothing behind the bars: a thin dark outline keeps them readable on a light slide. */}
          {wrap && (
            <div className="absolute inset-x-2.5 top-2.5 flex gap-1 drop-shadow-[0_0_1px_rgb(0_0_0/0.55)] lg:inset-x-3 lg:top-3" aria-hidden>
              {slides.map((_, i) => (
                <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/45">
                  {i < step && <span className="block h-full w-full bg-white" />}
                  {i === step && <span key={`${active}-${step}`} onAnimationEnd={next} className="animate-story block h-full bg-white motion-reduce:w-full motion-reduce:animate-none" />}
                </span>
              ))}
            </div>
          )}
        </button>
        <p className="mt-3 text-center text-sm font-bold text-ink lg:mt-4 lg:text-base">{current.label}</p>
      </div>
      {circles([1, 2])}
    </div>
  );
}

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
