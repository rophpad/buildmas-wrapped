"use client";

import type { VideoCodec } from "mediabunny";
import { CANVAS_H, CANVAS_W, type Slide, type Wrap } from "@/lib/wrap/types";
import { renderSlidePng } from "./export";
import type { WatermarkMode } from "./SlideStage";

const FPS = 30;
/** Seconds of cross-fade between two slides. */
const FADE = 0.4;
/** Each slide slowly grows by this share while it is on screen. */
const ZOOM = 0.04;

const SIZES = [
  { width: CANVAS_W, height: CANVAS_H, bitrate: 2_500_000 },
  { width: 720, height: 1280, bitrate: 1_600_000 },
];

const UNSUPPORTED = "La vidéo n'est pas disponible sur ce navigateur. Essayez avec Chrome ou Safari à jour.";

export function slideSeconds(slide: Slide) {
  return Math.min(10, Math.max(1.5, (slide.durationMs || 4000) / 1000));
}

export function videoSeconds(slides: Slide[]) {
  return slides.reduce((sum, slide) => sum + slideSeconds(slide), 0);
}

/** The browser can encode video (WebCodecs). */
export function canMakeVideo() {
  return typeof VideoEncoder !== "undefined";
}

export type VideoResult = { blob: Blob; width: number; height: number; sound: boolean };

let aacRegistered = false;

/**
 * Builds an MP4 of the slides in the browser: each slide stays for its own
 * duration, with a slow zoom and a cross-fade to the next one. `music` must
 * already last as long as the video (see `soundtrack`).
 */
export async function renderVideo(
  wrap: Wrap,
  slides: Slide[],
  watermark: WatermarkMode,
  music: AudioBuffer | null,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<VideoResult> {
  if (!canMakeVideo() || slides.length === 0) throw new Error(UNSUPPORTED);
  const { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeAudio, canEncodeVideo, getFirstEncodableVideoCodec } = await import("mediabunny");

  const format = new Mp4OutputFormat({ fastStart: "in-memory" });

  // H.264 plays everywhere (WhatsApp, Instagram): take it at the largest size the device encodes.
  let picked: { codec: VideoCodec; size: (typeof SIZES)[number] } | null = null;
  for (const size of SIZES) {
    if (await canEncodeVideo("avc", { width: size.width, height: size.height, quality: new Quality({ bitrate: size.bitrate }) })) {
      picked = { codec: "avc", size };
      break;
    }
  }
  if (!picked) {
    for (const size of SIZES) {
      const codec = await getFirstEncodableVideoCodec(format.getSupportedVideoCodecs(), { width: size.width, height: size.height });
      if (codec) {
        picked = { codec, size };
        break;
      }
    }
  }
  if (!picked) throw new Error(UNSUPPORTED);
  const { width, height, bitrate } = picked.size;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error(UNSUPPORTED);
  ctx.imageSmoothingQuality = "high";

  const target = new BufferTarget();
  const output = new Output({ format, target });
  const video = new CanvasSource(canvas, { codec: picked.codec, quality: new Quality({ bitrate }), keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: FPS });

  let audio: InstanceType<typeof AudioBufferSource> | null = null;
  if (music) {
    const shape = { numberOfChannels: music.numberOfChannels, sampleRate: music.sampleRate };
    let aac = await canEncodeAudio("aac", shape);
    if (!aac) {
      // Older Safari and Firefox cannot encode AAC themselves: load an encoder for them.
      try {
        if (!aacRegistered) {
          const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
          registerAacEncoder();
          aacRegistered = true;
        }
        aac = await canEncodeAudio("aac", shape);
      } catch {
        aac = false;
      }
    }
    if (aac) {
      audio = new AudioBufferSource({ codec: "aac", quality: new Quality({ bitrate: 128_000 }) });
      output.addAudioTrack(audio);
    }
  }

  const durations = slides.map(slideSeconds);
  const total = durations.reduce((a, b) => a + b, 0);
  const frames = Math.round(total * FPS);
  const bitmap = async (index: number) => createImageBitmap(await renderSlidePng(wrap, slides[index], watermark));
  const paint = (image: ImageBitmap, progress: number, alpha: number) => {
    const scale = 1 + ZOOM * Math.min(1, Math.max(0, progress));
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, (width - width * scale) / 2, (height - height * scale) / 2, width * scale, height * scale);
  };

  let current: ImageBitmap | null = null;
  let next: ImageBitmap | null = null;
  let audioDone: Promise<void> = Promise.resolve();
  try {
    onProgress(0);
    current = await bitmap(0);
    await output.start();
    if (audio && music) {
      const source = audio;
      // Not awaited here: the sound is queued whole and written alongside the frames.
      audioDone = source.add(music).then(() => source.close());
      audioDone.catch(() => undefined);
    }

    let index = 0;
    let start = 0;
    for (let frame = 0; frame < frames; frame++) {
      if (signal?.aborted) throw new DOMException("Export annulé", "AbortError");
      const time = frame / FPS;
      while (index < slides.length - 1 && time >= start + durations[index]) {
        start += durations[index];
        index += 1;
        current.close();
        current = next ?? (await bitmap(index));
        next = null;
      }
      const local = time - start;
      const left = durations[index] - local;
      paint(current, (local + FADE) / (durations[index] + FADE), 1);
      if (index < slides.length - 1 && left < FADE) {
        next ??= await bitmap(index + 1);
        const x = 1 - left / FADE;
        paint(next, (FADE - left) / (durations[index + 1] + FADE), x * x * (3 - 2 * x));
      }
      await video.add(time, 1 / FPS);
      if (frame % 6 === 0) onProgress(frame / frames);
    }
    video.close();
    await audioDone;
    await output.finalize();
    onProgress(1);
    if (!target.buffer) throw new Error("La vidéo n'a pas pu être créée. Réessayez.");
    return { blob: new Blob([target.buffer], { type: "video/mp4" }), width, height, sound: !!audio };
  } catch (error) {
    if (output.state === "started") await output.cancel().catch(() => undefined);
    throw error;
  } finally {
    current?.close();
    next?.close();
  }
}
