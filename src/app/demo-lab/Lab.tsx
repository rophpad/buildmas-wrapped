"use client";

import { useState } from "react";
import { renderSlidePng } from "@/components/slide/export";
import { renderVideo, videoSeconds } from "@/components/slide/video";
import { soundtrack, trackLoop } from "@/lib/video/music";
import type { Wrap } from "@/lib/wrap/types";
import { DEMOS } from "./demos";

async function save(path: string, body: Blob | string) {
  const response = await fetch(`/api/demo-lab?path=${encodeURIComponent(path)}`, { method: "POST", body });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
}

/** All the slides side by side, small: a quick way to see a whole wrap. */
async function contactSheet(blobs: Blob[], columns: number, thumbW: number) {
  const thumbH = Math.round((thumbW * 16) / 9);
  const gap = 16;
  const rows = Math.ceil(blobs.length / columns);
  const canvas = document.createElement("canvas");
  canvas.width = columns * thumbW + (columns + 1) * gap;
  canvas.height = rows * thumbH + (rows + 1) * gap;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#151334";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  for (let i = 0; i < blobs.length; i++) {
    const bitmap = await createImageBitmap(blobs[i]);
    const x = gap + (i % columns) * (thumbW + gap);
    const y = gap + Math.floor(i / columns) * (thumbH + gap);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, thumbW, thumbH, 14);
    ctx.clip();
    ctx.drawImage(bitmap, x, y, thumbW, thumbH);
    ctx.restore();
    bitmap.close();
  }
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("sheet"))), "image/png"));
}

/** Renders every visible slide of a wrap, full size, and writes it under marketing/demos/<id>/. */
async function exportWrap(id: string, wrap: Wrap, log: (line: string) => void) {
  const slides = wrap.slides.filter((slide) => !slide.hidden);
  await save(`${id}/wrap.json`, JSON.stringify(wrap));
  const blobs: Blob[] = [];
  for (let i = 0; i < slides.length; i++) {
    const blob = await renderSlidePng(wrap, slides[i], "credit");
    blobs.push(blob);
    await save(`${id}/${String(i + 1).padStart(2, "0")}.png`, blob);
    log(`${id} ${i + 1}/${slides.length}`);
  }
  await save(`${id}/apercu.png`, await contactSheet(blobs, Math.min(6, blobs.length), 300));
  return slides.length;
}

/** The free track that fits each kind of wrap. */
const MUSIC: Record<string, string> = {
  couple: "souvenirs",
  groupe: "fete",
  "github-solo": "lofi",
  "github-ia": "lofi",
  "github-duel": "elan",
  "github-depot": "elan",
  "vibe-coder": "lofi",
  basketteur: "fete",
  "mon-annee": "soleil",
  "sur-mesure": "elan",
  entreprise: "soleil",
  "notre-annee": "douceur",
  organisation: "soleil",
  "ia-2019-2027": "elan",
};

/** An MP4 of the whole wrap, with music, written to marketing/demos/<id>/video.mp4. */
async function exportVideo(id: string, wrap: Wrap, log: (line: string) => void) {
  const slides = wrap.slides.filter((slide) => !slide.hidden);
  const music = await soundtrack(await trackLoop(MUSIC[id] ?? "elan"), videoSeconds(slides));
  let last = -1;
  const video = await renderVideo(wrap, slides, "credit", music, (fraction) => {
    const pct = Math.floor(fraction * 10) * 10;
    if (pct !== last) log(`${id} video ${pct}%`);
    last = pct;
  });
  await save(`${id}/video.mp4`, video.blob);
  return `${video.width}x${video.height}, ${(video.blob.size / 1e6).toFixed(1)} Mo, ${Math.round(videoSeconds(slides))} s${video.sound ? "" : ", sans son"}`;
}

/** One cover per type of wrap, with its name: the picture to show what exists. */
const TYPES: [string, string][] = [
  ["couple", "Couple · WhatsApp"],
  ["groupe", "Groupe · WhatsApp"],
  ["github-solo", "GitHub · Mon année"],
  ["github-ia", "GitHub · Moi & l'IA"],
  ["github-duel", "GitHub · Duel"],
  ["github-depot", "GitHub · Dépôt d'équipe"],
  ["basketteur", "Basketteur"],
  ["vibe-coder", "Mon année de vibe coding"],
  ["mon-annee", "Mon année à moi"],
  ["sur-mesure", "Sur mesure"],
  ["entreprise", "Mon entreprise"],
  ["notre-annee", "Notre 2026"],
  ["organisation", "Mon organisation"],
];

