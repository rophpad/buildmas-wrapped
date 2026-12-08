/*
 * The admin dashboard's own look: denser than the public site, square-ish
 * controls, neutral grey background, the brand's ink and coral as accents.
 * Plain class strings, so server and client components share them.
 */

const base = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export const btn = {
  primary: `${base} h-9 bg-ink px-3.5 text-sm text-white hover:bg-[#2a2759]`,
  brand: `${base} h-9 bg-brand px-3.5 text-sm text-white hover:bg-brand-dark`,
  secondary: `${base} h-9 border border-admin-line bg-white px-3.5 text-sm text-ink hover:bg-admin-bg`,
  danger: `${base} h-9 bg-red-600 px-3.5 text-sm text-white hover:bg-red-700`,
  dangerSoft: `${base} h-9 border border-red-200 bg-white px-3.5 text-sm text-red-700 hover:bg-red-50`,
  /** Small actions in a table row. */
  row: `${base} h-7 px-2.5 text-xs text-ink hover:bg-admin-bg border border-admin-line bg-white`,
  rowPrimary: `${base} h-7 px-2.5 text-xs bg-ink text-white hover:bg-[#2a2759]`,
  rowDanger: `${base} h-7 px-2.5 text-xs text-red-700 hover:bg-red-50 border border-admin-line bg-white`,
};

export const input = "h-9 w-full rounded-lg border border-admin-line bg-white px-3 text-sm text-ink outline-none transition-shadow placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/20";

export const label = "grid gap-1.5 text-sm font-medium text-ink";

export const card = "rounded-xl border border-admin-line bg-white shadow-[0_1px_2px_rgb(21_19_52/0.04)]";
