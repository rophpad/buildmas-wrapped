"use client";

import { BadgeCheck, Link2, Plus, Sparkles, Store } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type NavSection = { id: string; label: string; count?: number; children?: { id: string; label: string; off?: boolean }[] };

const ICONS: Record<string, typeof Link2> = { pass: BadgeCheck, evenement: Store, wraps: Sparkles, liens: Link2 };

/** The section (or link card) nearest the top of the screen, under the header and the bar. */
function useActive(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join(",");
  useEffect(() => {
    const list = key.split(",");
    const pick = () => {
      // The last section whose top has passed the line below the sticky bars.
      const line = 160;
      let current = list[0];
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      // At the very bottom, the last section is the one being read.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = list[list.length - 1];
      setActive(current);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [key]);
  return active;
}

/** Glides to a section instead of jumping, keeping its address in the URL. */
function glide(event: React.MouseEvent<HTMLAnchorElement>, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  event.preventDefault();
  el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", `#${id}`);
}

/**
 * The Pro space's table of contents: a floating card beside the page on a
 * large screen (with each link under « Mes liens »), a bar of chips stuck
 * under the header on a phone. The section being read is highlighted.
 */
export function ProNav({ sections, canCreate }: { sections: NavSection[]; canCreate: boolean }) {
  const ids = sections.flatMap((s) => [s.id, ...(s.children ?? []).map((c) => c.id)]);
  const active = useActive(ids);
  const activeSection = sections.find((s) => s.id === active || s.children?.some((c) => c.id === active))?.id;
  const chips = useRef<HTMLUListElement>(null);

  // On a phone, the chip of the section being read slides into view.
  useEffect(() => {
    const bar = chips.current;
    const chip = bar?.querySelector<HTMLElement>(`[data-section="${activeSection}"]`);
    if (bar && chip) bar.scrollTo({ left: chip.offsetLeft - 16, behavior: "smooth" });
  }, [activeSection]);

  return (
    <>
      {/* Phone and tablet: chips under the header, scrolling sideways. */}
      <nav aria-label="Sections de l'Espace Pro" className="sticky top-16 z-30 -mx-4 mb-2 border-b border-line bg-surface/90 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
        <ul ref={chips} className="no-scrollbar relative flex gap-2 overflow-x-auto">
          {sections.map((s) => {
            const Icon = ICONS[s.id] ?? Link2;
            const on = activeSection === s.id;
            return (
              <li key={s.id} data-section={s.id} className="shrink-0">
                <a href={`#${s.id}`} onClick={(e) => glide(e, s.id)} aria-current={on ? "true" : undefined} className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${on ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line"}`}>
                  <Icon className="h-4 w-4" />
                  {s.label}
                  {s.count !== undefined && <span className={`rounded-full px-1.5 text-xs tabular-nums ${on ? "bg-white/20" : "bg-surface"}`}>{s.count}</span>}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Large screens: a floating card beside the page. */}
      <nav aria-label="Sections de l'Espace Pro" className="hidden lg:block">
        <div className="card sticky top-24 grid max-h-[calc(100vh-7rem)] gap-1 overflow-y-auto p-3">
          <p className="px-2 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-muted">Espace Pro</p>
          {sections.map((s) => {
            const Icon = ICONS[s.id] ?? Link2;
            const on = activeSection === s.id;
            return (
              <div key={s.id}>
                <a href={`#${s.id}`} onClick={(e) => glide(e, s.id)} aria-current={on ? "true" : undefined} className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-semibold transition-colors ${on ? "bg-ink text-white" : "text-ink hover:bg-surface"}`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate">{s.label}</span>
                  {s.count !== undefined && <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${on ? "bg-white/20" : "bg-surface text-muted"}`}>{s.count}</span>}
                </a>
                {!!s.children?.length && (
                  <ul className="ml-[1.1rem] mt-1 grid gap-0.5 border-l border-line pl-2.5">
                    {s.children.map((c) => (
                      <li key={c.id}>
                        <a href={`#${c.id}`} onClick={(e) => glide(e, c.id)} className={`block truncate rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${active === c.id ? "bg-brand-soft text-brand-deep" : "text-muted hover:bg-surface hover:text-ink"} ${c.off ? "line-through decoration-ink/30" : ""}`}>
                          {c.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {canCreate && (
            <Link href="/pro/creer" className="btn btn-primary mt-2 w-full py-2.5 text-sm">
              <Plus className="h-4 w-4" />
              Créer mon Wrap
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
