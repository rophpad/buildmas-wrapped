"use client";

import { ChartColumn, CheckCheck, Eye, Flower2, Footprints, Goal, Hand, Heart, ImagePlus, Image as ImageIcon, LayoutTemplate, LoaderCircle, Lock, Megaphone, MessageCircle, Palette, Shapes, Shirt, Shuffle, Smile, Sparkle, Star, Sun, Timer, Trophy, Type, Volleyball, Waves, Zap, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { STICKERS } from "@/components/slide/SlideStage";
import { emojiFiles } from "@/lib/emoji";
import { uploadPhoto } from "@/lib/photos";
import { factBlock, layoutsFor, TEXT_PRESETS } from "@/lib/wrap/generate";
import { addElements, cycleSentence, restyle, switchLayout, updateElement } from "@/lib/wrap/ops";
import { ownThemeId, styleOf, stylesFor, themeChoices } from "@/lib/wrap/styles";
import { StylePicker } from "@/components/create/StylePicker";
import { swatchFor, themeOf } from "@/lib/wrap/themes";
import { CANVAS_W, type ChartKind, type Element, type Slide, uid, type Wrap } from "@/lib/wrap/types";

export type PanelId = "modeles" | "themes" | "stats" | "texte" | "photos" | "deco";

export const PANELS: { id: PanelId; label: string; icon: LucideIcon }[] = [
  { id: "modeles", label: "Design", icon: LayoutTemplate },
  { id: "themes", label: "Thèmes", icon: Palette },
  { id: "stats", label: "Stats", icon: ChartColumn },
  { id: "texte", label: "Texte", icon: Type },
  { id: "photos", label: "Photos", icon: ImageIcon },
  { id: "deco", label: "Éléments", icon: Shapes },
];

type PanelProps = {
  wrap: Wrap;
  slide: Slide;
  selected: Element | null;
  paid: boolean;
  apply: (fn: (w: Wrap) => Wrap, coalesceKey?: string) => void;
  select: (id: string | null) => void;
  /** The wrap is not opened in full yet: its figures stay out of reach. */
  locked?: boolean;
  onUnlock?: () => void;
};

export function Panel({ id, ...props }: PanelProps & { id: PanelId }) {
  switch (id) {
    case "modeles":
      return <TemplatesPanel {...props} />;
    case "themes":
      return <ThemesPanel {...props} />;
    case "stats":
      return <StatsPanel {...props} />;
    case "texte":
      return <TextPanel {...props} />;
    case "photos":
      return <PhotosPanel {...props} />;
    case "deco":
      return <DecoPanel {...props} />;
  }
}

export function PanelTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2.5 text-xs font-semibold text-muted">{children}</h3>;
}

function add(props: PanelProps, elements: Element[]) {
  props.apply((w) => addElements(w, props.slide.id, elements));
  props.select(elements[elements.length - 1].id);
}

const tile = "rounded-xl bg-surface transition-colors hover:bg-brand-soft hover:text-brand-deep";

/* ---------------- Design ---------------- */

