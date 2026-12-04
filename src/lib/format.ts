/** French number formatting with plain spaces (canvas fonts may lack U+202F). */
export function formatNumber(n: number) {
  return Math.round(n).toLocaleString("fr-FR").replace(/[\s  ]/g, " ");
}

export function formatDuration(ms: number | null) {
  if (ms === null) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  return rest ? `${h} h ${String(rest).padStart(2, "0")}` : `${h} h`;
}

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const MONTH_INITIALS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** "2026-03" → "mars" */
export function monthName(key: string) {
  return MONTHS[Number(key.slice(5, 7)) - 1] ?? key;
}

/** "2026-03-14" → "14 mars" */
export function dayName(key: string) {
  const [, m, d] = key.split("-").map(Number);
  return `${d === 1 ? "1er" : d} ${MONTHS[m - 1]}`;
}

export function hourLabel(h: number) {
  return `${h} h`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + ".")
    .join(" ");
}

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Porto-Novo" });

/** "3 janvier 2027" (Bénin time, so the server and the browser print the same day). */
export function formatDay(date: Date | string) {
  return DAY.format(new Date(date));
}

export function formatPrice(fcfa: number) {
  return `${formatNumber(fcfa)} FCFA`;
}
