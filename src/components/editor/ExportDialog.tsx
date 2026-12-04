"use client";

import { Check, Copy, Crown, Download, Gift as GiftIcon, Link2, LoaderCircle, MessageCircle, Share2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { downloadBlob, fileSlug, renderSlides, shareFiles, zipFiles } from "@/components/slide/export";
import { track } from "@/lib/analytics";
import { formatDay, formatPrice } from "@/lib/format";
import { SUBSCRIPTION, SUBSCRIPTION_FEATURES } from "@/lib/pricing";
import type { Gift, Wrap } from "@/lib/wrap/types";

type Props = {
  wrap: Wrap;
  /** The account's subscription is running: exports and links are open. */
  paid: boolean;
  /** End of the subscription, also once it has run out. */
  subscribedUntil: string | null;
  shareUrl: string | null;
  onClose: () => void;
  onSubscribe: () => void;
  onGift: (gift: Gift | null) => void;
  onCreateShare: () => Promise<string | null>;
  onToggleCredit: () => void;
};

export function ExportDialog({ wrap, paid, subscribedUntil, shareUrl, onClose, onSubscribe, onGift, onCreateShare, onToggleCredit }: Props) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [link, setLink] = useState(shareUrl);
  const visible = wrap.slides.filter((s) => !s.hidden);
  const gift = wrap.gift ?? null;

  useEffect(() => {
    if (!paid) track("paywall_shown", { slides: visible.length });
  }, [paid, visible.length]);

  async function run(mode: "zip" | "share") {
    setMessage(null);
    try {
      const files = await renderSlides(wrap, visible, wrap.hideCredit ? "none" : "credit", (done, total) => setProgress({ done, total }));
      if (mode === "share") {
        const shared = await shareFiles(files, wrap.title);
        if (!shared) {
          downloadBlob(await zipFiles(files), `${fileSlug(wrap.title)}.zip`);
          setMessage("Le partage direct n'est pas disponible ici : les images ont été téléchargées.");
        }
      } else {
        downloadBlob(await zipFiles(files), `${fileSlug(wrap.title)}.zip`);
        setMessage("C'est téléchargé ! Ouvrez le ZIP et postez vos slides en story.");
      }
      track("export_done", { format: mode, slides: visible.length });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "L'export a échoué. Réessayez.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Exporter"
        className="animate-fade-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-6 shadow-float sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="display text-3xl">{paid ? "Exporter votre Wrap" : "Votre Wrap est prêt"}</h2>
            <p className="mt-1 text-sm text-muted">
              {visible.length} slides · 1080 × 1920 px · PNG
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="btn btn-ghost -mr-2 -mt-1 h-9 w-9 shrink-0 p-0">
            <X className="h-5 w-5" />
          </button>
        </div>

        {progress && (
          <div className="mt-5 rounded-xl bg-surface p-4">
            <p className="flex items-center gap-2 text-sm font-medium">
              <LoaderCircle className="h-4 w-4 animate-spin text-brand-deep" />
              Création des images… {progress.done}/{progress.total}
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="bg-brand-gradient h-full transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
            </div>
          </div>
        )}

        {paid ? (
          <div className="mt-6 flex flex-col gap-2.5">
            <button type="button" disabled={!!progress} onClick={() => void run("share")} className="btn btn-primary py-3">
              <Share2 className="h-4 w-4" />
              Partager (WhatsApp, Instagram…)
            </button>
            <button type="button" disabled={!!progress} onClick={() => void run("zip")} className="btn btn-secondary py-3">
              <Download className="h-4 w-4" />
              Tout télécharger (ZIP)
            </button>

            {gift ? (
              <GiftOptions gift={gift} onChange={onGift} />
            ) : (
              <button type="button" onClick={() => onGift({ to: "", from: "", message: "", revealAt: "" })} className="btn mt-3 justify-start bg-brand-soft py-3 text-ink hover:bg-brand-soft/70">
                <GiftIcon className="h-4 w-4 text-brand-deep" />
                Offrir ce Wrap : ajouter une page cadeau
              </button>
            )}

            <div className="mt-3 rounded-xl bg-surface p-4">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Link2 className="h-4 w-4 text-brand-deep" />
                {gift ? "Lien du cadeau" : "Lien de partage"}
              </p>
              <p className="mt-1 text-xs text-muted">
                {gift ? "La personne ouvre d'abord votre page cadeau. Les slides se dévoilent à la date choisie." : "Vos slides en mode story, à envoyer par message. Seules les slides sont partagées."}
              </p>
              {link ? (
                <>
                  <div className="mt-3 flex gap-2">
                    <input readOnly value={link} className="field py-2 text-sm" onFocus={(e) => e.target.select()} />
                    <button
                      type="button"
                      className="btn btn-secondary shrink-0 px-3 py-2"
                      aria-label="Copier le lien"
                      onClick={() => {
                        void navigator.clipboard?.writeText(link);
                        setMessage("Lien copié !");
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                  <a
                    className="btn mt-2 w-full bg-[#25D366] py-2.5 text-white hover:bg-[#1ebe5a]"
                    href={`https://wa.me/?text=${encodeURIComponent(gift ? `J'ai un cadeau pour toi ${link}` : `Regarde notre Wrap 2026 ${link}`)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Envoyer sur WhatsApp
                  </a>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary mt-3 w-full py-2.5"
                  onClick={async () => {
                    const url = await onCreateShare();
                    if (url) {
                      setLink(url);
                      track("share_link_created");
                    } else setMessage("Le lien n'a pas pu être créé. Réessayez.");
                  }}
                >
                  Créer le lien
                </button>
              )}
            </div>
            <label className="mt-2 flex items-center gap-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-brand" checked={!wrap.hideCredit} onChange={onToggleCredit} />
              Garder le petit crédit « WrapCraft » en bas des slides
            </label>
            {subscribedUntil && <p className="mt-1 text-xs text-muted">Abonnement actif jusqu&apos;au {formatDay(subscribedUntil)}.</p>}
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-3">
            <div className="rounded-2xl bg-brand-soft p-5 shadow-[inset_0_0_0_2px_var(--color-brand)]">
              <p className="flex items-center gap-2 font-bold">
                <Crown className="h-4 w-4 text-brand-deep" />
                {SUBSCRIPTION.label}
              </p>
              <p className="mt-2 flex items-baseline gap-1.5">
                <span className="display text-4xl">{formatPrice(SUBSCRIPTION.amount)}</span>
                <span className="text-sm font-semibold text-muted">/ {SUBSCRIPTION.period}</span>
              </p>
              {subscribedUntil && <p className="mt-2 text-sm font-medium text-brand-deep">Votre abonnement s&apos;est terminé le {formatDay(subscribedUntil)}.</p>}
              <ul className="mt-3 grid gap-1.5 text-sm">
                {SUBSCRIPTION_FEATURES.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" />
                    {feature}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={onSubscribe} className="btn btn-primary mt-4 w-full py-3">
                {subscribedUntil ? "Renouveler et exporter" : "S'abonner et exporter"}
              </button>
            </div>
            <p className="text-center text-xs text-muted">Mobile Money ou carte · sans renouvellement automatique</p>
            <p className="text-center text-sm text-muted">
              Déjà abonné ?{" "}
              <Link href={`/connexion?suite=/editeur/${wrap.id}`} className="font-semibold text-brand-deep hover:underline">
                Se connecter
              </Link>
            </p>
          </div>
        )}

        {message && <p className="mt-4 rounded-xl bg-ink px-4 py-3 text-sm text-white">{message}</p>}
      </div>
    </div>
  );
}

const QUICK_DATES = [
  { label: "24 déc.", value: "2026-12-24T18:00" },
  { label: "25 déc.", value: "2026-12-25T00:00" },
  { label: "31 déc.", value: "2026-12-31T23:59" },
];

/** "2026-12-25T00:00" in the browser's time zone, for the date field. */
function toLocalInput(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Gift page: who it is for, a message, and when the slides open. */
function GiftOptions({ gift, onChange }: { gift: Gift; onChange: (gift: Gift | null) => void }) {
  const current = gift;
  const patch = (p: Partial<Gift>) => onChange({ ...current, ...p });
  const local = current.revealAt ? toLocalInput(current.revealAt) : "";
  const setDate = (value: string) => {
    const date = value ? new Date(value) : null;
    patch({ revealAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : "" });
  };
  return (
    <div className="mt-3 rounded-xl bg-brand-soft p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <GiftIcon className="h-4 w-4 text-brand-deep" />
          Page cadeau
        </p>
        <button type="button" onClick={() => onChange(null)} className="text-xs font-semibold text-muted hover:text-ink hover:underline">
          Retirer
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <input aria-label="Pour" className="field py-2 text-sm" placeholder="Pour (prénom)" maxLength={30} value={current.to} onChange={(e) => patch({ to: e.target.value })} />
        <input aria-label="De la part de" className="field py-2 text-sm" placeholder="De la part de" maxLength={30} value={current.from} onChange={(e) => patch({ from: e.target.value })} />
      </div>
      <textarea aria-label="Votre message" className="field mt-2 min-h-20 resize-y py-2 text-sm" placeholder="Votre message" maxLength={240} value={current.message} onChange={(e) => patch({ message: e.target.value })} />
      <p className="mt-3 text-xs font-semibold">Date de révélation</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {QUICK_DATES.map((quick) => (
          <button key={quick.value} type="button" onClick={() => setDate(quick.value)} className={`chip ring-1 ring-line ${local === quick.value ? "bg-ink text-white" : "bg-white text-ink"}`}>
            {quick.label}
          </button>
        ))}
        <button type="button" onClick={() => setDate("")} className={`chip ring-1 ring-line ${local ? "bg-white text-ink" : "bg-ink text-white"}`}>
          Tout de suite
        </button>
      </div>
      <input aria-label="Date et heure de révélation" type="datetime-local" className="field mt-2 py-2 text-sm" value={local} onChange={(e) => setDate(e.target.value)} />
      <p className="mt-2 text-xs text-muted">Avant cette date, le lien affiche un compte à rebours. Ensuite, la personne ouvre son cadeau.</p>
    </div>
  );
}
