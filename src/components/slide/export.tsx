"use client";

import { zipSync } from "fflate";
import type Konva from "konva";
import { createRoot } from "react-dom/client";
import { CANVAS_W, type Slide, type Wrap } from "@/lib/wrap/types";
import { assetsSettled, ensureFonts, loadImage } from "./assets";
import SlideStage, { type WatermarkMode } from "./SlideStage";

const RENDER_W = 360;

/** Renders one slide offscreen at full size (1080 × 1920) and returns a PNG. */
export async function renderSlidePng(wrap: Wrap, slide: Slide, watermark: WatermarkMode): Promise<Blob> {
  await ensureFonts();
  const urls = [
    ...slide.elements.flatMap((e) => (e.kind === "image" ? [e.url] : [])),
    ...(slide.background.imageUrl ? [slide.background.imageUrl] : []),
  ];
  await Promise.all(urls.map((u) => loadImage(u).catch(() => null)));

  const container = document.createElement("div");
  container.style.cssText = "position:fixed;left:-10000px;top:0;pointer-events:none;";
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    const stage = await new Promise<Konva.Stage>((resolve, reject) => {
      let stageNode: Konva.Stage | null = null;
      const timeout = setTimeout(() => reject(new Error("Rendu trop long")), 10_000);
      root.render(
        <SlideStage
          wrap={wrap}
          slide={slide}
          width={RENDER_W}
          watermark={watermark}
          stageRef={(node) => {
            stageNode = node;
          }}
          onReady={() => {
            clearTimeout(timeout);
            if (stageNode) resolve(stageNode);
            else reject(new Error("Rendu impossible"));
          }}
        />,
      );
    });
    // Emojis are fetched once the slide asks for them: wait, then let it redraw.
    await assetsSettled();
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      setTimeout(resolve, 200);
    });
    stage.draw();
    const blob = await new Promise<Blob>((resolve, reject) =>
      stage.toBlob({ pixelRatio: CANVAS_W / RENDER_W, mimeType: "image/png", callback: (b) => (b ? resolve(b) : reject(new Error("Export impossible"))) }),
    );
    return blob;
  } finally {
    root.unmount();
    container.remove();
  }
}

function slug(text: string) {
  return (
    text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, 40) || "wrap"
  );
}

export type ExportProgress = (done: number, total: number) => void;

export async function renderSlides(wrap: Wrap, slides: Slide[], watermark: WatermarkMode, onProgress?: ExportProgress) {
  const files: { name: string; blob: Blob }[] = [];
  for (let i = 0; i < slides.length; i++) {
    onProgress?.(i, slides.length);
    const blob = await renderSlidePng(wrap, slides[i], watermark);
    files.push({ name: `${slug(wrap.title)}-${String(i + 1).padStart(2, "0")}.png`, blob });
  }
  onProgress?.(slides.length, slides.length);
  return files;
}

export async function zipFiles(files: { name: string; blob: Blob }[]) {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of files) entries[f.name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
  return new Blob([zipSync(entries) as BlobPart], { type: "application/zip" });
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Shares images or a video with the Web Share API (WhatsApp, Instagram…). Returns false if unsupported. */
export async function shareFiles(files: { name: string; blob: Blob }[], title: string) {
  const asFiles = files.map((f) => new File([f.blob], f.name, { type: f.blob.type || "image/png" }));
  if (typeof navigator === "undefined" || !navigator.canShare?.({ files: asFiles })) return false;
  try {
    await navigator.share({ files: asFiles, title });
    return true;
  } catch (error) {
    // The user closed the share sheet: not an error.
    if (error instanceof DOMException && error.name === "AbortError") return true;
    throw error;
  }
}

export { slug as fileSlug };
