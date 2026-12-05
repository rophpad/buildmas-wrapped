"use client";

import { Download, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/**
 * On Android, an installed WrapCraft shows up in WhatsApp's share menu: the
 * exported chat comes straight here, with no file to save and find. Shown on
 * Android only; iPhones save the file to Files instead (see ExportGuide).
 */
export function ShareFromWhatsApp() {
  const [android, setAndroid] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    const isAndroid = /Android/i.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // Read once the page runs in the browser: the server cannot know the phone.
    queueMicrotask(() => {
      setAndroid(isAndroid);
      setInstalled(standalone);
    });
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!android) return null;

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    setPrompt(null);
    if (outcome === "accepted") setInstalled(true);
  }

  return (
    <div className="mt-6 flex items-start gap-3 rounded-2xl bg-ink p-4 text-white">
      <LogoMark className="mt-0.5 h-10 w-10 shrink-0 ring-1 ring-white/15" />
      <div className="min-w-0">
        {installed ? (
          <>
            <p className="font-semibold">Envoyez la discussion directement ici</p>
            <p className="mt-1 text-sm text-white/75">
              Dans WhatsApp : ⋮ › Plus › Exporter la discussion › Sans médias, puis choisissez <strong className="text-white">WrapCraft</strong>.
            </p>
          </>
        ) : (
          <>
            <p className="font-semibold">Le plus simple : installez WrapCraft</p>
            <p className="mt-1 text-sm text-white/75">
              WrapCraft apparaîtra quand vous exportez la discussion dans WhatsApp. Pas de fichier à enregistrer ni à retrouver.
            </p>
            {prompt ? (
              <button type="button" onClick={() => void install()} className="btn btn-primary mt-3 px-4 py-2 text-sm">
                <Download className="h-4 w-4" />
                Installer WrapCraft
              </button>
            ) : (
              <p className="mt-2 flex items-center gap-1.5 text-sm text-white/75">
                <Share2 className="h-4 w-4 shrink-0" />
                Menu ⋮ de Chrome › « Installer l&apos;application » ou « Ajouter à l&apos;écran d&apos;accueil ».
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
