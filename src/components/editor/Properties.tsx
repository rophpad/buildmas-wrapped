"use client";

import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, CaseUpper, Copy, Eye, EyeOff, ImagePlus, LoaderCircle, Plus, RotateCcw, Shuffle, Trash2 } from "lucide-react";
import { forwardRef, useRef, useState } from "react";
import { uploadPhoto } from "@/lib/photos";
import { cycleSentence, duplicateElement, moveLayer, removeElement, updateElement, updateSlide } from "@/lib/wrap/ops";
import { COLOR_TOKENS, FONTS, getTheme, resolveColor } from "@/lib/wrap/themes";
import type { Element, FontValue, Slide, TextElement, Wrap } from "@/lib/wrap/types";

type Props = {
  wrap: Wrap;
  slide: Slide;
  selected: Element | null;
  apply: (fn: (w: Wrap) => Wrap, coalesceKey?: string) => void;
  select: (id: string | null) => void;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold text-muted">{title}</h4>
      {children}
    </div>
  );
}

function ColorPicker({ value, onChange, wrap, slide, allowNone }: { value: string | null | undefined; onChange: (v: string | null) => void; wrap: Wrap; slide: Slide; allowNone?: boolean }) {
  const theme = getTheme(wrap.themeId);
  const custom = value && !value.startsWith("$") ? value : "#ffffff";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {allowNone && (
        <button
          type="button"
          aria-label="Aucune"
          onClick={() => onChange(null)}
          className={`h-8 w-8 rounded-full bg-[linear-gradient(135deg,#fff_45%,#ef4444_45%,#ef4444_55%,#fff_55%)] ring-1 ring-black/10 ${!value ? "ring-2 ring-brand ring-offset-2" : ""}`}
        />
      )}
      {COLOR_TOKENS.map((t) => (
        <button
          key={t.token}
          type="button"
          title={t.label}
          aria-label={t.label}
          onClick={() => onChange(t.token)}
          className={`h-8 w-8 rounded-full ring-1 ring-black/10 transition-transform hover:scale-110 ${value === t.token ? "ring-2 ring-brand ring-offset-2" : ""}`}
          style={{ background: resolveColor(t.token, theme, slide.swatch) }}
        />
      ))}
      <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(#ef4444,#f59e0b,#22c55e,#06b6d4,#7c3aed,#ef4444)] p-[3px]" title="Couleur libre">
        <input type="color" value={custom} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        <span className="grid h-full w-full place-items-center rounded-full bg-white text-ink" style={{ background: value && !value.startsWith("$") ? value : undefined }}>
          <Plus className="h-3.5 w-3.5" />
        </span>
      </label>
    </div>
  );
}

