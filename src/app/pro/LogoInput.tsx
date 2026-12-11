"use client";

import { ImagePlus, X } from "lucide-react";
import { useRef, useState } from "react";

/** Logos stay small: they go on a slide corner and in the page's header. */
const MAX = 360;

/** Shrinks a logo in the browser and keeps it as a PNG (its transparency too). */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/png");
}

/** A logo picker for forms: its value goes in a hidden field named `name`, and to `onChange` when given. */
export function LogoInput({ name, initial = "", onChange }: { name: string; initial?: string; onChange?: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setLogo] = useState(initial);
  const setUrl = (value: string) => {
    setLogo(value);
    onChange?.(value);
  };
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <input type="hidden" name={name} value={url} />
      {url && (
        <span className="relative shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the logo */}
          <img src={url} alt="" className="h-14 w-14 rounded-xl bg-white object-contain ring-1 ring-line" />
          <button type="button" aria-label="Retirer le logo" onClick={() => setUrl("")} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ink text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </span>
      )}
      <button type="button" onClick={() => input.current?.click()} className="btn btn-secondary py-2.5 text-sm">
        <ImagePlus className="h-4 w-4" />
        {url ? "Changer" : "Ajouter un logo"}
      </button>
      {failed && <span className="text-xs text-red-700">Image illisible.</span>}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setFailed(false);
          try {
            setUrl(await shrink(file));
          } catch {
            setFailed(true);
          }
        }}
      />
    </div>
  );
}
