import type { Wrap } from "./types";

/*
 * A credit opens one wrap: the one made from this data. The server only ever
 * gets a wrap's id, and ids live on the device, so an id alone could be pasted
 * onto another wrap to open it for free. The fingerprint is a digest of what
 * the wrap was made from (its numbers, people, chart series and facts), none
 * of which change after it is made: editing slides keeps it. The server keeps
 * it with the credit, and a wrap whose digest differs is not the one paid for.
 */

type Source = Pick<Wrap, "type" | "stats" | "people" | "data" | "facts">;

/** JSON with keys in order: the same data gives the same text, here and once stored in Postgres (jsonb sorts keys). */
function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map((item) => (item === undefined ? "null" : canonical(item))).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
}

export async function fingerprint(wrap: Source): Promise<string> {
  const source = { type: wrap.type, stats: wrap.stats ?? null, people: wrap.people ?? [], data: wrap.data ?? {}, facts: wrap.facts ?? [] };
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(source)));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const FINGERPRINT = /^[0-9a-f]{64}$/;