async function overview(log: (line: string) => void) {
  const columns = 5;
  const thumbW = 360;
  const thumbH = Math.round((thumbW * 16) / 9);
  const gap = 28;
  const label = 70;
  const rows = Math.ceil(TYPES.length / columns);
  const canvas = document.createElement("canvas");
  canvas.width = columns * thumbW + (columns + 1) * gap;
  canvas.height = rows * (thumbH + label) + (rows + 1) * gap;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#151334";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  for (let i = 0; i < TYPES.length; i++) {
    const [id, name] = TYPES[i];
    const wrap = (await fetch(`/api/demo-lab?path=${id}/wrap.json`).then((r) => r.json())) as Wrap;
    const bitmap = await createImageBitmap(await renderSlidePng(wrap, wrap.slides.filter((slide) => !slide.hidden)[0], "credit"));
    const x = gap + (i % columns) * (thumbW + gap);
    const y = gap + Math.floor(i / columns) * (thumbH + label + gap);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, thumbW, thumbH, 22);
    ctx.clip();
    ctx.drawImage(bitmap, x, y, thumbW, thumbH);
    ctx.restore();
    bitmap.close();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 26px 'Bricolage Grotesque', 'DM Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(name, x + thumbW / 2, y + thumbH + 44);
    log(`overview ${i + 1}/${TYPES.length}`);
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("overview"))), "image/png"));
  await save("apercu-general.png", blob);
}

export function Lab() {
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const log = (line: string) => setLines((all) => [...all.slice(-60), line]);

  async function run(ids: string[], what: "images" | "video" = "images") {
    setBusy(true);
    for (const id of ids) {
      const demo = DEMOS.find((d) => d.id === id);
      if (!demo) continue;
      try {
        log(`${id}: building`);
        // A video is made from the wrap saved with its images, so both show the same thing.
        const saved = what === "video" ? await fetch(`/api/demo-lab?path=${id}/wrap.json`).then((r) => (r.ok ? (r.json() as Promise<Wrap>) : null)) : null;
        const wrap = saved ?? (await demo.build(log));
        if (what === "video") log(`DONE ${id} video: ${await exportVideo(id, wrap, log)}`);
        else log(`DONE ${id} (${await exportWrap(id, wrap, log)} slides)`);
      } catch (error) {
        log(`FAILED ${id}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    setBusy(false);
    log("FINISHED");
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="display text-3xl">Demo lab</h1>
      <p className="mt-1 text-sm text-muted">Builds example wraps and writes their slides to marketing/demos/.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} className="btn btn-primary" onClick={() => void run(DEMOS.map((d) => d.id))}>
          Tout générer
        </button>
        <button
          type="button"
          disabled={busy}
          className="btn"
          data-overview
          onClick={async () => {
            setBusy(true);
            try {
              await overview(log);
              log("DONE overview");
            } catch (error) {
              log(`FAILED overview: ${error instanceof Error ? error.message : String(error)}`);
            }
            setBusy(false);
          }}
        >
          Planche générale
        </button>
        <button type="button" disabled={busy} className="btn" onClick={() => void run(DEMOS.map((d) => d.id), "video")}>
          Toutes les vidéos
        </button>
        {DEMOS.map((demo) => (
          <span key={demo.id} className="inline-flex gap-1">
            <button type="button" disabled={busy} className="btn" data-demo={demo.id} onClick={() => void run([demo.id])}>
              {demo.id}
            </button>
            <button type="button" disabled={busy} className="btn" data-video={demo.id} onClick={() => void run([demo.id], "video")}>
              mp4
            </button>
          </span>
        ))}
      </div>
      <pre id="lab-log" className="mt-4 max-h-[60vh] overflow-auto rounded-xl bg-surface p-3 text-xs">
        {lines.join("\n")}
      </pre>
    </main>
  );
}
