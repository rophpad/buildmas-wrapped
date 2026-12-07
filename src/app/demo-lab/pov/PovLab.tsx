"use client";

import { useState } from "react";
import { ensureFonts } from "@/components/slide/assets";
import { H, type Pov, renderCover, renderPov, W } from "./engine";
import { POVS } from "./scripts";

async function save(path: string, body: Blob) {
  const response = await fetch(`/api/demo-lab?root=content&path=${encodeURIComponent(path)}`, { method: "POST", body });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
}

/** Frames taken through the video, side by side: the storyboard. */
async function storyboard(pov: Pov) {
  await ensureFonts();
  const times = pov.scenes.flatMap((scene) => {
    const length = scene.to - scene.from;
    return length > 2.3 ? [scene.from + length * 0.35, scene.from + length * 0.9] : [scene.from + length * 0.75];
  });
  const thumbW = 300;
  const thumbH = (thumbW * H) / W;
  const gap = 16;
  const columns = Math.min(5, times.length);
  const rows = Math.ceil(times.length / columns);
  const sheet = document.createElement("canvas");
  sheet.width = columns * thumbW + (columns + 1) * gap;
  sheet.height = rows * (thumbH + 44) + (rows + 1) * gap;
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = "#151334";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  for (let i = 0; i < times.length; i++) {
    const frame = await createImageBitmap(await renderCover({ ...pov, coverAt: times[i] }));
    const x = gap + (i % columns) * (thumbW + gap);
    const y = gap + Math.floor(i / columns) * (thumbH + 44 + gap);
    ctx.drawImage(frame, x, y, thumbW, thumbH);
    frame.close();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${times[i].toFixed(1)} s`, x + thumbW / 2, y + thumbH + 32);
  }
  return new Promise<Blob>((resolve, reject) => sheet.toBlob((b) => (b ? resolve(b) : reject(new Error("storyboard"))), "image/png"));
}

export function PovLab() {
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const log = (line: string) => setLines((all) => [...all.slice(-40), line]);

  async function run(ids: string[], what: "preview" | "video") {
    setBusy(true);
    for (const id of ids) {
      const script = POVS.find((p) => p.id === id)!;
      try {
        log(`${id}: préparation`);
        const pov = await script.build();
        await save(`pov/${id}/couverture.png`, await renderCover(pov));
        await save(`pov/${id}/storyboard.png`, await storyboard(pov));
        if (what === "video") {
          let last = -1;
          const video = await renderPov(pov, (f) => {
            const pct = Math.floor(f * 4) * 25;
            if (pct !== last) log(`${id} vidéo ${pct}%`);
            last = pct;
          });
          await save(`pov/${id}/${id}.mp4`, video);
          log(`DONE ${id} (${(video.size / 1e6).toFixed(1)} Mo, ${pov.duration} s)`);
        } else log(`DONE ${id} preview`);
      } catch (error) {
        log(`FAILED ${id}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    setBusy(false);
    log("FINISHED");
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="display text-3xl">POV</h1>
      <p className="mt-1 text-sm text-muted">Vidéos POV écrites dans content/pov/.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} className="btn btn-primary" data-all-video onClick={() => void run(POVS.map((p) => p.id), "video")}>
          Toutes les vidéos
        </button>
        <button type="button" disabled={busy} className="btn" data-all-preview onClick={() => void run(POVS.map((p) => p.id), "preview")}>
          Storyboards
        </button>
      </div>
      <pre id="lab-log" className="mt-4 max-h-[60vh] overflow-auto rounded-xl bg-surface p-3 text-xs">
        {lines.join("\n")}
      </pre>
    </main>
  );
}
