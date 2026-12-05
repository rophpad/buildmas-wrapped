import { needsOpening } from "@/lib/pricing";
import { fingerprint } from "./fingerprint";
import { saveLocalWrap } from "./local-store";
import type { Wrap } from "./types";

/**
 * Keeps a wrap that has just been made, on this device. When the account
 * signed in on this browser has a credit, it is spent on the wrap now, so
 * every slide shows. Without an account or without credits nothing is spent:
 * the wrap opens with its first slides, and can be completed later.
 */
export async function saveNewWrap(wrap: Wrap) {
  await saveLocalWrap(wrap);
  if (!needsOpening(wrap.slides.length)) return;
  try {
    // Only the wrap's id and the digest of its data are sent.
    await fetch(`/api/wraps/${wrap.id}/open`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fingerprint: await fingerprint(wrap) }) });
  } catch {
    // Offline: the wrap is on the device, the credit can be spent from the editor.
  }
}
