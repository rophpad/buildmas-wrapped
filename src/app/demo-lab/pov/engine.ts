"use client";

import { ensureFonts, fontFamily } from "@/components/slide/assets";
import { soundtrack, trackLoop } from "@/lib/video/music";

/*
 * Short "POV" videos for social networks: a hook, a phone scene, the wrap's
 * slides as the punchline, an end card. Drawn frame by frame on a canvas and
 * encoded to MP4 in the browser, like the app's own video export.
 */

export const W = 1080;
export const H = 1920;
const FPS = 30;

export const CORAL = "#FF5C39";
export const INK = "#151334";
export const CREAM = "#FFF6EE";

export type Ctx = CanvasRenderingContext2D;
export type Scene = { from: number; to: number; draw: (ctx: Ctx, t: number, length: number) => void; cut?: boolean };
export type Pov = { duration: number; music: string; coverAt: number; scenes: Scene[] };

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const easeOut = (x: number) => 1 - (1 - clamp(x)) ** 3;
export const back = (x: number) => {
  const t = clamp(x);
  const c = 1.9;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};

export const display = (size: number, weight = 800) => `${weight} ${size}px ${fontFamily("bricolage")}`;
export const body = (size: number, weight = 500) => `${weight} ${size}px ${fontFamily("onest")}`;

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Splits a text into lines no wider than `max`, with the current font. */
export function wrapLines(ctx: Ctx, text: string, max: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > max && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Scales and moves what `draw` paints around a point. */
function around(ctx: Ctx, cx: number, cy: number, scale: number, rotate: number, draw: () => void) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotate);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  draw();
  ctx.restore();
}

