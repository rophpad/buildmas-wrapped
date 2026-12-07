"use client";

import { Check, Download, LoaderCircle, Pause, Play, Share2, Upload, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { downloadBlob, fileSlug, shareFiles } from "@/components/slide/export";
import type { WatermarkMode } from "@/components/slide/SlideStage";
import { canMakeVideo, renderVideo, videoSeconds } from "@/components/slide/video";
import { track } from "@/lib/analytics";
import { countLink } from "@/lib/wrap/link-pass";
import { MUSIC_TRACKS, decodeMusic, soundtrack, trackLoop } from "@/lib/video/music";
import type { Slide, Wrap } from "@/lib/wrap/types";

const NONE = "none";
const FILE = "file";
const MAX_FILE_BYTES = 30 * 1024 * 1024;

type Custom = { name: string; buffer: AudioBuffer };
type Result = { url: string; blob: Blob; width: number; height: number; wrap: Wrap; choice: string };

type Props = {
  wrap: Wrap;
  slides: Slide[];
  watermark: WatermarkMode;
  /** The video is not paid for yet: the music can be tried, and this is shown instead of the create button. */
  locked?: React.ReactNode;
  onMessage: (message: string | null) => void;
};

/** Video tab of the export dialog: pick a music, build the MP4, then share or download it. */
export function VideoExport({ wrap, slides, watermark, locked, onMessage }: Props) {
  const [choice, setChoice] = useState<string>(MUSIC_TRACKS[0].id);
  const [custom, setCustom] = useState<Custom | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  /** The track being prepared before it plays. */
  const [loading, setLoading] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const context = useRef<AudioContext | null>(null);
  const node = useRef<AudioBufferSourceNode | null>(null);
  const ticket = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const resultUrl = useRef<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const seconds = videoSeconds(slides);
  const busy = progress !== null;
  // A video made before the slides or the music changed is out of date.
  const ready = result && result.wrap === wrap && result.choice === choice ? result : null;

  function stop() {
    ticket.current += 1;
    try {
      node.current?.stop();
    } catch {
      // Already stopped.
    }
    node.current = null;
    setPlaying(null);
    setLoading(null);
  }

  useEffect(
    () => () => {
      abort.current?.abort();
      try {
        node.current?.stop();
      } catch {
        // Already stopped.
      }
      void context.current?.close();
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    },
    [],
  );

  async function listen(id: string) {
    if (playing === id) return stop();
    stop();
    const mine = ticket.current;
    setPlaying(id);
    try {
      // Created during the tap, before any wait, or the browser keeps it muted.
      const ctx = (context.current ??= new AudioContext());
      void ctx.resume();
      if (id !== FILE) setLoading(id);
      const buffer = id === FILE ? custom?.buffer : await trackLoop(id);
      if (ticket.current !== mine) return;
      setLoading(null);
      if (!buffer) return setPlaying(null);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(ctx.destination);
      source.start();
      node.current = source;
    } catch {
      if (ticket.current === mine) {
        setPlaying(null);
        setLoading(null);
      }
    }
  }

  function choose(id: string) {
    if (busy) return;
    setChoice(id);
    if (playing && playing !== id) stop();
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    onMessage(null);
    if (file.size > MAX_FILE_BYTES) return onMessage("Ce fichier est trop lourd (30 Mo maximum).");
    stop();
    try {
      const buffer = await decodeMusic(file);
      setCustom({ name: file.name.replace(/\.[a-z0-9]+$/i, ""), buffer });
      setResult(null);
      setChoice(FILE);
    } catch {
      onMessage("Ce fichier audio n'a pas pu être lu. Essayez un MP3 ou un M4A.");
    }
  }

  async function create() {
    stop();
    onMessage(null);
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    try {
      const source = choice === NONE ? null : choice === FILE ? (custom?.buffer ?? null) : await trackLoop(choice);
      const music = source ? await soundtrack(source, seconds) : null;
      const video = await renderVideo(wrap, slides, watermark, music, setProgress, controller.signal);
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
      const url = URL.createObjectURL(video.blob);
      resultUrl.current = url;
      setResult({ url, blob: video.blob, width: video.width, height: video.height, wrap, choice });
      if (music && !video.sound) onMessage("La vidéo est prête, mais ce navigateur n'a pas pu y mettre la musique.");
      track("export_done", { format: "video", slides: slides.length, music: choice });
      countLink(wrap.linkSlug, "exports");
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        onMessage(error instanceof Error && error.message ? error.message : "La vidéo n'a pas pu être créée. Réessayez.");
      }
    } finally {
      abort.current = null;
      setProgress(null);
    }
  }

  const fileName = `${fileSlug(wrap.title)}.mp4`;

  async function share(video: Result) {
    try {
      const shared = await shareFiles([{ name: fileName, blob: video.blob }], wrap.title);
      if (shared) countLink(wrap.linkSlug, "shares");
      if (!shared) {
        downloadBlob(video.blob, fileName);
        onMessage("Le partage direct n'est pas disponible ici : la vidéo a été téléchargée.");
      }
    } catch {
      onMessage("Le partage a échoué. Téléchargez la vidéo à la place.");
    }
  }

  if (!canMakeVideo()) {
    return <p className="rounded-xl bg-surface p-4 text-sm text-muted">La vidéo n&apos;est pas disponible sur ce navigateur. Ouvrez WrapCraft dans Chrome ou Safari à jour, ou exportez les images.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-semibold">Musique</p>
        <p className="mt-0.5 text-xs text-muted">Des morceaux originaux, gratuits et libres de droits. Écoutez-les avant de choisir.</p>
      </div>

      <ul className="grid grid-cols-2 gap-1.5">
        {MUSIC_TRACKS.map((music) => (
          <Tile
            key={music.id}
            title={music.name}
            note={music.mood}
            selected={choice === music.id}
            onSelect={() => choose(music.id)}
            lead={
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  choose(music.id);
                  void listen(music.id);
                }}
                aria-label={playing === music.id ? `Arrêter ${music.name}` : `Écouter ${music.name}`}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-white transition-colors hover:bg-ink/85"
              >
                {loading === music.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : playing === music.id ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
              </button>
            }
          />
        ))}
        <Tile
          title={custom ? custom.name : "Ma musique"}
          note={custom ? "Votre fichier" : "Importer un fichier"}
          selected={choice === FILE}
          onSelect={() => (custom ? choose(FILE) : picker.current?.click())}
          lead={
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!custom) return picker.current?.click();
                choose(FILE);
                void listen(FILE);
              }}
              aria-label={!custom ? "Importer une musique" : playing === FILE ? "Arrêter votre musique" : "Écouter votre musique"}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-white transition-colors hover:bg-ink/85"
            >
              {!custom ? <Upload className="h-4 w-4" /> : playing === FILE ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
            </button>
          }
        />
        <Tile
          title="Sans musique"
          note="Vidéo muette"
          selected={choice === NONE}
          onSelect={() => choose(NONE)}
          lead={
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-muted">
              <VolumeX className="h-4 w-4" />
            </span>
          }
        />
      </ul>
      <input
        ref={picker}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {choice === FILE && custom && (
        <p className="text-xs text-muted">
          Utilisez un morceau dont vous avez les droits.{" "}
          <button type="button" disabled={busy} onClick={() => picker.current?.click()} className="font-semibold text-brand-deep hover:underline">
            Changer de fichier
          </button>
        </p>
      )}

      {busy && (
        <div className="rounded-xl bg-surface p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <LoaderCircle className="h-4 w-4 animate-spin text-brand-deep" />
            Création de la vidéo… {Math.round((progress ?? 0) * 100)} %
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="bg-brand-gradient h-full transition-all" style={{ width: `${(progress ?? 0) * 100}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">Gardez cette page ouverte. Tout se fait sur votre appareil.</p>
        </div>
      )}

      {locked ? (
        locked
      ) : ready ? (
        <div className="rounded-xl bg-surface p-3">
          <video src={ready.url} controls playsInline className="mx-auto max-h-72 rounded-lg bg-black" />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void share(ready)} className="btn btn-primary py-3">
              <Share2 className="h-4 w-4" />
              Partager
            </button>
            <button type="button" onClick={() => downloadBlob(ready.blob, fileName)} className="btn btn-secondary py-3">
              <Download className="h-4 w-4" />
              Télécharger
            </button>
          </div>
        </div>
      ) : (
        !busy && (
          <button type="button" onClick={() => void create()} className="btn btn-primary py-3">
            <Play className="h-4 w-4" />
            Créer la vidéo
          </button>
        )
      )}
      <p className="text-xs text-muted">
        {slides.length} slides · {Math.round(seconds)} s{ready ? ` · MP4 ${ready.width} × ${ready.height}` : " · MP4"}. La durée de chaque slide se règle dans l&apos;éditeur.
      </p>
    </div>
  );
}

function Tile({ title, note, selected, onSelect, lead }: { title: string; note: string; selected: boolean; onSelect: () => void; lead: React.ReactNode }) {
  return (
    <li className={`flex items-center gap-2.5 rounded-xl p-2 ${selected ? "bg-brand-soft shadow-[inset_0_0_0_2px_var(--color-brand)]" : "shadow-[inset_0_0_0_1px_var(--color-line)]"}`}>
      {lead}
      <button type="button" onClick={onSelect} aria-pressed={selected} className="flex min-w-0 flex-1 items-center justify-between gap-1 text-left">
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{title}</span>
          <span className="block truncate text-xs text-muted">{note}</span>
        </span>
        {selected && <Check className="h-4 w-4 shrink-0 text-brand-deep" />}
      </button>
    </li>
  );
}
