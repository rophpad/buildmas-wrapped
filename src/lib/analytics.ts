"use client";

import { track as vercelTrack } from "@vercel/analytics";

type EventName =
  | "type_selected"
  | "upload_started"
  | "parse_succeeded"
  | "parse_failed"
  | "wrap_generated"
  | "editor_opened"
  | "paywall_shown"
  | "checkout_started"
  | "payment_succeeded"
  | "wrap_opened"
  | "export_unlocked"
  | "export_done"
  | "share_link_created"
  | "visit_from_share"
  | "visit_from_watermark";

/** Custom events, no personal data. */
export function track(event: EventName, props?: Record<string, string | number | boolean>) {
  try {
    vercelTrack(event, props);
  } catch {
    // Analytics must never break the app.
  }
}
