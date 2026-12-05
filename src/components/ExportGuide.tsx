"use client";

import { EllipsisVertical, FolderDown, MessageCircle, Share, Upload, UserRound } from "lucide-react";
import { useState } from "react";

const STEPS = {
  android: [
    [MessageCircle, "Ouvrez la discussion", "Le chat de votre couple ou le groupe."],
    [EllipsisVertical, "Menu ⋮ puis « Plus »", "En haut à droite."],
    [Share, "« Exporter la discussion »", "Choisissez « Sans médias »."],
    [FolderDown, "Choisissez WrapCraft", "Dans la liste des apps (WrapCraft installé). Sinon : Drive ou Fichiers."],
    [Upload, "C'est importé", "Sinon, revenez ici et choisissez le fichier .txt."],
  ],
  iphone: [
    [MessageCircle, "Ouvrez la discussion", "Le chat de votre couple ou le groupe."],
    [UserRound, "Touchez le nom en haut", "Le nom du contact ou du groupe."],
    [Share, "« Exporter la discussion »", "Tout en bas. Choisissez « Sans médias »."],
    [FolderDown, "« Enregistrer dans Fichiers »", "Faites défiler la liste vers le bas, puis « Enregistrer »."],
    [Upload, "Revenez ici", "« Choisir le fichier » › Parcourir › Récents : le .zip, sans l'ouvrir."],
  ],
} as const;

export function ExportGuide() {
  const [platform, setPlatform] = useState<"android" | "iphone">("android");
  return (
    <div>
      <div className="inline-flex rounded-lg bg-surface p-1">
        {(["android", "iphone"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPlatform(p)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${platform === p ? "bg-white shadow-soft" : "text-muted hover:text-ink"}`}
          >
            {p === "android" ? "Android" : "iPhone"}
          </button>
        ))}
      </div>
      <ol className="mt-4 grid gap-3 sm:grid-cols-5">
        {STEPS[platform].map(([Icon, title, text], i) => (
          <li key={title} className="flex items-start gap-3 rounded-xl bg-surface p-3.5 sm:flex-col">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-brand-deep shadow-soft">
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Étape {i + 1}</p>
              <p className="text-sm font-semibold leading-snug">{title}</p>
              <p className="mt-0.5 text-xs text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