export const Properties = forwardRef<HTMLTextAreaElement, Props>(function Properties({ wrap, slide, selected, apply, select }, textRef) {
  if (!selected) return <SlideProperties wrap={wrap} slide={slide} apply={apply} />;

  const patch = (p: Partial<Element>, key?: string) => apply((w) => updateElement(w, slide.id, selected.id, p), key);

  return (
    <div className="flex flex-col gap-5">
      {selected.kind === "text" && <TextProperties ref={textRef} el={selected} wrap={wrap} slide={slide} patch={patch} apply={apply} />}

      {selected.kind === "shape" && (
        <>
          <Section title="Remplissage">
            <ColorPicker value={selected.fill} onChange={(v) => patch({ fill: v ?? "$card" })} wrap={wrap} slide={slide} />
          </Section>
          <Section title="Style">
            <div className="flex flex-wrap gap-2">
              <Toggle on={!!selected.stroke} onClick={() => patch({ stroke: selected.stroke ? null : "$ink" })}>
                Contour
              </Toggle>
              <Toggle on={!!selected.shadow} onClick={() => patch({ shadow: !selected.shadow })}>
                Ombre
              </Toggle>
            </div>
          </Section>
        </>
      )}

      {selected.kind === "sticker" && !selected.stickerId.startsWith("emoji:") && (
        <Section title="Couleur">
          <ColorPicker value={selected.color} onChange={(v) => patch({ color: v ?? "$c2" })} wrap={wrap} slide={slide} />
        </Section>
      )}

      {selected.kind === "image" && (
        <>
          <Section title="Forme du cadre">
            <div className="flex flex-wrap gap-2">
              {(["arch", "circle", "blob", "rounded", null] as const).map((m) => (
                <Toggle key={String(m)} on={(selected.mask ?? null) === m} onClick={() => patch({ mask: m, ...(m === "circle" || m === "blob" ? { h: selected.w } : {}) })}>
                  {m === null ? "Carré" : m === "rounded" ? "Arrondi" : m === "circle" ? "Rond" : m === "arch" ? "Arche" : "Libre"}
                </Toggle>
              ))}
            </div>
          </Section>
          <Section title="Cadre">
            <Toggle on={!!selected.border} onClick={() => patch({ border: selected.border ? null : "$card" })}>
              Cadre de couleur
            </Toggle>
          </Section>
        </>
      )}

      {selected.kind === "chart" && (
        <>
          <Section title="Couleur principale">
            <ColorPicker value={selected.colors[0]} onChange={(v) => patch({ colors: [v ?? "$card", selected.colors[1], selected.colors[2]] })} wrap={wrap} slide={slide} />
          </Section>
          <Section title="Couleur mise en avant">
            <ColorPicker value={selected.colors[1]} onChange={(v) => patch({ colors: [selected.colors[0], v ?? "$accent", selected.colors[2]] })} wrap={wrap} slide={slide} />
          </Section>
        </>
      )}

      <Section title="Disposition">
        <div className="grid grid-cols-2 gap-2">
          <SmallButton onClick={() => apply((w) => moveLayer(w, slide.id, selected.id, 1))}>
            <ArrowUp className="h-4 w-4" />
            Avancer
          </SmallButton>
          <SmallButton onClick={() => apply((w) => moveLayer(w, slide.id, selected.id, -1))}>
            <ArrowDown className="h-4 w-4" />
            Reculer
          </SmallButton>
          <SmallButton onClick={() => patch({ rotation: 0 })}>
            <RotateCcw className="h-4 w-4" />
            Redresser
          </SmallButton>
          <SmallButton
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
            Dupliquer
          </SmallButton>
        </div>
        <button
          type="button"
          onClick={() => {
            apply((w) => removeElement(w, slide.id, selected.id));
            select(null);
          }}
          className="btn mt-2 w-full bg-red-50 py-2 text-sm text-red-600 hover:bg-red-100"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer
        </button>
      </Section>
    </div>
  );
});

const TextProperties = forwardRef<
  HTMLTextAreaElement,
  { el: TextElement; wrap: Wrap; slide: Slide; patch: (p: Partial<TextElement>, key?: string) => void; apply: Props["apply"] }
