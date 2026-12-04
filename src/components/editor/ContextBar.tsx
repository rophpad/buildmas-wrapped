"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowRight,
  BringToFront,
  CaseUpper,
  Circle,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutTemplate,
  LoaderCircle,
  Minus,
  Plus,
  RotateCcw,
  SendToBack,
  Shuffle,
  SlidersHorizontal,
  Square,
  Squircle,
  Trash2,
} from "lucide-react";
import { useRef, useState } from "react";
import { uploadPhoto } from "@/lib/photos";
import { cycleSentence, duplicateElement, moveLayer, removeElement, updateElement } from "@/lib/wrap/ops";
import { FONTS, getTheme, resolveColor } from "@/lib/wrap/themes";
import type { Element, FontValue, Slide, Wrap } from "@/lib/wrap/types";

type Props = {
  wrap: Wrap;
  slide: Slide;
  slideIndex: number;
  selected: Element | null;
  apply: (fn: (w: Wrap) => Wrap, coalesceKey?: string) => void;
  select: (id: string | null) => void;
  onOpenEdit: () => void;
  onOpenDesign: () => void;
  slideActions: { onMove: (d: 1 | -1) => void; onDuplicate: () => void; onHide: () => void; onDelete: () => void };
  /** False while the wrap is not opened in full: slides stay where they are. */
  canArrange?: boolean;
};

