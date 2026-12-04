"use client";

import { useSyncExternalStore } from "react";

function watchScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

/**
 * The bar of the site header. Transparent while the page is at its top, so
 * whatever is behind it shows through; once the page scrolls under it, a
 * frosted background keeps the menu readable.
 */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const scrolled = useSyncExternalStore(
    watchScroll,
    () => window.scrollY > 8,
    () => false,
  );
  return <header className={`sticky top-0 z-40 transition-[background-color,box-shadow] duration-200 ${scrolled ? "bg-white/80 shadow-[0_1px_0_var(--color-line)] backdrop-blur-md" : "bg-transparent"}`}>{children}</header>;
}
