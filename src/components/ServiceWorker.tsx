"use client";

import { useEffect } from "react";

/** Registers public/sw.js, which receives chat files shared from WhatsApp to the installed app. */
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