function TemplatesPanel(props: PanelProps) {
  const { wrap, slide, apply } = props;
  const [base, layout] = slide.templateId.split("/");
  const layouts = layoutsFor(wrap, base);
  const theme = themeOf(wrap);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <PanelTitle>Mise en page de cette slide</PanelTitle>
        {layouts.length > 1 ? (
          <div className="grid grid-cols-2 gap-2">
            {layouts.map(([key, l]) => (
              <button
                key={key}
                type="button"
                onClick={() => apply((w) => switchLayout(w, slide.id, `${base}/${key}`))}
                className={`rounded-xl px-3 py-3 text-left text-sm font-medium transition-colors ${key === layout ? "bg-brand-soft text-brand-deep ring-2 ring-brand" : "bg-surface hover:bg-line/60"}`}
              >
                {l.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-surface p-3 text-sm text-muted">Cette slide n&apos;a qu&apos;une mise en page. Modifiez-la librement.</p>
        )}
      </div>
      <div>
        <PanelTitle>Couleurs de la slide</PanelTitle>
        <div className="flex flex-wrap gap-2.5">
          {theme.swatches.map((s, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Jeu de couleurs ${i + 1}`}
              onClick={() => apply((w) => ({ ...w, slides: w.slides.map((x) => (x.id === slide.id ? { ...x, swatch: i } : x)) }))}
              className={`h-11 w-11 rounded-full ring-1 ring-black/10 transition-transform hover:scale-105 ${slide.swatch % theme.swatches.length === i ? "ring-2 ring-brand ring-offset-2" : ""}`}
              style={{ background: `linear-gradient(135deg, ${s.bg} 55%, ${s.accent} 55%)` }}
            />
          ))}
        </div>
      </div>
      <div>
        <PanelTitle>Motif de fond</PanelTitle>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              [undefined, "Thème"],
              ["none", "Aucun"],
              ["waves", "Vagues"],
              ["blobs", "Bulles"],
              ["confetti", "Confettis"],
              ["chat", "Discussion"],
              ["dots", "Pois"],
              ["lines", "Traits"],
              ["grid", "Grille"],
              ["cells", "Carrés"],
              ["snow", "Neige"],
              ["rays", "Rayons"],
              ["wax", "Wax"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => apply((w) => ({ ...w, slides: w.slides.map((x) => (x.id === slide.id ? { ...x, background: { ...x.background, pattern: value } } : x)) }))}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${slide.background.pattern === value ? "bg-ink text-white" : "bg-surface hover:bg-line/60"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Thèmes ---------------- */

function StyleSection({ wrap, apply }: Pick<PanelProps, "wrap" | "apply">) {
  const styles = stylesFor(wrap.type);
  const current = styleOf(wrap);
  const [asked, setAsked] = useState<string | null>(null);
  if (styles.length < 2 || !wrap.stats) return null;
  const wanted = styles.find((s) => s.id === asked);
  const style = styles.find((s) => s.id === current);
  // Another theme recolours the style's slides: tapping the style again gives them back its own colours.
  const recoloured = wrap.themeId !== ownThemeId(wrap);
  const choose = (id: string) => {
    if (id !== current) return setAsked(id);
    setAsked(null);
    if (recoloured) apply((w) => ({ ...w, themeId: ownThemeId(w), updatedAt: new Date().toISOString() }));
  };
  return (
    <div className="mb-8">
      <PanelTitle>Style du Wrap</PanelTitle>
      <StylePicker styles={styles} value={asked ?? current} onChange={choose} compact />
      {wanted ? (
        <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
          <p className="text-muted">Les slides sont refaites en style {wanted.name}. Vos photos et vos slides masquées sont gardées, les textes reviennent à l&apos;original.</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="btn btn-primary px-3 py-2 text-sm"
              onClick={() => {
                apply((w) => restyle(w, wanted.id));
                setAsked(null);
              }}
            >
              Passer en {wanted.name}
            </button>
            <button type="button" className="btn btn-secondary px-3 py-2 text-sm" onClick={() => setAsked(null)}>
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">
          {recoloured ? `Aux couleurs du thème ${themeOf(wrap).name}. Touchez ${style?.name} pour retrouver ses couleurs.` : style?.hint}
        </p>
      )}
    </div>
  );
}

function ThemesPanel({ wrap, apply }: PanelProps) {
  return (
    <div>
      <StyleSection wrap={wrap} apply={apply} />
      <PanelTitle>Un thème change les couleurs et les polices</PanelTitle>
      <div className="grid grid-cols-2 gap-3">
        {themeChoices(wrap).map((theme) => {
          const active = wrap.themeId === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => apply((w) => ({ ...w, themeId: theme.id, updatedAt: new Date().toISOString() }))}
              className={`group overflow-hidden rounded-xl text-left transition-shadow ${active ? "ring-2 ring-brand ring-offset-2" : "ring-1 ring-line hover:shadow-float"}`}
            >
              <div className="relative flex h-20">
                {theme.swatches.map((s, i) => (
                  <div key={i} className="flex-1" style={{ background: s.bg }}>
                    <div className="mx-auto mt-10 h-3 w-3 rounded-full" style={{ background: s.accent }} />
                  </div>
                ))}
              </div>
              <div className="bg-white px-3 py-2 text-sm font-medium">{theme.name}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Stats ---------------- */

const CHARTS: { key: string; label: string; chart: ChartKind; h: number }[] = [
  { key: "perMonth", label: "Messages par mois", chart: "bar", h: 560 },
  { key: "perHour", label: "Messages par heure", chart: "hours", h: 460 },
  { key: "ranking.messages", label: "Classement messages", chart: "ranking", h: 760 },
  { key: "ranking.voice", label: "Classement vocaux", chart: "ranking", h: 760 },
  { key: "ranking.night", label: "Classement hiboux", chart: "ranking", h: 760 },
  { key: "ranking.laughs", label: "Classement rires", chart: "ranking", h: 760 },
  { key: "topEmojis", label: "Nuage d'emojis", chart: "emoji-cloud", h: 700 },
  { key: "topWords", label: "Top mots", chart: "ranking", h: 700 },
  { key: "split.messages", label: "Qui écrit le plus", chart: "split", h: 420 },
];

function StatsPanel(props: PanelProps) {
  const { wrap } = props;
  if (props.locked) {
    return (
      <div className="rounded-2xl bg-surface p-5 text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-white text-ink">
          <Lock className="h-5 w-5" />
        </span>
        <p className="mt-3 font-semibold">Chiffres verrouillés</p>
        <button type="button" onClick={props.onUnlock} className="btn btn-primary mt-4 w-full">
          Débloquer le Wrap
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div>
        <PanelTitle>Chiffres · touchez pour ajouter</PanelTitle>
        <div className="grid grid-cols-2 gap-2">
          {wrap.facts.map((fact) => (
            <button key={fact.key} type="button" onClick={() => add(props, factBlock(fact))} className={`${tile} p-3 text-left`}>
              <span className="block text-xl font-bold leading-none tracking-tight">{fact.value}</span>
              <span className="mt-1.5 block text-xs leading-tight text-muted">{fact.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <PanelTitle>Graphiques</PanelTitle>
        <div className="grid gap-1.5">
          {CHARTS.filter((c) => (wrap.data[c.key]?.length ?? 0) > 0 && wrap.data[c.key].some((d) => d.value > 0)).map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() =>
                add(props, [
                  { id: uid("e"), kind: "chart", chart: c.chart, statKey: c.key, x: 90, y: 700, w: CANVAS_W - 180, h: c.h, rotation: 0, colors: ["$card", "$accent", "$ink"] },
                ])
              }
              className={`${tile} flex items-center gap-3 px-3 py-2.5 text-left text-sm font-medium`}
            >
              <ChartColumn className="h-4 w-4 text-brand-deep" />
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Texte ---------------- */

function TextPanel(props: PanelProps) {
  const { selected, slide, apply } = props;
  return (
    <div className="flex flex-col gap-6">
      <button type="button" onClick={() => add(props, [{ ...TEXT_PRESETS.body(), id: uid("e") }])} className="btn btn-primary w-full">
        <Type className="h-4 w-4" />
        Ajouter une zone de texte
      </button>
      <div>
        <PanelTitle>Styles de texte</PanelTitle>
        <div className="grid gap-2">
          <button type="button" onClick={() => add(props, [{ ...TEXT_PRESETS.heading(), id: uid("e") }])} className={`${tile} px-4 py-3 text-left text-2xl font-extrabold tracking-tight`}>
            Ajouter un titre
          </button>
          <button type="button" onClick={() => add(props, [{ ...TEXT_PRESETS.subheading(), id: uid("e") }])} className={`${tile} px-4 py-3 text-left text-lg font-semibold`}>
            Ajouter un sous-titre
          </button>
          <button type="button" onClick={() => add(props, [{ ...TEXT_PRESETS.body(), id: uid("e") }])} className={`${tile} px-4 py-3 text-left text-sm`}>
            Ajouter du texte courant
          </button>
        </div>
      </div>
      {selected?.kind === "text" && selected.sentence && (
        <div>
          <PanelTitle>Phrase de la stat</PanelTitle>
          <button type="button" onClick={() => apply((w) => cycleSentence(w, slide.id, selected.id))} className="btn btn-secondary w-full">
            <Shuffle className="h-4 w-4" />
            Une autre phrase
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Photos ---------------- */

function PhotosPanel(props: PanelProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn btn-primary w-full">
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        {busy ? "Envoi…" : "Importer une photo"}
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
          setError(null);
          try {
            const url = await uploadPhoto(file, props.wrap.id);
            // Fills the slide's empty photo slot if there is one, otherwise adds a new framed photo.
            const slot = props.slide.elements.find((el) => el.kind === "image" && !el.url);
            if (slot) {
              props.apply((w) => updateElement(w, props.slide.id, slot.id, { url }));
              props.select(slot.id);
            } else add(props, [{ id: uid("e"), kind: "image", url, x: 260, y: 700, w: 560, h: 660, rotation: 0, mask: "arch" }]);
          } catch {
            setError("Cette photo n'a pas pu être ajoutée.");
          } finally {
            setBusy(false);
          }
        }}
      />
      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-4 grid place-items-center gap-2 rounded-xl border-2 border-dashed border-line p-6 text-center text-xs text-muted">
        <ImageIcon className="h-8 w-8 text-line" />
        Les photos sont réduites sur votre téléphone avant l&apos;envoi. Choisissez ensuite un cadre : arche, rond, forme libre.
      </div>
    </div>
  );
}

/* ---------------- Éléments ---------------- */

const EMOJIS = ["❤️", "😂", "🥰", "🔥", "✨", "🎉", "🎁", "🎄", "⭐", "🌙", "☀️", "💬", "📱", "🏆", "👑", "💍", "🍾", "🥂", "🌸", "🦋", "🎶", "💯", "😎", "🙏"];
const STICKER_ICONS: Record<string, LucideIcon> = { star: Star, sparkle: Sparkle, heart: Heart, burst: Sun, bubble: MessageCircle, squiggle: Waves, eyes: Eye, ticks: CheckCheck, flower: Flower2, bolt: Zap, ball: Volleyball, hoop: Goal, sneaker: Footprints, jersey: Shirt, hand: Hand, whistle: Megaphone, trophy: Trophy, stopwatch: Timer, smiley: Smile, spike: Sparkle };

function DecoPanel(props: PanelProps) {
  const theme = themeOf(props.wrap);
  const swatch = swatchFor(theme, props.slide.swatch);
  const addSticker = (stickerId: string) => add(props, [{ id: uid("e"), kind: "sticker", stickerId, x: 440, y: 860, w: 200, rotation: 0, color: "$accent" }]);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <PanelTitle>Formes</PanelTitle>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            aria-label="Carte"
            onClick={() => add(props, [{ id: uid("e"), kind: "shape", shape: "rect", x: 140, y: 700, w: 800, h: 500, rotation: 0, fill: "$card", radius: 56 }])}
            className={`${tile} grid aspect-square place-items-center`}
          >
            <span className="h-10 w-14 rounded-lg ring-1 ring-black/10" style={{ background: swatch.card }} />
          </button>
          <button
            type="button"
            aria-label="Cercle"
            onClick={() => add(props, [{ id: uid("e"), kind: "shape", shape: "circle", x: 340, y: 760, w: 400, h: 400, rotation: 0, fill: "$accent" }])}
            className={`${tile} grid aspect-square place-items-center`}
          >
            <span className="h-12 w-12 rounded-full ring-1 ring-black/10" style={{ background: swatch.accent }} />
          </button>
          <button
            type="button"
            aria-label="Arche"
            onClick={() => add(props, [{ id: uid("e"), kind: "shape", shape: "arch", x: 290, y: 700, w: 500, h: 600, rotation: 0, fill: "$accent" }])}
            className={`${tile} grid aspect-square place-items-center`}
          >
            <span className="h-12 w-10 rounded-t-full rounded-b-md ring-1 ring-black/10" style={{ background: swatch.accent }} />
          </button>
          <button
            type="button"
            aria-label="Forme libre"
            onClick={() => add(props, [{ id: uid("e"), kind: "shape", shape: "blob", x: 290, y: 720, w: 500, h: 500, rotation: 0, fill: "$accent" }])}
            className={`${tile} grid aspect-square place-items-center`}
          >
            <span className="h-11 w-12 rounded-[55%_45%_50%_50%/45%_55%_45%_55%] ring-1 ring-black/10" style={{ background: swatch.accent }} />
          </button>
        </div>
      </div>
      <div>
        <PanelTitle>Stickers</PanelTitle>
        <div className="grid grid-cols-3 gap-2">
          {STICKERS.map((s) => {
            const Icon = STICKER_ICONS[s.id] ?? Star;
            return (
              <button key={s.id} type="button" onClick={() => addSticker(s.id)} className={`${tile} flex aspect-square flex-col items-center justify-center gap-1.5 text-[11px] font-medium`}>
                <Icon className="h-7 w-7" style={{ color: swatch.accent === swatch.bg ? undefined : swatch.accent }} />
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <PanelTitle>Emojis</PanelTitle>
        <div className="grid grid-cols-6 gap-1">
          {[...new Set([...theme.stickers.filter((s) => s.startsWith("emoji:")).map((s) => s.slice(6)), ...EMOJIS])].map((emoji) => (
            <button key={emoji} type="button" onClick={() => addSticker(`emoji:${emoji}`)} className="grid aspect-square place-items-center rounded-lg text-2xl transition-colors hover:bg-surface">
              {/* The drawing the slide will show; the device's own emoji when the set lacks it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/emoji/${emojiFiles(emoji)[0]}.svg`} alt={emoji} className="h-7 w-7" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