function cover(ctx: Ctx, image: CanvasImageSource & { width: number; height: number }) {
  const scale = Math.max(W / image.width, H / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
}

/** The WrapCraft mark: two stories stacked at 45°. */
export function mark(ctx: Ctx, x: number, y: number, size: number, back = CREAM, front = CORAL) {
  const unit = size / 95;
  const cards = [
    { dx: 0, dy: 0, fill: back, bar: CORAL },
    { dx: 33, dy: 7, fill: front, bar: "#FFFFFF" },
  ];
  for (const card of cards) {
    ctx.save();
    ctx.translate(x + (card.dx + 31) * unit, y + (card.dy + 31) * unit);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = card.fill;
    rr(ctx, -17 * unit, -25.5 * unit, 34 * unit, 51 * unit, 6 * unit);
    ctx.fill();
    ctx.fillStyle = card.bar;
    rr(ctx, -10.9 * unit, -21.4 * unit, 21.8 * unit, 2.6 * unit, 1.3 * unit);
    ctx.fill();
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Scenes                                                               */
/* ------------------------------------------------------------------ */

/** "POV : …" in big letters over a blurred slide; the words come in one by one. */
export function hook(text: string, backdrop: ImageBitmap, tag?: string): Scene["draw"] {
  return (ctx, t) => {
    ctx.save();
    ctx.filter = "blur(36px) saturate(1.2)";
    around(ctx, W / 2, H / 2, 1.15 + 0.03 * t, 0, () => cover(ctx, backdrop));
    ctx.restore();
    ctx.fillStyle = "rgba(21, 19, 52, 0.66)";
    ctx.fillRect(0, 0, W, H);

    // The "POV" pill.
    const pop = back(t / 0.3);
    around(ctx, 160, 640, pop, -0.05, () => {
      ctx.fillStyle = CORAL;
      rr(ctx, 90, 595, 190, 92, 46);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = display(56);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("POV", 185, 643);
    });

    ctx.font = display(96);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const lines = wrapLines(ctx, text, 840);
    let word = 0;
    lines.forEach((line, i) => {
      let x = 90;
      const y = 830 + i * 112;
      for (const piece of line.split(" ")) {
        const appear = clamp((t - 0.25 - word * 0.07) / 0.2);
        ctx.globalAlpha = appear;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(piece, x, y + 24 * (1 - easeOut(appear)));
        x += ctx.measureText(`${piece} `).width;
        word += 1;
      }
    });
    if (tag) {
      ctx.globalAlpha = clamp((t - 0.35 - word * 0.07) / 0.25);
      ctx.font = body(44, 700);
      ctx.fillStyle = CORAL;
      ctx.fillText(tag, 90, 830 + lines.length * 112 + 30);
    }
    ctx.globalAlpha = 1;
  };
}

export type Message = {
  /** Seconds into the scene. */
  at: number;
  side: "in" | "out";
  name?: string;
  nameColor?: string;
  text?: string;
  /** A voice note of this length, instead of a text. */
  voice?: string;
  time: string;
  /** "En train d'écrire…" shown this long before the message. */
  typing?: number;
};

/** A WhatsApp discussion; messages pop in one after the other. */
export function chat(options: { title: string; subtitle: string; avatar: string; avatarColor: string; clock: string; messages: Message[] }): Scene["draw"] {
  return (ctx, t) => {
    ctx.fillStyle = "#EFE7DE";
    ctx.fillRect(0, 0, W, H);
    // A faint pattern, like WhatsApp's wallpaper.
    ctx.fillStyle = "rgba(0, 0, 0, 0.035)";
    for (let y = 300; y < H; y += 120) for (let x = (y / 120) % 2 ? 40 : 100; x < W; x += 120) {
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Status bar and header.
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, 250);
    ctx.fillStyle = "#111B21";
    ctx.font = body(34, 700);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(options.clock, 70, 50);
    ctx.textAlign = "right";
    ctx.fillText("4G  87 %", W - 60, 50);
    ctx.strokeStyle = "#111B21";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(78, 135);
    ctx.lineTo(52, 165);
    ctx.lineTo(78, 195);
    ctx.stroke();
    ctx.fillStyle = options.avatarColor;
    ctx.beginPath();
    ctx.arc(170, 165, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = display(50);
    ctx.textAlign = "center";
    ctx.fillText(options.avatar, 170, 168);
    ctx.textAlign = "left";
    ctx.fillStyle = "#111B21";
    ctx.font = body(44, 700);
    ctx.fillText(options.title, 250, 145, 640);
    ctx.fillStyle = "#667781";
    ctx.font = body(32, 500);
    const typingNow = options.messages.find((m) => m.side === "in" && m.typing && t >= m.at - m.typing && t < m.at);
    ctx.fillText(typingNow ? `${typingNow.name ? `${typingNow.name} ` : ""}écrit…` : options.subtitle, 250, 195, 640);
    ctx.fillStyle = "#111B21";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(W - 70, 130 + i * 35, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Messages, stacked from the top.
    let y = 300;
    for (const message of options.messages) {
      const shown = t >= message.at;
      const typing = !shown && message.typing && t >= message.at - message.typing;
      if (!shown && !typing) break;
      const height = typing ? bubbleTyping(ctx, y, t) : bubble(ctx, message, y, clamp((t - message.at) / 0.28));
      y += height + 22;
    }

    // The bar to write a message.
    ctx.fillStyle = "#FFFFFF";
    rr(ctx, 30, H - 150, W - 190, 110, 55);
    ctx.fill();
    ctx.fillStyle = "#8696A0";
    ctx.font = body(40);
    ctx.textBaseline = "middle";
    ctx.fillText("Message", 90, H - 95);
    ctx.fillStyle = "#25D366";
    ctx.beginPath();
    ctx.arc(W - 90, H - 95, 56, 0, Math.PI * 2);
    ctx.fill();
  };
}

function bubbleTyping(ctx: Ctx, y: number, t: number) {
  ctx.fillStyle = "#FFFFFF";
  rr(ctx, 40, y, 190, 100, 34);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const lift = Math.max(0, Math.sin((t * 7 - i * 0.9) % (Math.PI * 2))) * 12;
    ctx.fillStyle = "#8696A0";
    ctx.beginPath();
    ctx.arc(95 + i * 40, y + 52 - lift, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  return 100;
}

function bubble(ctx: Ctx, m: Message, y: number, appear: number) {
  const max = 760;
  const pad = 34;
  ctx.font = body(46);
  const lines = m.text ? wrapLines(ctx, m.text, max - pad * 2) : [];
  const textW = m.voice ? 560 : Math.max(...lines.map((l) => ctx.measureText(l).width), 0);
  ctx.font = body(32, 700);
  const nameW = m.name ? ctx.measureText(m.name).width : 0;
  const w = Math.min(max, Math.max(textW, nameW, 200) + pad * 2 + 20);
  const nameH = m.name ? 46 : 0;
  const contentH = m.voice ? 90 : lines.length * 58;
  const h = pad + nameH + contentH + 52;
  const x = m.side === "out" ? W - 40 - w : 40;
  const cx = m.side === "out" ? x + w : x;
  around(ctx, cx, y + h, 0.75 + 0.25 * back(appear), 0, () => {
    ctx.globalAlpha = clamp(appear * 2);
    ctx.fillStyle = m.side === "out" ? "#D9FDD3" : "#FFFFFF";
    ctx.shadowColor = "rgba(0,0,0,0.08)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    rr(ctx, x, y, w, h, 30);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    let ty = y + pad;
    if (m.name) {
      ctx.fillStyle = m.nameColor ?? "#1FA855";
      ctx.font = body(32, 700);
      ctx.fillText(m.name, x + pad, ty + 30);
      ty += nameH;
    }
    if (m.voice) {
      ctx.fillStyle = "#54656F";
      ctx.beginPath();
      ctx.moveTo(x + pad + 6, ty + 18);
      ctx.lineTo(x + pad + 46, ty + 45);
      ctx.lineTo(x + pad + 6, ty + 72);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 34; i++) {
        const bar = 10 + Math.abs(Math.sin(i * 1.7) * 26 + Math.sin(i * 0.6) * 14);
        ctx.fillStyle = i < 6 ? "#1FA855" : "#AEBAC1";
        rr(ctx, x + pad + 80 + i * 13, ty + 45 - bar / 2, 7, bar, 3.5);
        ctx.fill();
      }
      ctx.fillStyle = "#667781";
      ctx.font = body(28);
      ctx.fillText(m.voice, x + pad + 80, ty + 98);
    } else {
      ctx.fillStyle = "#111B21";
      ctx.font = body(46);
      lines.forEach((line, i) => ctx.fillText(line, x + pad, ty + 46 + i * 58));
    }
    ctx.textAlign = "right";
    let ticksW = 0;
    if (m.side === "out") {
      ctx.fillStyle = "#53BDEB";
      ctx.font = body(30, 700);
      ctx.fillText("✓✓", x + w - pad, y + h - 22);
      ticksW = ctx.measureText("✓✓").width + 10;
    }
    ctx.fillStyle = "#667781";
    ctx.font = body(28);
    ctx.fillText(m.time, x + w - pad - ticksW, y + h - 22);
    ctx.globalAlpha = 1;
  });
  return h;
}

export type Notice = { at: number; icon: string; iconColor: string; app: string; title: string; text: string };

/** A phone's lock screen at night; notifications slide in one after the other. */
export function lockScreen(clock: string, date: string, notices: Notice[]): Scene["draw"] {
  return (ctx, t) => {
    const gradient = ctx.createLinearGradient(0, 0, W, H);
    gradient.addColorStop(0, "#2B1B5E");
    gradient.addColorStop(0.55, "#151334");
    gradient.addColorStop(1, "#3A1530");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = body(42, 600);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(date, W / 2, 300);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = display(230, 700);
    ctx.fillText(clock, W / 2, 530);

    let y = 640;
    for (const notice of notices) {
      const appear = clamp((t - notice.at) / 0.35);
      if (appear <= 0) break;
      const slide = (1 - easeOut(appear)) * -120;
      ctx.globalAlpha = clamp(appear * 1.6);
      ctx.fillStyle = "rgba(245, 243, 250, 0.9)";
      rr(ctx, 60, y + slide, W - 120, 200, 48);
      ctx.fill();
      ctx.fillStyle = notice.iconColor;
      rr(ctx, 95, y + slide + 50, 100, 100, 26);
      ctx.fill();
      ctx.font = `64px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(notice.icon, 145, y + slide + 104);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#6B6880";
      ctx.font = body(30, 600);
      ctx.fillText(notice.app.toUpperCase(), 225, y + slide + 62);
      ctx.textAlign = "right";
      ctx.fillText("maintenant", W - 100, y + slide + 62);
      ctx.textAlign = "left";
      ctx.fillStyle = INK;
      ctx.font = body(38, 700);
      ctx.fillText(notice.title, 225, y + slide + 112, 760);
      ctx.fillStyle = "#3E3B52";
      ctx.font = body(36, 500);
      ctx.fillText(notice.text, 225, y + slide + 160, 760);
      ctx.globalAlpha = 1;
      y += 230;
    }
  };
}

/** A slide of the wrap pops in, with a sticker over it. */
export function reveal(slide: ImageBitmap, options: { sticker?: string; stickerColor?: string; stickerInk?: string; background?: string }): Scene["draw"] {
  return (ctx, t) => {
    ctx.fillStyle = options.background ?? INK;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 1000);
    glow.addColorStop(0, "rgba(255, 92, 57, 0.35)");
    glow.addColorStop(1, "rgba(255, 92, 57, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const w = 780;
    const h = (w * 16) / 9;
    const x = (W - w) / 2;
    const y = 190;
    const scale = (0.86 + 0.14 * back(t / 0.4)) * (1 + 0.012 * t);
    around(ctx, W / 2, y + h / 2, scale, 0, () => {
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 60;
      ctx.shadowOffsetY = 24;
      ctx.fillStyle = "#000";
      rr(ctx, x, y, w, h, 44);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.save();
      rr(ctx, x, y, w, h, 44);
      ctx.clip();
      ctx.drawImage(slide, x, y, w, h);
      ctx.restore();
    });

    if (options.sticker) {
      const pop = back((t - 0.35) / 0.3);
      if (pop > 0) {
        ctx.font = display(58);
        const tw = ctx.measureText(options.sticker).width;
        around(ctx, W / 2, 150, pop, -0.04, () => {
          ctx.fillStyle = options.stickerColor ?? CORAL;
          rr(ctx, W / 2 - tw / 2 - 44, 100, tw + 88, 112, 56);
          ctx.fill();
          ctx.fillStyle = options.stickerInk ?? "#FFFFFF";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(options.sticker!, W / 2, 158);
        });
      }
    }
  };
}

/** The last card: what WrapCraft is and where to find it. */
export function endCard(covers: ImageBitmap[]): Scene["draw"] {
  return (ctx, t) => {
    ctx.fillStyle = CORAL;
    ctx.fillRect(0, 0, W, H);
    // Three wraps fanned out.
    covers.slice(0, 3).forEach((image, i) => {
      const appear = back((t - 0.1 - i * 0.08) / 0.4);
      const w = 300;
      const h = (w * 16) / 9;
      const cx = W / 2 + (i - 1) * 250;
      const cy = 1210 + Math.abs(i - 1) * 40;
      around(ctx, cx, cy, Math.max(0, appear), (i - 1) * 0.16, () => {
        ctx.shadowColor = "rgba(21,19,52,0.35)";
        ctx.shadowBlur = 40;
        ctx.shadowOffsetY = 18;
        ctx.fillStyle = "#000";
        rr(ctx, cx - w / 2, cy - h / 2, w, h, 26);
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.save();
        rr(ctx, cx - w / 2, cy - h / 2, w, h, 26);
        ctx.clip();
        ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
        ctx.restore();
      });
    });

    const appear = easeOut(t / 0.35);
    ctx.globalAlpha = appear;
    const lift = 30 * (1 - appear);
    ctx.fillStyle = INK;
    rr(ctx, 90, 240 + lift, 120, 120, 28);
    ctx.fill();
    mark(ctx, 104, 270 + lift, 92);
    ctx.font = display(64);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.fillText("WRAPCRAFT", 240, 302 + lift);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = display(122);
    ctx.fillText("Fais le tien", 90, 540 + lift);
    ctx.fillText("en 2 minutes.", 90, 670 + lift);
    ctx.fillStyle = INK;
    ctx.font = body(44, 600);
    ctx.fillText("WhatsApp, GitHub ou quiz. Sans compte.", 90, 760 + lift);
    ctx.font = display(50);
    const url = "wrapcraft.buildmas.xyz";
    const uw = ctx.measureText(url).width;
    ctx.fillStyle = INK;
    rr(ctx, 90, 820 + lift, uw + 80, 104, 52);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.fillText(url, 130, 873 + lift);
    ctx.globalAlpha = 1;
  };
}

/* ------------------------------------------------------------------ */
/* Rendering                                                            */
/* ------------------------------------------------------------------ */

function frame(ctx: Ctx, pov: Pov, time: number) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  for (const scene of pov.scenes) {
    if (time < scene.from || time >= scene.to) continue;
    const t = time - scene.from;
    // A short punch-in at each cut, like a jump cut.
    const punch = scene.cut === false ? 1 : 1 + 0.05 * (1 - easeOut(t / 0.2));
    around(ctx, W / 2, H / 2, punch, 0, () => scene.draw(ctx, t, scene.to - scene.from));
    if (scene.cut !== false && t < 0.12) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 * (1 - t / 0.12)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}

export async function renderCover(pov: Pov): Promise<Blob> {
  await ensureFonts();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  frame(ctx, pov, pov.coverAt);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("cover"))), "image/png"));
}

export async function renderPov(pov: Pov, onProgress: (fraction: number) => void): Promise<Blob> {
  await ensureFonts();
  const { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeAudio } = await import("mediabunny");
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  ctx.imageSmoothingQuality = "high";

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new CanvasSource(canvas, { codec: "avc", quality: new Quality({ bitrate: 6_000_000 }), keyFrameInterval: 1 });
  output.addVideoTrack(video, { frameRate: FPS });

  const music = await soundtrack(await trackLoop(pov.music), pov.duration);
  let audio: InstanceType<typeof AudioBufferSource> | null = null;
  if (await canEncodeAudio("aac", { numberOfChannels: music.numberOfChannels, sampleRate: music.sampleRate })) {
    audio = new AudioBufferSource({ codec: "aac", quality: new Quality({ bitrate: 160_000 }) });
    output.addAudioTrack(audio);
  }

  await output.start();
  const audioDone = audio ? audio.add(music).then(() => audio!.close()) : Promise.resolve();
  const frames = Math.round(pov.duration * FPS);
  for (let i = 0; i < frames; i++) {
    const time = i / FPS;
    frame(ctx, pov, time);
    await video.add(time, 1 / FPS);
    if (i % 10 === 0) onProgress(i / frames);
  }
  video.close();
  await audioDone;
  await output.finalize();
  onProgress(1);
  if (!target.buffer) throw new Error("Vidéo vide");
  return new Blob([target.buffer], { type: "video/mp4" });
}