/** Contextual toolbar shown above the canvas. */
export function ContextBar({ wrap, slide, slideIndex, selected, apply, select, onOpenEdit, onOpenDesign, slideActions, canArrange = true }: Props) {
  const theme = getTheme(wrap.themeId);
  const color = (token: string | null | undefined) => (token ? resolveColor(token, theme, slide.swatch) : "transparent");

  if (!selected) {
    return (
      <Bar>
        <Swatch label="Couleur de fond" color={color(slide.background.color)} onClick={onOpenEdit} />
        <Tool label="Mise en page" onClick={onOpenDesign} wide>
          <LayoutTemplate className="h-4 w-4" />
          <span className="hidden sm:inline">Mise en page</span>
        </Tool>
        <Divider />
        <span className="whitespace-nowrap px-2 max-[339px]:hidden text-xs font-medium text-muted">Slide {slideIndex + 1}</span>
        <div className="ml-auto flex items-center gap-0.5">
          <Tool label="Déplacer à gauche" disabled={!canArrange || slideIndex === 0} onClick={() => slideActions.onMove(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Tool>
          <Tool label="Déplacer à droite" disabled={!canArrange || slideIndex === wrap.slides.length - 1} onClick={() => slideActions.onMove(1)}>
            <ArrowRight className="h-4 w-4" />
          </Tool>
          <Tool label={slide.hidden ? "Afficher la slide" : "Masquer la slide"} active={slide.hidden} disabled={!canArrange} onClick={slideActions.onHide}>
            {slide.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </Tool>
          <Tool label="Dupliquer la slide" disabled={!canArrange} onClick={slideActions.onDuplicate}>
            <Copy className="h-4 w-4" />
          </Tool>
          <Tool label="Supprimer la slide" disabled={!canArrange || wrap.slides.length <= 1} onClick={slideActions.onDelete} danger>
            <Trash2 className="h-4 w-4" />
          </Tool>
        </div>
      </Bar>
    );
  }

  const patch = (p: Partial<Element>, key?: string) => apply((w) => updateElement(w, slide.id, selected.id, p), key);

  return (
    <Bar>
      {selected.kind === "text" && (
        <>
          <select
            aria-label="Police"
            value={selected.font}
            onChange={(e) => patch({ font: e.target.value as FontValue })}
            className="h-8 max-w-36 shrink-0 rounded-md bg-white px-2 text-sm ring-1 ring-line outline-none hover:ring-muted/40 focus:ring-2 focus:ring-brand"
          >
            <option value="$display">Titre ({FONTS[theme.fonts.display].label})</option>
            <option value="$body">Texte ({FONTS[theme.fonts.body].label})</option>
            {Object.entries(FONTS).map(([key, f]) => (
              <option key={key} value={key}>
                {f.label}
              </option>
            ))}
          </select>
          <div className="flex h-8 shrink-0 items-center rounded-md ring-1 ring-line">
            <button type="button" aria-label="Réduire" className="grid h-8 w-7 place-items-center rounded-l-md hover:bg-surface" onClick={() => patch({ size: Math.max(24, selected.size - 8) }, `size-${selected.id}`)}>
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-9 text-center text-sm tabular-nums">{selected.size}</span>
            <button type="button" aria-label="Agrandir" className="grid h-8 w-7 place-items-center rounded-r-md hover:bg-surface" onClick={() => patch({ size: Math.min(400, selected.size + 8) }, `size-${selected.id}`)}>
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <Swatch label="Couleur du texte" color={color(selected.color)} onClick={onOpenEdit} letter />
          <Tool
            label="Alignement"
            onClick={() => patch({ align: selected.align === "left" ? "center" : selected.align === "center" ? "right" : "left" })}
          >
            {selected.align === "left" ? <AlignLeft className="h-4 w-4" /> : selected.align === "right" ? <AlignRight className="h-4 w-4" /> : <AlignCenter className="h-4 w-4" />}
          </Tool>
          <Tool label="Majuscules" active={!!selected.uppercase} onClick={() => patch({ uppercase: !selected.uppercase })}>
            <CaseUpper className="h-4 w-4" />
          </Tool>
          {selected.sentence && (
            <Tool label="Une autre phrase" onClick={() => apply((w) => cycleSentence(w, slide.id, selected.id))} wide>
              <Shuffle className="h-4 w-4" />
              <span className="hidden md:inline">Autre phrase</span>
            </Tool>
          )}
        </>
      )}
      {selected.kind === "image" && (
        <>
          <PhotoTool wrapId={wrap.id} hasPhoto={!!selected.url} onPhoto={(url) => patch({ url })} />
          <Divider />
          {MASKS.map(({ mask, label, icon }) => (
            <Tool key={label} label={label} active={(selected.mask ?? null) === mask} onClick={() => patch({ mask, ...(mask === "circle" || mask === "blob" ? { h: selected.w } : {}) })}>
              {icon}
            </Tool>
          ))}
        </>
      )}
      {selected.kind === "shape" && <Swatch label="Couleur" color={color(selected.fill)} onClick={onOpenEdit} />}
      {selected.kind === "sticker" && !selected.stickerId.startsWith("emoji:") && <Swatch label="Couleur" color={color(selected.color ?? "$c2")} onClick={onOpenEdit} />}
      {selected.kind === "chart" && <Swatch label="Couleurs" color={color(selected.colors[1])} onClick={onOpenEdit} />}

      <Tool label="Plus d'options" onClick={onOpenEdit} wide>
        <SlidersHorizontal className="h-4 w-4" />
        <span className="hidden sm:inline">Modifier</span>
      </Tool>

      <div className="ml-auto flex items-center gap-0.5">
        <Tool label="Mettre devant" onClick={() => apply((w) => moveLayer(w, slide.id, selected.id, 1))}>
          <BringToFront className="h-4 w-4" />
        </Tool>
        <Tool label="Mettre derrière" onClick={() => apply((w) => moveLayer(w, slide.id, selected.id, -1))}>
          <SendToBack className="h-4 w-4" />
        </Tool>
        <Tool label="Redresser" disabled={!selected.rotation} onClick={() => patch({ rotation: 0 })}>
          <RotateCcw className="h-4 w-4" />
        </Tool>
        <Tool
          label="Dupliquer"
          onClick={() => {
            let newId: string | null = null;
            apply((w) => {
              const r = duplicateElement(w, slide.id, selected.id);
              newId = r.newId;
              return r.wrap;
            });
            setTimeout(() => newId && select(newId), 0);
          }}
        >
          <Copy className="h-4 w-4" />
        </Tool>
        <Tool
          label="Supprimer"
          danger
          onClick={() => {
            apply((w) => removeElement(w, slide.id, selected.id));
            select(null);
          }}
        >
          <Trash2 className="h-4 w-4" />
        </Tool>
      </div>
    </Bar>
  );
}

const MASKS: { mask: "arch" | "circle" | "blob" | "rounded" | null; label: string; icon: React.ReactNode }[] = [
  { mask: "arch", label: "Arche", icon: <span className="h-4 w-3.5 rounded-t-full rounded-b-[3px] border-2 border-current" /> },
  { mask: "circle", label: "Rond", icon: <Circle className="h-4 w-4" /> },
  { mask: "blob", label: "Forme libre", icon: <span className="h-4 w-4 rounded-[60%_40%_55%_45%/45%_60%_40%_55%] border-2 border-current" /> },
  { mask: "rounded", label: "Arrondi", icon: <Squircle className="h-4 w-4" /> },
  { mask: null, label: "Carré", icon: <Square className="h-4 w-4" /> },
];

/** Puts a photo in the selected frame (or replaces it). */
function PhotoTool({ wrapId, hasPhoto, onPhoto }: { wrapId: string; hasPhoto: boolean; onPhoto: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-ink px-3 text-sm font-semibold text-white transition-colors hover:bg-ink/85 disabled:opacity-60"
      >
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        {hasPhoto ? "Remplacer" : "Ajouter une photo"}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            onPhoto(await uploadPhoto(file, wrapId));
          } catch {
            alert("Cette photo n'a pas pu être ajoutée.");
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}

function Bar({ children }: { children: React.ReactNode }) {
  return <div className="no-scrollbar flex h-12 shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-white px-2 sm:px-3">{children}</div>;
}

function Divider() {
  return <span className="mx-1 h-6 w-px shrink-0 bg-line" />;
}

function Tool({
  label,
  onClick,
  children,
  disabled,
  active,
  danger,
  wide,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  active?: boolean;
  danger?: boolean;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors disabled:opacity-30 ${wide ? "px-2.5" : "w-8"} ${
        active ? "bg-brand-soft text-brand-deep" : danger ? "text-ink hover:bg-red-50 hover:text-red-600" : "text-ink hover:bg-surface"
      }`}
    >
      {children}
    </button>
  );
}

function Swatch({ label, color, onClick, letter }: { label: string; color: string; onClick: () => void; letter?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} className="grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-surface">
      {letter ? (
        <span className="flex flex-col items-center leading-none">
          <span className="text-[15px] font-bold">A</span>
          <span className="mt-0.5 h-1 w-5 rounded-full ring-1 ring-black/10" style={{ background: color }} />
        </span>
      ) : (
        <span className="h-6 w-6 rounded-full ring-1 ring-black/15" style={{ background: color }} />
      )}
    </button>
  );
}
