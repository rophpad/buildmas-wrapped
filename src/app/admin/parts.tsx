import type { LucideIcon } from "lucide-react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { formatNumber } from "@/lib/format";
import { PAGE_SIZE, type DayPoint } from "@/lib/server/admin";
import { btn, card, input } from "./styles";

/* The pieces the admin pages are made of: headers, figures, panels, tables. */

export function PageHeader({ title, description, actions, back }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
          <ChevronLeft className="h-4 w-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Loading() {
  return (
    <div className="grid gap-4">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-admin-line/70" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-admin-line/50" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl bg-admin-line/40" />
    </div>
  );
}

const ICON_TONES = { brand: "bg-brand-soft text-brand-deep", mint: "bg-mint/15 text-emerald-700", violet: "bg-violet/15 text-violet-700", sky: "bg-sky/15 text-sky-700", sun: "bg-sun/25 text-amber-800", ink: "bg-ink/5 text-ink" };

export function Stat({ label, value, detail, href, icon: Icon, tone = "ink" }: { label: string; value: string | number; detail?: React.ReactNode; href?: string; icon?: LucideIcon; tone?: keyof typeof ICON_TONES }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon && (
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${ICON_TONES[tone]}`}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight">{typeof value === "number" ? formatNumber(value) : value}</p>
      {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
    </>
  );
  return href ? (
    <Link href={href} className={`${card} block p-4 transition-colors hover:border-ink/20`}>
      {body}
    </Link>
  ) : (
    <div className={`${card} p-4`}>{body}</div>
  );
}

/** A white panel with an optional title row. `flush`: no padding, for a table inside. */
export function Panel({ title, description, actions, children, flush = false, className = "" }: { title?: string; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={`${card} ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-admin-line px-5 py-3.5">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

/**
 * One measure per day as thin bars from a shared baseline. Hovering or
 * focusing a bar shows its day and value; the total is in the title row.
 */
export function DayBars({ title, points, format = formatNumber }: { title: string; points: DayPoint[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const total = points.reduce((sum, p) => sum + p.value, 0);
  return (
    <figure className={`${card} p-5`}>
      <figcaption>
        <p className="text-sm font-medium text-muted">
          {title} <span className="text-xs font-normal">· 30 jours</span>
        </p>
        <p className="mt-1 whitespace-nowrap text-xl font-bold tabular-nums">{format(total)}</p>
      </figcaption>
      <div className="relative mt-4 flex h-28 items-end gap-[2px] border-b border-admin-line" role="img" aria-label={`${title} : ${format(total)} sur 30 jours`}>
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-admin-line" />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-admin-line" />
        {points.map((p) => (
          <div key={p.day} tabIndex={0} className="group relative flex h-full flex-1 items-end outline-none">
            <div className="w-full rounded-t-[4px] bg-brand/85 group-hover:bg-brand-deep group-focus:bg-brand-deep" style={{ height: p.value ? `${Math.max(3, (p.value / max) * 100)}%` : 0 }} />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white shadow-float group-hover:block group-focus:block">
              {shortDay(p.day)} · <span className="font-semibold tabular-nums">{format(p.value)}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted">
        <span>{shortDay(points[0]?.day ?? "")}</span>
        <span>Aujourd&apos;hui</span>
      </div>
    </figure>
  );
}

function shortDay(day: string) {
  if (!day) return "";
  const [, m, d] = day.split("-");
  return `${d}/${m}`;
}

const BADGES = { plain: "bg-admin-bg text-ink ring-admin-line", good: "bg-emerald-50 text-emerald-700 ring-emerald-200", warn: "bg-amber-50 text-amber-800 ring-amber-200", bad: "bg-red-50 text-red-700 ring-red-200", brand: "bg-brand-soft text-brand-deep ring-brand/30", violet: "bg-violet-50 text-violet-700 ring-violet-200" };

export function Badge({ tone = "plain", children }: { tone?: keyof typeof BADGES; children: React.ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGES[tone]}`}>{children}</span>;
}

/** A table that scrolls sideways when narrow, with a header row. */
export function Table({ head, children, empty, emptyText = "Rien à afficher." }: { head: React.ReactNode[]; children: React.ReactNode; empty?: boolean; emptyText?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-admin-line bg-admin-bg/60 text-xs font-medium text-muted">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-5 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-admin-line">{children}</tbody>
      </table>
      {empty && <p className="px-5 py-12 text-center text-sm text-muted">{emptyText}</p>}
    </div>
  );
}

export const cell = "px-5 py-3 align-middle";
export const row = "transition-colors hover:bg-admin-bg/50";

/** Previous / next page, keeping the other filters of the URL. */
export function Pager({ page, total, params, path }: { page: number; total: number; params: Record<string, string>; path: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (n: number) => `${path}?${new URLSearchParams({ ...params, page: String(n) })}`;
  const from = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(total, page * PAGE_SIZE);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-admin-line px-5 py-3 text-sm text-muted">
      <span>
        {formatNumber(from)}–{formatNumber(to)} sur {formatNumber(total)}
      </span>
      <span className="flex gap-1.5">
        {page > 1 ? (
          <Link href={href(page - 1)} className={btn.row} aria-label="Page précédente">
            <ChevronLeft className="h-3.5 w-3.5" />
            Précédente
          </Link>
        ) : null}
        {page < pages ? (
          <Link href={href(page + 1)} className={btn.row} aria-label="Page suivante">
            Suivante
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </span>
    </div>
  );
}

/** The search and filters above a table: a GET form, so a view can be shared and reloaded. */
export function Toolbar({ q, placeholder, children }: { q: string; placeholder: string; children?: React.ReactNode }) {
  return (
    <form className="flex flex-wrap items-center gap-2 border-b border-admin-line px-5 py-3">
      <label className="relative min-w-56 flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input type="search" name="q" defaultValue={q} placeholder={placeholder} className={`${input} pl-9`} />
      </label>
      {children}
      <button className={btn.secondary}>Filtrer</button>
    </form>
  );
}

/** A label and its value, in a definition list. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
    </div>
  );
}

export function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

const DATE_TIME = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Porto-Novo" });

/** "8 déc. 26, 14:05" (Bénin time). */
export function formatDateTime(date: Date | string) {
  return DATE_TIME.format(new Date(date));
}

/** Statuses of a payment Chariow may still turn into a paid one: worth asking again. */
export const OPEN_STATUSES = ["pending", "initiated", "awaiting_payment", "failed", "abandoned"];

export function paymentTone(status: string) {
  return status === "completed" || status === "manual" ? "good" : status === "failed" || status === "abandoned" ? "bad" : "warn";
}

/** The delta of a credit change, coloured: +5 in green, −3 in ink. */
export function Delta({ value }: { value: number }) {
  return <span className={`font-semibold tabular-nums ${value > 0 ? "text-emerald-700" : value < 0 ? "text-ink" : "text-muted"}`}>{value > 0 ? `+${value}` : value}</span>;
}