>(function TextProperties({ el, wrap, slide, patch, apply }, ref) {
  const theme = getTheme(wrap.themeId);
  const fonts: { value: FontValue; label: string }[] = [
    { value: "$display", label: `Titre du thème (${FONTS[theme.fonts.display].label})` },
    { value: "$body", label: `Texte du thème (${FONTS[theme.fonts.body].label})` },
    ...Object.entries(FONTS).map(([key, f]) => ({ value: key as FontValue, label: f.label })),
  ];
  return (
    <>
      <Section title="Texte">
        <textarea
          ref={ref}
          className="field min-h-24 resize-y text-base"
          value={el.text}
          onChange={(e) => patch({ text: e.target.value, sentence: undefined }, `text-${el.id}`)}
        />
        {el.sentence && (
          <button type="button" onClick={() => apply((w) => cycleSentence(w, slide.id, el.id))} className="btn btn-secondary mt-2 w-full py-2 text-sm">
            <Shuffle className="h-4 w-4" />
            Une autre phrase
          </button>
        )}
      </Section>
      <Section title="Police">
        <select className="field py-2" value={el.font} onChange={(e) => patch({ font: e.target.value as FontValue })}>
          {fonts.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </Section>
      <Section title={`Taille · ${el.size}`}>
        <input type="range" min={24} max={400} value={el.size} onChange={(e) => patch({ size: Number(e.target.value) }, `size-${el.id}`)} className="w-full accent-brand" />
      </Section>
      <Section title="Couleur">
        <ColorPicker value={el.color} onChange={(v) => patch({ color: v ?? "$ink" })} wrap={wrap} slide={slide} />
      </Section>
      <Section title="Encadré">
        <ColorPicker value={el.bg} onChange={(v) => patch({ bg: v, padding: v ? (el.padding ?? Math.round(el.size * 0.18)) : el.padding })} wrap={wrap} slide={slide} allowNone />
      </Section>
      <Section title="Alignement">
        <div className="flex flex-wrap gap-2">
          {(["left", "center", "right"] as const).map((a) => (
            <Toggle key={a} on={el.align === a} onClick={() => patch({ align: a })}>
              {a === "left" ? <AlignLeft className="h-4 w-4" /> : a === "center" ? <AlignCenter className="h-4 w-4" /> : <AlignRight className="h-4 w-4" />}
            </Toggle>
          ))}
          <Toggle on={!!el.uppercase} onClick={() => patch({ uppercase: !el.uppercase })}>
            <CaseUpper className="h-4 w-4" />
            Majuscules
          </Toggle>
        </div>
      </Section>
    </>
  );
});

function SlideProperties({ wrap, slide, apply }: { wrap: Wrap; slide: Slide; apply: Props["apply"] }) {
  const index = wrap.slides.findIndex((s) => s.id === slide.id);
  return (
    <div className="flex flex-col gap-5">
      <p className="rounded-xl bg-surface p-3.5 text-sm text-muted">
        Touchez un élément de la slide pour le modifier. Glissez pour le déplacer, utilisez les poignées pour le redimensionner ou le tourner.
      </p>
      <Section title={`Slide ${index + 1} · fond`}>
        <ColorPicker
          value={slide.background.color}
          onChange={(v) => apply((w) => updateSlide(w, slide.id, (s) => ({ ...s, background: { ...s.background, color: v ?? "$bg" } })))}
          wrap={wrap}
          slide={slide}
        />
      </Section>
      <Section title="Photo de fond">
        <BackgroundPhoto wrap={wrap} slide={slide} apply={apply} />
      </Section>
      <Section title={`Durée en vidéo · ${(slide.durationMs / 1000).toFixed(1)} s`}>
        <input
          type="range"
          min={2000}
          max={8000}
          step={500}
          value={slide.durationMs}
          onChange={(e) => apply((w) => updateSlide(w, slide.id, (s) => ({ ...s, durationMs: Number(e.target.value) })), `duration-${slide.id}`)}
          className="w-full accent-brand"
        />
      </Section>
      <Section title="Visibilité">
        <Toggle on={slide.hidden} onClick={() => apply((w) => updateSlide(w, slide.id, (s) => ({ ...s, hidden: !s.hidden })))}>
          {slide.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {slide.hidden ? "Masquée (pas exportée)" : "Visible"}
        </Toggle>
      </Section>
    </div>
  );
}

/** The photo behind a slide: the stock one can be swapped for the user's own, or removed. */
function BackgroundPhoto({ wrap, slide, apply }: { wrap: Wrap; slide: Slide; apply: Props["apply"] }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = slide.background.imageUrl;
  const set = (imageUrl: string | undefined) => apply((w) => updateSlide(w, slide.id, (s) => ({ ...s, background: { ...s.background, imageUrl } })));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small preview of the slide's own photo */}
        {url && <img src={url} alt="" className="h-14 w-10 rounded-lg object-cover ring-1 ring-black/10" />}
        <SmallButton onClick={() => input.current?.click()}>
          {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {busy ? "Envoi…" : url ? "Changer" : "Ajouter une photo"}
        </SmallButton>
        {url && (
          <SmallButton onClick={() => set(undefined)}>
            <Trash2 className="h-4 w-4" />
            Retirer
          </SmallButton>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{url ? "Le texte de la slide passe en blanc sur la photo." : "La photo remplit toute la slide, derrière le texte."}</p>
      {failed && <p className="mt-2 text-xs text-red-700">Cette photo n&apos;a pas pu être ajoutée.</p>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file || busy) return;
          setBusy(true);
          setFailed(false);
          try {
            set(await uploadPhoto(file, wrap.id));
          } catch {
            setFailed(true);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${on ? "bg-brand-soft text-brand-deep ring-1 ring-brand" : "bg-surface hover:bg-line/60"}`}>
      {children}
    </button>
  );
}

function SmallButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-surface px-3 py-2 text-sm font-medium transition-colors hover:bg-line/60">
      {children}
    </button>
  );
}
