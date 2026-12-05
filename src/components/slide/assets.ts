"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { emojiFiles } from "@/lib/emoji";
import { FONTS } from "@/lib/wrap/themes";
import type { FontKey } from "@/lib/wrap/types";

/* ---------------- Fonts ---------------- */

const EMOJI_FALLBACK = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';

/** The real CSS family of a next/font font, read from its CSS variable. */
export function fontFamily(key: FontKey) {
  const font = FONTS[key];
  let family = "";
  if (typeof document !== "undefined") {
    family = getComputedStyle(document.documentElement).getPropertyValue(font.cssVar).trim();
  }
  return `${family || font.fallback}, ${EMOJI_FALLBACK}`;
}

let fontsVersion = 0;
const fontListeners = new Set<() => void>();
let fontsPromise: Promise<void> | null = null;

/** Loads every slide font once; canvases redraw when they arrive. */
export function ensureFonts() {
  if (fontsPromise || typeof document === "undefined") return fontsPromise ?? Promise.resolve();
  fontsPromise = Promise.all(
    (Object.keys(FONTS) as FontKey[]).flatMap((key) =>
      [...new Set([FONTS[key].heavy, FONTS[key].regular])].map((weight) =>
        document.fonts.load(`${weight} 80px ${fontFamily(key)}`, "AÉé1").catch(() => undefined),
      ),
    ),
  ).then(() => {
    fontsVersion++;
    fontListeners.forEach((l) => l());
  });
  return fontsPromise;
}

/** Changes when fonts finish loading: use it as a React key to re-measure text. */
export function useFontsVersion() {
  useEffect(() => {
    void ensureFonts();
  }, []);
  return useSyncExternalStore(
    (listener) => {
      fontListeners.add(listener);
      return () => fontListeners.delete(listener);
    },
    () => fontsVersion,
    () => 0,
  );
}

/* ---------------- Images ---------------- */

const cache = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = cache.get(url);
  if (cached) return Promise.resolve(cached);
  const inflight = pending.get(url);
  if (inflight) return inflight;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      cache.set(url, img);
      pending.delete(url);
      resolve(img);
    };
    img.onerror = () => {
      pending.delete(url);
      reject(new Error(`Image introuvable : ${url.slice(0, 60)}`));
    };
    img.src = url;
  });
  pending.set(url, promise);
  return promise;
}

export function useImage(url: string | undefined) {
  const [image, setImage] = useState<HTMLImageElement | null>(() => (url ? (cache.get(url) ?? null) : null));
  useEffect(() => {
    if (!url) return;
    let alive = true;
    loadImage(url)
      .then((img) => alive && setImage(img))
      .catch(() => alive && setImage(null));
    return () => {
      alive = false;
    };
  }, [url]);
  // No url, no image: a photo that was removed must not stay on screen.
  if (!url) return null;
  return cache.get(url) ?? image;
}

/* ---------------- Emojis ---------------- */

/** Vector drawings by emoji; null for an emoji the set does not have. */
const emojis = new Map<string, HTMLImageElement | null>();
const emojiLoads = new Map<string, Promise<HTMLImageElement | null>>();

/*
 * The files have no size of their own. Some browsers draw a vector image at
 * its own size and then stretch it: give it more pixels than a slide ever asks.
 */
const EMOJI_PX = 640;

function emojiImage(svg: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Emoji illisible"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace("<svg ", `<svg width="${EMOJI_PX}" height="${EMOJI_PX}" `))}`;
  });
}

/** The vector drawing of an emoji, or null when the set does not have it. */
export function loadEmoji(emoji: string): Promise<HTMLImageElement | null> {
  if (emojis.has(emoji)) return Promise.resolve(emojis.get(emoji) ?? null);
  const inflight = emojiLoads.get(emoji);
  if (inflight) return inflight;
  const promise = (async () => {
    for (const file of emojiFiles(emoji)) {
      const response = await fetch(`/emoji/${file}.svg`);
      if (!response.ok) continue;
      const svg = await response.text();
      if (svg.startsWith("<svg ")) return emojiImage(svg);
    }
    return null;
  })()
    .then((image) => {
      emojis.set(emoji, image);
      return image;
    })
    // Offline: the device's emoji for now, and another try next time.
    .catch(() => null)
    .finally(() => emojiLoads.delete(emoji));
  emojiLoads.set(emoji, promise);
  return promise;
}

/**
 * The vector drawing of an emoji: undefined while it loads, null when it has
 * to be drawn with the device's own emoji font.
 */
export function useEmoji(emoji: string) {
  const [failed, setFailed] = useState(false);
  const [, redraw] = useState(0);
  useEffect(() => {
    if (emojis.has(emoji)) return;
    let alive = true;
    void loadEmoji(emoji).then((image) => {
      if (!alive) return;
      if (!image) setFailed(true);
      redraw((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, [emoji]);
  const image = emojis.get(emoji);
  return image === undefined && failed ? null : image;
}

/** Resolves once every photo and emoji asked for so far has arrived or failed. */
export async function assetsSettled() {
  while (pending.size || emojiLoads.size) await Promise.allSettled([...pending.values(), ...emojiLoads.values()]);
}
