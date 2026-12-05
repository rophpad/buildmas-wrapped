"use client";

import { Check } from "lucide-react";
import { LazySlide } from "@/components/slide/LazySlide";
import { sampleWrap } from "@/lib/wrap/sample";
import type { WrapStyle } from "@/lib/wrap/styles";
import type { Wrap } from "@/lib/wrap/types";

const previews = new Map<string, Wrap>();

/** The sample couple wrap in a style, made once. */
function preview(style: string) {
  let wrap = previews.get(style);
  if (!wrap) {
    wrap = sampleWrap("couple", undefined, style);
    previews.set(style, wrap);
  }
  return wrap;
}

/** One card per style, each with its first slide drawn small. */
export function StylePicker({ styles, value, onChange, compact = false }: { styles: WrapStyle[]; value: string; onChange: (id: string) => void; compact?: boolean }) {
  const width = compact ? 84 : 104;
  return (
    <div className={`grid gap-3 ${compact ? "grid-cols-3" : "grid-cols-3 sm:max-w-md"}`}>
      {styles.map((style) => {
        const active = style.id === value;
        const wrap = preview(style.id);
        return (
          <button
            key={style.id}
            type="button"
            onClick={() => onChange(style.id)}
            aria-pressed={active}
            className={`group relative flex flex-col items-center gap-2 rounded-2xl p-2 text-center transition-shadow ${active ? "bg-brand-soft ring-2 ring-brand" : "bg-surface hover:shadow-float"}`}
          >
            <span className="block overflow-hidden rounded-xl shadow-soft" style={{ width, height: Math.round((width * 16) / 9) }}>
              <LazySlide wrap={wrap} slide={wrap.slides[0]} width={width} />
            </span>
            <span className="text-sm font-bold leading-tight">{style.name}</span>
            {active && (
              <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand text-white">
                <Check className="h-3.5 w-3.5" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
