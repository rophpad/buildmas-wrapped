"use client";

import Konva from "konva";
import { type Ref, useEffect, useMemo, useRef, useState } from "react";
import { Circle, Ellipse, Group, Image as KImage, Layer, Line, Path, Rect, Shape, Stage, Star, Text, Transformer } from "react-konva";
import { getTheme, resolveColor, resolveFont, resolveWeight, type Theme } from "@/lib/wrap/themes";
import {
  CANVAS_H,
  CANVAS_W,
  type ChartElement,
  type Element,
  type ImageElement,
  type ShapeElement,
  type Slide,
  type StickerElement,
  type TextElement,
  type Wrap,
} from "@/lib/wrap/types";
import { fontFamily, useEmoji, useFontsVersion, useImage } from "./assets";
import { Drawing, DRAWINGS } from "./drawings";

export type WatermarkMode = "full" | "credit" | "none";

type Props = {
  wrap: Pick<Wrap, "themeId" | "data"> & { title?: string };
  slide: Slide;
  /** On-screen width in CSS pixels; the 1080×1920 scene is scaled to fit. */
  width: number;
  watermark?: WatermarkMode;
  editable?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChange?: (id: string, patch: Partial<Element>) => void;
  onEditText?: (id: string) => void;
  stageRef?: Ref<Konva.Stage>;
  /** Called after the first draw with everything loaded (for exports). */
  onReady?: () => void;
};

const SITE_HOST = process.env.NEXT_PUBLIC_SITE_HOST ?? "";
const SNAP = 18;

type Ctx = { theme: Theme; swatch: number; color: (v: string | null | undefined) => string; editable: boolean; fonts: number };

export default function SlideStage({
  wrap,
  slide,
  width,
  watermark = "none",
  editable = false,
  selectedId = null,
  onSelect,
  onChange,
  onEditText,
  stageRef,
  onReady,
}: Props) {
  const fontsVersion = useFontsVersion();
  const theme = getTheme(wrap.themeId);
  // Over a photo, the slide's own text is white (and what was drawn in the background colour, dark),
  // whatever the theme: the photo is darkened to match, see Background.
  const onPhoto = Boolean(slide.background.imageUrl);
  const ctx: Ctx = useMemo(
    () => ({
      theme,
      swatch: slide.swatch,
      color: (v) => (onPhoto && v === "$ink" ? "#FFFFFF" : onPhoto && v === "$bg" ? "#111111" : resolveColor(v, theme, slide.swatch)),
      editable,
      fonts: fontsVersion,
    }),
    [theme, slide.swatch, onPhoto, editable, fontsVersion],
  );
  const scale = width / CANVAS_W;
  const height = Math.round(width * (CANVAS_H / CANVAS_W));
  const layerRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const [guides, setGuides] = useState<{ v: boolean; h: boolean }>({ v: false, h: false });

  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const node = selectedId ? layerRef.current?.findOne(`#${selectedId}`) : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selectedId, slide, fontsVersion]);

  useEffect(() => {
    if (!onReady) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => onReady()));
    return () => cancelAnimationFrame(id);
  }, [onReady, fontsVersion]);

  const selected = slide.elements.find((e) => e.id === selectedId);

  return (
    <Stage
      ref={stageRef}
      width={width}
      height={height}
      scaleX={scale}
      scaleY={scale}
      onMouseDown={(e) => {
        if (editable && (e.target === e.target.getStage() || e.target.name() === "bg")) onSelect?.(null);
      }}
      onTouchStart={(e) => {
        if (editable && (e.target === e.target.getStage() || e.target.name() === "bg")) onSelect?.(null);
      }}
    >
      <Layer ref={layerRef} key={fontsVersion}>
        <Background slide={slide} ctx={ctx} />
        {!ctx.theme.markOnTop && <Chrome ctx={ctx} title={wrap.title ?? ""} watermark={watermark} />}
        {slide.elements.map((el) => (
          <ElementNode
            key={el.id}
            el={el}
            ctx={ctx}
            wrap={wrap}
            editable={editable && !el.locked}
            onSelect={onSelect}
            onEditText={onEditText}
            onChange={onChange}
            setGuides={setGuides}
          />
        ))}
        {ctx.theme.markOnTop && <Chrome ctx={ctx} title={wrap.title ?? ""} watermark={watermark} />}
        {editable && guides.v && <Line points={[CANVAS_W / 2, 0, CANVAS_W / 2, CANVAS_H]} stroke="#4DA3FF" strokeWidth={3} listening={false} />}
        {editable && guides.h && <Line points={[0, CANVAS_H / 2, CANVAS_W, CANVAS_H / 2]} stroke="#4DA3FF" strokeWidth={3} listening={false} />}
        {editable && (
          <Transformer
            ref={trRef}
            rotateEnabled
            keepRatio={selected?.kind === "sticker" || selected?.kind === "image"}
            enabledAnchors={
              selected?.kind === "sticker"
                ? ["top-left", "top-right", "bottom-left", "bottom-right"]
                : selected?.kind === "text"
                  ? ["top-left", "top-right", "bottom-left", "bottom-right", "middle-left", "middle-right"]
                  : undefined
            }
            anchorSize={11}
            anchorCornerRadius={6}
            anchorStroke="#D4D8DE"
            anchorFill="#FFFFFF"
            anchorStrokeWidth={1}
            anchorStyleFunc={(anchor) => anchor.shadowColor("rgba(14,19,24,0.25)").shadowBlur(3).shadowOffsetY(1).shadowOpacity(1)}
            borderStroke="#FF5C39"
            borderStrokeWidth={2}
            rotationSnaps={[0, 90, 180, 270]}
            rotateAnchorOffset={28}
            boundBoxFunc={(oldBox, newBox) => (Math.abs(newBox.width) < 20 || Math.abs(newBox.height) < 20 ? oldBox : newBox)}
          />
        )}
      </Layer>
    </Stage>
  );
}

/* ------------------------------------------------------------------ */

function ElementNode({
  el,
  ctx,
  wrap,
  editable,
  onSelect,
  onEditText,
  onChange,
  setGuides,
}: {
  el: Element;
  ctx: Ctx;
  wrap: Pick<Wrap, "data">;
  editable: boolean;
  onSelect?: (id: string | null) => void;
  onEditText?: (id: string) => void;
  onChange?: (id: string, patch: Partial<Element>) => void;
  setGuides: (g: { v: boolean; h: boolean }) => void;
}) {
  const select = () => editable && onSelect?.(el.id);
  return (
    <Group
      id={el.id}
      x={el.x}
      y={el.y}
      rotation={el.rotation}
      opacity={el.opacity ?? 1}
      draggable={editable}
      listening={editable}
      onMouseDown={select}
      onTouchStart={select}
      onDblClick={() => el.kind === "text" && onEditText?.(el.id)}
      onDblTap={() => el.kind === "text" && onEditText?.(el.id)}
      onDragMove={(e) => {
        const node = e.target;
        const box = node.getClientRect({ relativeTo: node.getLayer()! });
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        let v = false;
        let h = false;
        if (Math.abs(cx - CANVAS_W / 2) < SNAP) {
          node.x(node.x() + (CANVAS_W / 2 - cx));
          v = true;
        }
        if (Math.abs(cy - CANVAS_H / 2) < SNAP) {
          node.y(node.y() + (CANVAS_H / 2 - cy));
          h = true;
        }
        setGuides({ v, h });
      }}
      onDragEnd={(e) => {
        setGuides({ v: false, h: false });
        onChange?.(el.id, { x: Math.round(e.target.x()), y: Math.round(e.target.y()) });
      }}
      onTransformEnd={(e) => {
        const node = e.target;
        const sx = node.scaleX();
        const sy = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        const base = { x: Math.round(node.x()), y: Math.round(node.y()), rotation: Math.round(node.rotation()) };
        if (el.kind === "text") {
          const corner = Math.abs(sx - sy) < 0.01;
          onChange?.(el.id, {
            ...base,
            w: Math.max(80, Math.round(el.w * sx)),
            ...(corner ? { size: Math.max(16, Math.round(el.size * sy)), padding: el.padding ? Math.round(el.padding * sy) : el.padding } : {}),
          } as Partial<TextElement>);
        } else if (el.kind === "sticker") {
          onChange?.(el.id, { ...base, w: Math.max(30, Math.round(el.w * sx)) } as Partial<StickerElement>);
        } else {
          onChange?.(el.id, { ...base, w: Math.max(30, Math.round(el.w * sx)), h: Math.max(30, Math.round(el.h * sy)) } as Partial<ShapeElement>);
        }
      }}
    >
      {el.kind === "text" && <TextNode el={el} ctx={ctx} />}
      {el.kind === "shape" && <ShapeNode el={el} ctx={ctx} />}
      {el.kind === "sticker" && <StickerNode el={el} ctx={ctx} />}
      {el.kind === "image" && <ImageNode el={el} ctx={ctx} />}
      {el.kind === "chart" && <ChartNode el={el} ctx={ctx} data={wrap.data[el.statKey] ?? []} />}
    </Group>
  );
}

/* ---------------- Text ---------------- */

type TextSpec = { text: string; family: string; weight: string; size: number; width: number; lineHeight: number; letterSpacing: number };

function measureText({ text, family, weight, size, width, lineHeight, letterSpacing }: TextSpec, wrap: "word" | "none" = "word") {
  const node = new Konva.Text({ text, fontFamily: family, fontStyle: weight, fontSize: size, width: wrap === "none" ? undefined : width, lineHeight, letterSpacing, wrap });
  const maxLine = wrap === "none" ? node.getTextWidth() : node.textArr.reduce((m, l) => Math.max(m, l.width), 0);
  const result = { height: node.height(), maxLine };
  node.destroy();
  return result;
}

let measureCtx: CanvasRenderingContext2D | null = null;
function widestWord({ text, family, weight, size, letterSpacing }: TextSpec) {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return 0;
  measureCtx.font = `${weight} ${size}px ${family}`;
  let widest = 0;
  for (const word of text.split(/\s+/)) widest = Math.max(widest, measureCtx.measureText(word).width + letterSpacing * word.length);
  return widest;
}

const fitCache = new Map<string, number>();

/** Largest size (up to the element's own) at which no word is cut and the text fits its box. */
function fitSize(spec: TextSpec, fitH: number | undefined, oneLine: boolean | undefined, fonts: number) {
  const key = `${fonts}|${spec.text}|${spec.family}|${spec.weight}|${spec.size}|${spec.width}|${spec.lineHeight}|${spec.letterSpacing}|${fitH}|${oneLine}`;
  const cached = fitCache.get(key);
  if (cached) return cached;
  let size = spec.size;
  for (let i = 0; i < 24 && size > 18; i++) {
    const at = { ...spec, size };
    const fits =
      (oneLine ? measureText(at, "none").maxLine <= spec.width : widestWord(at) <= spec.width) &&
      (!fitH || oneLine || measureText(at).height <= fitH);
    if (fits) break;
    size = Math.floor(size * 0.93);
  }
  if (fitCache.size > 4000) fitCache.clear();
  fitCache.set(key, size);
  return size;
}

/** A message bubble: rounded box with the little tail of chat apps. */
function Bubble({ x = 0, w, h, fill, side, ticks }: { x?: number; w: number; h: number; fill: string; side: "in" | "out"; ticks?: boolean }) {
  const r = Math.min(34, h / 2);
  return (
    <Group x={x}>
      <Rect width={w} height={h} cornerRadius={side === "in" ? [0, r, r, r] : [r, 0, r, r]} fill={fill} shadowColor="#0B141A" shadowOpacity={0.13} shadowBlur={3} shadowOffsetY={3} />
      <Line points={side === "in" ? [1, 0, -24, 0, 1, 30] : [w - 1, 0, w + 24, 0, w - 1, 30]} closed fill={fill} />
      {ticks && <Ticks x={w - 84} y={h - 46} size={52} color="#53BDEB" />}
    </Group>
  );
}

function Ticks({ x, y, size, color }: { x: number; y: number; size: number; color: string }) {
  const u = size / 100;
  const stroke = { stroke: color, strokeWidth: 9 * u, lineCap: "round" as const, lineJoin: "round" as const };
  return (
    <Group x={x} y={y}>
      <Line points={[6 * u, 34 * u, 28 * u, 56 * u, 68 * u, 10 * u]} {...stroke} />
      <Line points={[46 * u, 56 * u, 94 * u, 10 * u]} {...stroke} />
    </Group>
  );
}

function TextNode({ el, ctx }: { el: TextElement; ctx: Ctx }) {
  // In the chat style, texts flagged as a message become bubbles in the theme's colors.
  const chat = ctx.theme.look === "chat" && el.bubble ? el.bubble : null;
  const auto = chat && !el.bg;
  const bg = el.bg ?? (chat ? (chat === "out" ? "$accent" : "$card") : null);
  const color = auto ? (chat === "out" ? "$accentInk" : "$cardInk") : el.color;
  const family = fontFamily(resolveFont(el.font, ctx.theme));
  const weight = resolveWeight(el.font, ctx.theme, el.weight);
  const upper = el.uppercase ?? (el.font === "$display" && ctx.theme.uppercase);
  const text = upper ? el.text.toUpperCase() : el.text;
  const lineHeight = el.lineHeight ?? 1.1;
  const letterSpacing = el.letterSpacing ?? 0;
  const wanted = auto && el.font === "$display" ? Math.round(el.size * 0.8) : el.size;
  const basePadding = el.bg ? (el.padding ?? 20) : auto ? 30 : 0;
  const size = fitSize({ text, family, weight, size: wanted, width: Math.max(10, el.w - basePadding * 2.4), lineHeight, letterSpacing }, el.fitH, el.oneLine, ctx.fonts);
  const padding = Math.round(basePadding * Math.max(0.6, size / wanted));
  const padX = Math.round(padding * 1.2);
  const inner = Math.max(10, el.w - padX * 2);
  const m = measureText({ text, family, weight, size, width: inner, lineHeight, letterSpacing }, el.oneLine ? "none" : "word");
  const boxW = Math.min(el.w, Math.ceil(m.maxLine) + padX * 2 + 6);
  const side = chat ?? (el.align === "center" ? "center" : el.align === "right" ? "out" : "in");
  const boxX = side === "center" ? (el.w - boxW) / 2 : side === "out" ? el.w - boxW : 0;
  // Sent messages keep room for the blue ticks.
  const ticks = chat === "out" && size >= 60;
  const boxH = m.height + padding * 2 + (ticks ? 34 : 0);
  const glow = el.glow ? { shadowColor: ctx.color(el.glow), shadowBlur: Math.max(24, size * 0.35), shadowOpacity: 0.85 } : {};
  return (
    <>
      {bg &&
        (chat ? (
          <Bubble x={boxX} w={boxW} h={boxH} fill={ctx.color(bg)} side={chat} ticks={ticks} />
        ) : (
          <>
            {el.outline && <Rect x={boxX + 7} y={11} width={boxW} height={boxH} cornerRadius={Math.min(el.radius ?? 44, boxH / 2)} fill={ctx.color(el.outline)} />}
            <Rect x={boxX} y={0} width={boxW} height={boxH} cornerRadius={Math.min(el.radius ?? 44, boxH / 2)} fill={ctx.color(bg)} stroke={el.outline ? ctx.color(el.outline) : undefined} strokeWidth={6} {...glow} />
          </>
        ))}
      <Text
        x={bg ? boxX + padX : 0}
        y={padding + (bg ? size * 0.03 : 0)}
        width={bg ? boxW - padX * 2 : el.w}
        text={text}
        fontFamily={family}
        fontStyle={weight}
        fontSize={size}
        fill={ctx.color(color)}
        align={el.align}
        lineHeight={lineHeight}
        letterSpacing={letterSpacing}
        wrap={el.oneLine ? "none" : "word"}
        {...(bg ? {} : glow)}
      />
    </>
  );
}

/* ---------------- Shapes ---------------- */

type Tracer = Pick<CanvasRenderingContext2D, "beginPath" | "moveTo" | "lineTo" | "bezierCurveTo" | "arc" | "closePath">;

/** Soft organic blob, in a w×h box. */
function traceBlob(c: Tracer, w: number, h: number) {
  const p = (x: number, y: number) => [x * w, y * h] as const;
  c.beginPath();
  c.moveTo(...p(0.5, 0.02));
  c.bezierCurveTo(...p(0.78, -0.02), ...p(1.0, 0.2), ...p(0.97, 0.46));
  c.bezierCurveTo(...p(0.95, 0.74), ...p(0.82, 0.99), ...p(0.52, 0.98));
  c.bezierCurveTo(...p(0.24, 0.97), ...p(0.02, 0.82), ...p(0.03, 0.52));
  c.bezierCurveTo(...p(0.04, 0.24), ...p(0.2, 0.05), ...p(0.5, 0.02));
  c.closePath();
}

/** Arch: a round top on straight sides, like a window. */
function traceArch(c: Tracer, w: number, h: number) {
  const r = Math.min(w / 2, h);
  const foot = Math.min(40, w / 6);
  c.beginPath();
  c.moveTo(0, h - foot);
  c.lineTo(0, r);
  c.arc(r, r, r, Math.PI, 0);
  c.lineTo(w, h - foot);
  c.arc(w - foot, h - foot, foot, 0, Math.PI / 2);
  c.lineTo(foot, h);
  c.arc(foot, h - foot, foot, Math.PI / 2, Math.PI);
  c.closePath();
}

function traceMask(c: Tracer & { roundRect?: CanvasRenderingContext2D["roundRect"] }, mask: string | null | undefined, w: number, h: number, radius: number) {
  if (mask === "circle") {
    c.beginPath();
    c.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
    c.closePath();
  } else if (mask === "arch") traceArch(c, w, h);
  else if (mask === "blob") traceBlob(c, w, h);
  else {
    c.beginPath();
    (c as CanvasRenderingContext2D).roundRect(0, 0, w, h, radius);
    c.closePath();
  }
}

function ShapeNode({ el, ctx }: { el: ShapeElement; ctx: Ctx }) {
  const fill = ctx.color(el.fill);
  const stroke = el.stroke ? ctx.color(el.stroke) : undefined;
  if (ctx.theme.look === "chat" && el.bubble && el.shape === "rect") return <Bubble w={el.w} h={el.h} fill={fill} side={el.bubble} ticks={el.bubble === "out"} />;
  const r = Math.min(el.w, el.h) / 2;
  const paint = {
    fill,
    stroke,
    strokeWidth: 6,
    ...(el.fill2
      ? { fillLinearGradientStartPoint: el.shape === "circle" ? { x: -r, y: -r } : { x: 0, y: 0 }, fillLinearGradientEndPoint: el.shape === "circle" ? { x: r, y: r } : { x: el.w, y: el.h }, fillLinearGradientColorStops: [0, fill, 1, ctx.color(el.fill2)] }
      : {}),
    ...(el.glow ? { shadowColor: ctx.color(el.glow), shadowBlur: Math.max(30, Math.min(el.w, el.h) * 0.18), shadowOpacity: 0.75 } : {}),
  };
  if (el.shape === "circle") return <Circle x={r} y={r} radius={r} {...paint} />;
  if (el.shape === "arch" || el.shape === "blob") {
    const trace = el.shape === "arch" ? traceArch : traceBlob;
    return (
      <Shape
        width={el.w}
        height={el.h}
        {...paint}
        sceneFunc={(c, shape) => {
          trace(c as unknown as Tracer, el.w, el.h);
          c.fillStrokeShape(shape);
        }}
      />
    );
  }
  return <Rect width={el.w} height={el.h} cornerRadius={Math.min(el.radius ?? 0, el.w / 2, el.h / 2)} {...paint} />;
}

/* ---------------- Stickers ---------------- */

const HEART = "M50 90 C22 70 4 54 4 32 C4 15 17 4 31 4 C41 4 47 10 50 17 C53 10 59 4 69 4 C83 4 96 15 96 32 C96 54 78 70 50 90 Z";
const BUBBLE = "M16 8 H84 Q96 8 96 20 V58 Q96 70 84 70 H46 L24 92 L30 70 H16 Q4 70 4 58 V20 Q4 8 16 8 Z";
const BOLT = "M58 2 L14 56 H44 L36 98 L86 38 H54 Z";

export const STICKERS: { id: string; label: string }[] = [
  { id: "eyes", label: "Yeux" },
  { id: "heart", label: "Cœur" },
  { id: "star", label: "Étoile" },
  { id: "sparkle", label: "Éclat" },
  { id: "flower", label: "Fleur" },
  { id: "bolt", label: "Éclair" },
  { id: "burst", label: "Soleil" },
  { id: "bubble", label: "Bulle" },
  { id: "ticks", label: "Coches" },
  { id: "squiggle", label: "Vague" },
  ...DRAWINGS,
];

/**
 * One emoji in a square, from the vector set, so it stays sharp at any size.
 * An emoji the set does not have is written with the device's own emoji font,
 * which fills the same square.
 */
function Emoji({ value, x, y, size }: { value: string; x: number; y: number; size: number }) {
  const image = useEmoji(value);
  if (image) return <KImage image={image} x={x} y={y} width={size} height={size} sceneFunc={drawPhoto} />;
  if (image === undefined) return null;
  return <Text text={value} x={x - size / 2} y={y} width={size * 2} align="center" fontSize={size} fontFamily={fontFamily("inter")} />;
}

function StickerNode({ el, ctx }: { el: StickerElement; ctx: Ctx }) {
  const ink = ctx.color("$ink");
  const fill = ctx.color(el.color ?? "$c2");
  const w = el.w;
  const r = w / 2;
  if (el.stickerId.startsWith("emoji:")) return <Emoji value={el.stickerId.slice(6)} x={w * 0.07} y={0} size={w * 0.86} />;
  switch (el.stickerId) {
    case "star":
      return <Star x={r} y={r} numPoints={5} innerRadius={r * 0.5} outerRadius={r} fill={fill} lineJoin="round" stroke={fill} strokeWidth={w * 0.06} />;
    case "sparkle":
      return <Star x={r} y={r} numPoints={4} innerRadius={r * 0.3} outerRadius={r} fill={fill} lineJoin="round" stroke={fill} strokeWidth={w * 0.05} />;
    case "burst":
      return <Star x={r} y={r} numPoints={12} innerRadius={r * 0.74} outerRadius={r} fill={fill} lineJoin="round" stroke={fill} strokeWidth={w * 0.04} />;
    case "heart":
      return <Path data={HEART} scaleX={w / 100} scaleY={w / 100} fill={fill} />;
    case "bolt":
      return <Path data={BOLT} scaleX={w / 100} scaleY={w / 100} fill={fill} lineJoin="round" stroke={fill} strokeWidth={5} />;
    case "bubble":
      return (
        <Group>
          <Path data={BUBBLE} scaleX={w / 100} scaleY={w / 100} fill={fill} />
          {[0.32, 0.5, 0.68].map((p) => (
            <Circle key={p} x={w * p} y={w * 0.39} radius={w * 0.055} fill={ink} opacity={0.75} />
          ))}
        </Group>
      );
    case "flower":
      return (
        <Group>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
            return <Circle key={i} x={r + Math.cos(a) * r * 0.5} y={r + Math.sin(a) * r * 0.5} radius={r * 0.42} fill={fill} />;
          })}
          <Circle x={r} y={r} radius={r * 0.3} fill={ctx.color("$bg")} />
        </Group>
      );
    case "eyes":
      // Two googly eyes: the sticker's width covers both.
      return (
        <Group>
          {[0.27, 0.73].map((p) => (
            <Group key={p}>
              <Ellipse x={w * p} y={w * 0.3} radiusX={w * 0.22} radiusY={w * 0.28} fill="#FFFFFF" stroke="#111111" strokeWidth={w * 0.025} />
              <Circle x={w * (p + 0.06)} y={w * 0.34} radius={w * 0.105} fill="#111111" />
            </Group>
          ))}
        </Group>
      );
    case "ticks":
      return <Ticks x={0} y={w * 0.12} size={w} color={el.color ? fill : "#53BDEB"} />;
    case "squiggle": {
      const points: number[] = [];
      for (let i = 0; i <= 8; i++) points.push((w / 8) * i, i % 2 ? w * 0.12 : w * 0.38);
      return <Line points={points} stroke={fill} strokeWidth={w * 0.07} tension={0.5} lineCap="round" lineJoin="round" />;
    }
    default:
      return <Drawing id={el.stickerId} w={w} fill={fill} />;
  }
}

/* ---------------- Images ---------------- */

/**
 * Draws a photo with the browser's best resampling. A slide on screen is much
 * smaller than its photos: shrunk the quick way, fine detail turns jagged.
 */
function drawPhoto(context: Konva.Context, shape: Konva.Shape) {
  context._context.imageSmoothingQuality = "high";
  (shape as Konva.Image)._sceneFunc(context);
}

function ImageNode({ el, ctx }: { el: ImageElement; ctx: Ctx }) {
  const image = useImage(el.url || undefined);
  const crop = useMemo(() => {
    if (!image) return undefined;
    // Cover: crop the image to the element's aspect ratio.
    const target = el.w / el.h;
    const source = image.width / image.height;
    if (source > target) {
      const cw = image.height * target;
      return { x: (image.width - cw) / 2, y: 0, width: cw, height: image.height };
    }
    const ch = image.width / target;
    // Faces sit in the upper part of portraits: keep a little more of the top.
    return { x: 0, y: (image.height - ch) * 0.3, width: image.width, height: ch };
  }, [image, el.w, el.h]);
  const radius = el.mask === "rounded" ? 56 : 0;
  const frame = 16;
  if (!el.url) {
    // Photo slot: visible while editing, left out of previews and exports.
    if (!ctx.editable) return null;
    const pillW = Math.min(el.w - 40, 430);
    const pillH = 96;
    return (
      <>
        <Shape
          width={el.w}
          height={el.h}
          fill="#000000"
          opacity={0.06}
          sceneFunc={(c, shape) => {
            traceMask(c as unknown as Tracer, el.mask, el.w, el.h, radius);
            c.fillStrokeShape(shape);
          }}
        />
        <Group x={(el.w - pillW) / 2} y={(el.h - pillH) / 2}>
          <Rect width={pillW} height={pillH} cornerRadius={pillH / 2} fill="#FFFFFF" shadowColor="#000000" shadowOpacity={0.18} shadowBlur={18} shadowOffsetY={6} />
          <Group x={34} y={26}>
            <Rect x={0} y={8} width={52} height={36} cornerRadius={9} stroke="#151334" strokeWidth={5} />
            <Rect x={16} y={0} width={20} height={10} cornerRadius={3} fill="#151334" />
            <Circle x={26} y={26} radius={9} stroke="#151334" strokeWidth={5} />
          </Group>
          <Text x={104} y={0} width={pillW - 124} height={pillH} verticalAlign="middle" text="Ajouter une photo" fontFamily={fontFamily("inter")} fontStyle="600" fontSize={34} fill="#151334" wrap="none" />
        </Group>
      </>
    );
  }
  return (
    <>
      {el.border && (
        <Shape
          x={-frame}
          y={-frame}
          width={el.w + frame * 2}
          height={el.h + frame * 2}
          fill={ctx.color(el.border)}
          sceneFunc={(c, shape) => {
            traceMask(c as unknown as Tracer, el.mask, el.w + frame * 2, el.h + frame * 2, radius + frame);
            c.fillStrokeShape(shape);
          }}
        />
      )}
      <Group clipFunc={(c) => traceMask(c as unknown as Tracer, el.mask, el.w, el.h, radius)}>
        {image ? <KImage image={image} width={el.w} height={el.h} crop={crop} sceneFunc={drawPhoto} /> : <Rect width={el.w} height={el.h} fill={ctx.color("$card")} opacity={0.5} />}
      </Group>
    </>
  );
}

/* ---------------- Charts ---------------- */

function ChartNode({ el, ctx, data }: { el: ChartElement; ctx: Ctx; data: { label: string; value: number }[] }) {
  const [c0, c1, c2] = [el.colors[0] ?? "$card", el.colors[1] ?? "$accent", el.colors[2] ?? "$ink"].map(ctx.color);
  const ink = ctx.color("$ink");
  const bodyKey = resolveFont("$body", ctx.theme);
  const displayKey = resolveFont("$display", ctx.theme);
  const body = fontFamily(bodyKey);
  const display = fontFamily(displayKey);
  const bodyWeight = resolveWeight("$body", ctx.theme);
  const displayWeight = resolveWeight("$display", ctx.theme);
  const up = (text: string) => (ctx.theme.uppercase ? text.toUpperCase() : text);
  /** Display text on one line, shrunk to its width. */
  const fit = (text: string, size: number, width: number) =>
    fitSize({ text, family: display, weight: displayWeight, size, width, lineHeight: 1, letterSpacing: 0 }, undefined, true, ctx.fonts);
  if (!data.length) return ctx.editable ? <Rect width={el.w} height={el.h} stroke={ink} dash={[16, 12]} strokeWidth={4} opacity={0.4} /> : null;

  if (el.chart === "bar" || el.chart === "hours") {
    const n = data.length;
    const gap = el.chart === "hours" ? 8 : 16;
    const labelH = 60;
    const barW = (el.w - gap * (n - 1)) / n;
    const max = Math.max(1, ...data.map((d) => d.value));
    const maxIndex = data.findIndex((d) => d.value === max);
    const chartH = el.h - labelH - 80;
    return (
      <Group>
        {data.map((d, i) => {
          const h = Math.max(10, (d.value / max) * chartH);
          const x = i * (barW + gap);
          const y = 80 + chartH - h;
          const showLabel = el.chart === "bar" || i % 6 === 0 || i === 23;
          return (
            <Group key={i}>
              <Rect x={x} y={y} width={barW} height={h} cornerRadius={Math.min(barW / 2, 22)} fill={i === maxIndex ? c1 : c0} opacity={i === maxIndex ? 1 : 0.22} />
              {showLabel && (
                <Text x={x - 30} y={el.h - labelH + 16} width={barW + 60} align="center" text={el.chart === "hours" ? `${d.label} h` : d.label} fontFamily={body} fontStyle={bodyWeight} fontSize={el.chart === "hours" ? 30 : 36} fill={c2} opacity={0.75} />
              )}
              {i === maxIndex && (
                <Text x={x - 140} y={y - 64} width={barW + 280} align="center" text={formatShort(d.value)} fontFamily={display} fontStyle={displayWeight} fontSize={50} fill={c2} />
              )}
            </Group>
          );
        })}
      </Group>
    );
  }

  if (el.chart === "ranking") {
    const rows = data.slice(0, 5);
    const gap = 22;
    const rowH = Math.min(150, (el.h - gap * (rows.length - 1)) / rows.length);
    const max = Math.max(1, ...rows.map((d) => d.value));
    const chat = ctx.theme.look === "chat";
    return (
      <Group>
        {rows.map((d, i) => {
          const y = i * (rowH + gap);
          const first = i === 0;
          const fill = first ? c1 : c0;
          const textColor = onColor(fill);
          // Rows shrink with the value, so the list reads as a chart.
          const rowW = el.w * (0.62 + 0.38 * (d.value / max));
          const value = formatShort(d.value);
          const valueSize = fit(value, rowH * 0.34, 240);
          const name = up(d.label);
          const nameW = rowW - rowH * 1.05 - 270;
          const nameSize = fit(name, rowH * 0.36, nameW);
          return (
            <Group key={i} y={y}>
              {chat ? <Bubble w={rowW} h={rowH} fill={fill} side={first ? "out" : "in"} /> : <Rect width={rowW} height={rowH} cornerRadius={rowH / 2} fill={fill} />}
              <Circle x={rowH * 0.5} y={rowH / 2} radius={rowH * 0.3} fill={textColor} opacity={first ? 1 : 0.1} />
              <Text x={0} y={rowH / 2 - rowH * 0.15} width={rowH} align="center" text={String(i + 1)} fontFamily={display} fontStyle={displayWeight} fontSize={rowH * 0.3} fill={first ? fill : textColor} />
              <Text x={rowH * 0.98} y={rowH / 2 - nameSize * 0.5} width={nameW} text={name} fontFamily={display} fontStyle={displayWeight} fontSize={nameSize} fill={textColor} wrap="none" />
              <Text x={rowW - 280} y={rowH / 2 - valueSize * 0.5} width={240} align="right" text={value} fontFamily={display} fontStyle={displayWeight} fontSize={valueSize} fill={textColor} opacity={0.8} wrap="none" />
            </Group>
          );
        })}
      </Group>
    );
  }

  if (el.chart === "emoji-cloud") {
    const slots = [
      [0.5, 0.36, 0.42],
      [0.17, 0.16, 0.2],
      [0.84, 0.18, 0.22],
      [0.16, 0.66, 0.18],
      [0.84, 0.64, 0.19],
      [0.36, 0.84, 0.15],
      [0.66, 0.86, 0.15],
      [0.5, 0.06, 0.12],
    ];
    const unit = Math.min(el.w, el.h);
    return (
      <Group>
        {data.slice(0, slots.length).map((d, i) => {
          const [cx, cy, s] = slots[i];
          const size = unit * s;
          return (
            <Group key={i}>
              <Emoji value={d.label} x={el.w * cx - size / 2} y={el.h * cy - size / 2} size={size} />
              {i < 3 && (
                <Text x={el.w * cx - 150} y={el.h * cy + size * 0.58} width={300} align="center" text={`×${formatShort(d.value)}`} fontFamily={display} fontStyle={displayWeight} fontSize={i === 0 ? 56 : 38} fill={c0} />
              )}
            </Group>
          );
        })}
      </Group>
    );
  }

  if (el.chart === "heatmap") {
    // Twelve small calendars; weeks start on Monday.
    const months = new Map<string, { day: number; value: number }[]>();
    for (const d of data) {
      const key = d.label.slice(0, 7);
      const list = months.get(key) ?? [];
      list.push({ day: Number(d.label.slice(8, 10)), value: d.value });
      months.set(key, list);
    }
    const keys = [...months.keys()].sort().slice(0, 12);
    const gapX = 36;
    const gapY = 26;
    const labelH = 46;
    const gap = 6;
    // Three or four months per row: whichever leaves the largest squares.
    const layout = (cols: number) => {
      const rowsCount = Math.ceil(keys.length / cols);
      const blockW = (el.w - gapX * (cols - 1)) / cols;
      const blockH = (el.h - gapY * (rowsCount - 1)) / rowsCount;
      return { cols, blockW, blockH, cell: Math.floor(Math.min((blockW - gap * 6) / 7, (blockH - labelH - gap * 5) / 6)) };
    };
    const { cols, blockW, blockH, cell } = [layout(3), layout(4)].sort((a, b) => b.cell - a.cell)[0];
    const gridW = cell * 7 + gap * 6;
    // Four shades by quartile of the active days, so one record day does not dim all the others.
    const active = data.map((d) => d.value).filter((value) => value > 0).sort((x, y) => x - y);
    const cuts = [0.25, 0.5, 0.75].map((q) => active[Math.floor(q * active.length)] ?? 0);
    const level = (value: number) => (value <= 0 ? 0 : 1 + cuts.filter((cut) => value > cut).length);
    const opacities = [0.12, 0.35, 0.55, 0.78, 1];
    return (
      <Group>
        {keys.map((key, index) => {
          const [year, month] = key.split("-").map(Number);
          // Monday = 0.
          const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
          const bx = (index % cols) * (blockW + gapX) + (blockW - gridW) / 2;
          const by = Math.floor(index / cols) * (blockH + gapY);
          return (
            <Group key={key} x={bx} y={by}>
              <Text x={0} y={0} width={gridW} text={up(MONTH_SHORT[month - 1] ?? "")} fontFamily={body} fontStyle="700" fontSize={30} fill={c2} opacity={0.7} />
              {(months.get(key) ?? []).map((d) => {
                const slot = offset + d.day - 1;
                const lv = level(d.value);
                return (
                  <Rect
                    key={d.day}
                    x={(slot % 7) * (cell + gap)}
                    y={labelH + Math.floor(slot / 7) * (cell + gap)}
                    width={cell}
                    height={cell}
                    cornerRadius={Math.max(4, cell * 0.22)}
                    fill={lv === 0 ? c0 : c1}
                    opacity={opacities[lv]}
                  />
                );
              })}
            </Group>
          );
        })}
      </Group>
    );
  }

  if (el.chart === "split") {
    const [a, b] = data;
    const total = Math.max(1, a.value + (b?.value ?? 0));
    const barY = el.h * 0.4;
    const barH = el.h * 0.42;
    const gapX = 14;
    const aw = Math.min(el.w - barH - gapX, Math.max(barH * 1.6, (el.w * a.value) / total));
    const bw = el.w - aw - gapX;
    const half = el.w / 2 - 20;
    const nameA = up(a.label);
    const nameB = up(b?.label ?? "");
    const sizeA = fit(nameA, 64, half);
    const sizeB = fit(nameB, 64, half);
    const pctSize = Math.min(96, barH * 0.5);
    return (
      <Group>
        <Text x={0} y={0} width={half} text={nameA} fontFamily={display} fontStyle={displayWeight} fontSize={sizeA} fill={c2} wrap="none" />
        {b && <Text x={el.w - half} y={0} width={half} align="right" text={nameB} fontFamily={display} fontStyle={displayWeight} fontSize={sizeB} fill={c2} wrap="none" />}
        <Rect x={0} y={barY} width={aw} height={barH} cornerRadius={barH / 2} fill={c0} />
        {b && <Rect x={aw + gapX} y={barY} width={bw} height={barH} cornerRadius={barH / 2} fill={c1} />}
        <Text x={0} y={barY + barH / 2 - pctSize * 0.5} width={aw} align="center" text={`${a.value} %`} fontFamily={display} fontStyle={displayWeight} fontSize={pctSize} fill={onColor(c0)} wrap="none" />
        {b && <Text x={aw + gapX} y={barY + barH / 2 - pctSize * 0.5} width={bw} align="center" text={`${b.value} %`} fontFamily={display} fontStyle={displayWeight} fontSize={pctSize} fill={onColor(c1)} wrap="none" />}
      </Group>
    );
  }
  return null;
}

const MONTH_SHORT = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

/** Black or white, whichever reads on this color. */
function onColor(hex: string) {
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  if (!m) return "#111111";
  const n = parseInt(m[1], 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.58 ? "#111111" : "#FFFFFF";
}

function formatShort(n: number) {
  return Math.round(n).toLocaleString("fr-FR").replace(/[\s  ]/g, " ");
}

/* ---------------- Background ---------------- */

function Background({ slide, ctx }: { slide: Slide; ctx: Ctx }) {
  const bg = ctx.color(slide.background.color);
  const image = useImage(slide.background.imageUrl);
  const pattern = slide.background.pattern ?? ctx.theme.pattern;
  const crop = useMemo(() => {
    if (!image) return undefined;
    const target = CANVAS_W / CANVAS_H;
    const source = image.width / image.height;
    if (source > target) {
      const cw = image.height * target;
      return { x: (image.width - cw) / 2, y: 0, width: cw, height: image.height };
    }
    const ch = image.width / target;
    return { x: 0, y: (image.height - ch) / 2, width: image.width, height: ch };
  }, [image]);
  return (
    <Group>
      <Rect name="bg" width={CANVAS_W} height={CANVAS_H} fill={bg} />
      {image && <KImage name="bg" image={image} width={CANVAS_W} height={CANVAS_H} crop={crop} sceneFunc={drawPhoto} />}
      {image && <Rect name="bg" width={CANVAS_W} height={CANVAS_H} fill="#000000" opacity={0.42} />}
      <Group listening={false}>
        <Pattern kind={image ? "none" : pattern} ink={ctx.color("$ink")} soft={ctx.color("$card")} accent={ctx.color("$accent")} palette={ctx.theme.palette} seed={slide.id} />
      </Group>
    </Group>
  );
}

/** "#RRGGBB" with an alpha, for gradients. */
function withAlpha(hex: string, alpha: number) {
  const n = Number.parseInt(hex.replace("#", "").slice(0, 6), 16);
  if (Number.isNaN(n)) return hex;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function seeded(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
  return () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) | 0;
    return ((h >>> 0) % 10000) / 10000;
  };
}

function Pattern({ kind, ink, soft, accent, palette, seed }: { kind: string; ink: string; soft: string; accent: string; palette: string[]; seed: string }) {
  const nodes = useMemo(() => {
    const rand = seeded(seed);
    const out: React.ReactNode[] = [];
    if (kind === "dots") {
      for (let y = 60; y < CANVAS_H; y += 90) for (let x = 60; x < CANVAS_W; x += 90) out.push(<Circle key={`${x}-${y}`} x={x + ((y / 90) % 2) * 45} y={y} radius={6} fill={ink} opacity={0.08} />);
    } else if (kind === "lines") {
      for (let i = 0; i < 7; i++) {
        const x = rand() * CANVAS_W;
        const y = rand() * CANVAS_H;
        const len = 120 + rand() * 220;
        out.push(<Line key={i} points={[x, y, x + len, y - len * 0.45]} stroke={ink} strokeWidth={7} lineCap="round" opacity={0.12} />);
      }
    } else if (kind === "snow") {
      for (let i = 0; i < 70; i++) out.push(<Circle key={i} x={rand() * CANVAS_W} y={rand() * CANVAS_H} radius={4 + rand() * 9} fill="#FFFFFF" opacity={0.35 + rand() * 0.3} />);
    } else if (kind === "cells") {
      // A loose contribution graph: a few squares lit along a grid.
      for (let y = 30; y < CANVAS_H; y += 68) {
        for (let x = 30; x < CANVAS_W; x += 68) {
          const roll = rand();
          if (roll < 0.86) continue;
          out.push(<Rect key={`${x}-${y}`} x={x} y={y} width={52} height={52} cornerRadius={10} fill={roll > 0.95 ? accent : ink} opacity={roll > 0.95 ? 0.16 : 0.06} />);
        }
      }
    } else if (kind === "grid") {
      for (let x = 0; x <= CANVAS_W; x += 120) out.push(<Line key={`v${x}`} points={[x, 0, x, CANVAS_H]} stroke={ink} strokeWidth={2} opacity={0.08} />);
      for (let y = 0; y <= CANVAS_H; y += 120) out.push(<Line key={`h${y}`} points={[0, y, CANVAS_W, y]} stroke={ink} strokeWidth={2} opacity={0.08} />);
    } else if (kind === "rays") {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        out.push(<Line key={i} points={[CANVAS_W / 2, CANVAS_H / 2, CANVAS_W / 2 + Math.cos(a) * 1600, CANVAS_H / 2 + Math.sin(a) * 1600]} stroke={ink} strokeWidth={30} opacity={0.05} />);
      }
    } else if (kind === "wax") {
      for (let i = 0; i < 9; i++) {
        const x = rand() * CANVAS_W;
        const y = rand() * CANVAS_H;
        for (let r = 30; r <= 120; r += 30) out.push(<Circle key={`${i}-${r}`} x={x} y={y} radius={r} stroke={ink} strokeWidth={6} opacity={0.12} />);
      }
    } else if (kind === "waves") {
      // Thick wavy stripes running down the slide.
      const tilt = rand() > 0.5 ? 1 : -1;
      for (let i = -3; i < 12; i++) {
        const points: number[] = [];
        for (let y = -100; y <= CANVAS_H + 100; y += 160) points.push(i * 190 + tilt * y * 0.32 + Math.sin(y / 300 + i) * 70, y);
        out.push(<Line key={i} points={points} stroke={soft} strokeWidth={78} tension={0.5} opacity={0.2} lineCap="round" />);
      }
    } else if (kind === "blobs") {
      out.push(<Circle key="a" x={CANVAS_W * (0.75 + rand() * 0.25)} y={CANVAS_H * (0.02 + rand() * 0.12)} radius={360 + rand() * 80} fill={soft} opacity={0.14} />);
      out.push(<Circle key="b" x={CANVAS_W * (rand() * 0.2)} y={CANVAS_H * (0.9 + rand() * 0.1)} radius={420 + rand() * 80} fill={accent} opacity={0.16} />);
    } else if (kind === "glow") {
      // Light behind the slide, like a screen glowing in the dark.
      const halo = (key: string, x: number, y: number, radius: number, color: string, strength: number) => (
        <Circle key={key} x={x} y={y} radius={radius} fillRadialGradientStartRadius={0} fillRadialGradientEndRadius={radius} fillRadialGradientColorStops={[0, withAlpha(color, strength), 1, withAlpha(color, 0)]} />
      );
      out.push(halo("a", CANVAS_W * (0.3 + rand() * 0.4), CANVAS_H * 0.82, 1000, palette[0], 0.42));
      out.push(halo("b", CANVAS_W * (rand() > 0.5 ? 0.95 : 0.05), CANVAS_H * (0.15 + rand() * 0.2), 700, palette[1], 0.22));
    } else if (kind === "confetti") {
      for (let i = 0; i < 46; i++) {
        out.push(<Rect key={i} x={rand() * CANVAS_W} y={rand() * CANVAS_H} width={18 + rand() * 20} height={10 + rand() * 8} cornerRadius={5} rotation={rand() * 180} fill={palette[i % palette.length]} opacity={0.75} />);
      }
    } else if (kind === "chat") {
      // Faint doodles, like a chat wallpaper.
      const stroke = { stroke: ink, strokeWidth: 4, opacity: 0.07, lineCap: "round" as const, lineJoin: "round" as const };
      let i = 0;
      for (let y = 90; y < CANVAS_H; y += 170) {
        for (let x = 80 + ((y / 170) % 2) * 85; x < CANVAS_W; x += 170) {
          const px = x + (rand() - 0.5) * 50;
          const py = y + (rand() - 0.5) * 50;
          const k = Math.floor(rand() * 5);
          const key = i++;
          if (k === 0) out.push(<Path key={key} x={px - 22} y={py - 22} data={HEART} scaleX={0.44} scaleY={0.44} rotation={(rand() - 0.5) * 40} {...stroke} strokeWidth={9} />);
          else if (k === 1) out.push(<Path key={key} x={px - 24} y={py - 24} data={BUBBLE} scaleX={0.48} scaleY={0.48} {...stroke} strokeWidth={8} />);
          else if (k === 2) out.push(<Star key={key} x={px} y={py} numPoints={5} innerRadius={11} outerRadius={24} rotation={rand() * 60} {...stroke} />);
          else if (k === 3) out.push(<Circle key={key} x={px} y={py} radius={18} {...stroke} />);
          else out.push(<Line key={key} points={[px - 20, py, px - 7, py - 12, px + 7, py + 12, px + 20, py]} tension={0.5} {...stroke} />);
        }
      }
    }
    return out;
  }, [kind, ink, soft, accent, palette, seed]);
  return <>{nodes}</>;
}

/* ---------------- Chrome: chat header and input bar, or a discreet footer ---------------- */

const CREDIT = `Fait avec WrapCraft${SITE_HOST ? ` · ${SITE_HOST}` : ""}`;

function Chrome({ ctx, title, watermark }: { ctx: Ctx; title: string; watermark: WatermarkMode }) {
  const bodyKey = resolveFont("$body", ctx.theme);
  const body = fontFamily(bodyKey);
  const display = fontFamily(resolveFont("$display", ctx.theme));
  const displayWeight = resolveWeight("$display", ctx.theme);
  const ink = ctx.color("$ink");

  if (ctx.theme.look === "chat") {
    const bar = ctx.color("$card");
    const barInk = ctx.color("$cardInk");
    const green = "#25D366";
    const name = title || "WrapCraft";
    const message = watermark === "none" ? "Message" : CREDIT;
    return (
      <Group listening={false}>
        {/* Header */}
        <Rect width={CANVAS_W} height={150} fill={bar} />
        <Line points={[62, 52, 40, 75, 62, 98]} stroke={barInk} strokeWidth={7} lineCap="round" lineJoin="round" />
        <Circle x={140} y={75} radius={44} fill={green} />
        <Text x={96} y={50} width={88} align="center" text={name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 1).toUpperCase() || "W"} fontFamily={display} fontStyle={displayWeight} fontSize={50} fill="#FFFFFF" />
        <Text x={208} y={36} width={640} text={name} fontFamily={body} fontStyle="700" fontSize={40} fill={barInk} wrap="none" ellipsis />
        <Text x={208} y={86} width={640} text="en ligne" fontFamily={body} fontSize={28} fill={barInk} opacity={0.6} />
        {[52, 75, 98].map((y) => (
          <Circle key={y} x={1020} y={y} radius={5} fill={barInk} />
        ))}
        {/* Input bar */}
        <Rect x={36} y={1776} width={872} height={100} cornerRadius={50} fill={bar} />
        <Text x={84} y={1806} width={780} text={message} fontFamily={body} fontSize={38} fill={barInk} opacity={watermark === "none" ? 0.45 : 0.8} wrap="none" ellipsis />
        <Circle x={984} y={1826} radius={50} fill={green} />
        <Rect x={971} y={1798} width={26} height={40} cornerRadius={13} fill="#FFFFFF" />
        <Path data="M962 1826 a22 22 0 0 0 44 0" stroke="#FFFFFF" strokeWidth={6} lineCap="round" />
        <Line points={[984, 1848, 984, 1858]} stroke="#FFFFFF" strokeWidth={6} lineCap="round" />
      </Group>
    );
  }

  // The GitHub styles sit in a code window: a title bar with its three dots.
  const windowBar =
    ctx.theme.look === "code" ? (
      <Group listening={false}>
        <Rect width={CANVAS_W} height={112} fill={ctx.color("$card")} />
        {["#FF5F57", "#FEBC2E", "#28C840"].map((fill, i) => (
          <Circle key={fill} x={66 + i * 46} y={56} radius={15} fill={fill} />
        ))}
        <Text x={220} y={38} width={CANVAS_W - 440} align="center" text={title} fontFamily={display} fontStyle="500" fontSize={32} fill={ctx.color("$cardInk")} opacity={0.7} wrap="none" ellipsis />
      </Group>
    ) : null;

  if (watermark === "full") {
    const text = `✦ ${CREDIT}`;
    const size = 36;
    const m = measureText({ text, family: body, weight: "600", size, width: 1000, lineHeight: 1, letterSpacing: 0 }, "none");
    const w = m.maxLine + 64;
    const h = size + 40;
    return (
      <>
        {windowBar}
        <Group x={(CANVAS_W - w) / 2} y={CANVAS_H - h - 70} listening={false}>
          <Rect width={w} height={h} cornerRadius={h / 2} fill={ink} />
          <Text x={0} y={20} width={w} align="center" text={text} fontFamily={body} fontStyle="600" fontSize={size} fill={ctx.color("$bg")} />
        </Group>
      </>
    );
  }

  if (windowBar) {
    return (
      <>
        {windowBar}
        {watermark === "credit" && <Text x={90} y={1836} width={CANVAS_W - 180} align="center" text="$ fait avec wrapcraft" fontFamily={display} fontStyle="500" fontSize={26} fill={ink} opacity={0.55} listening={false} />}
      </>
    );
  }

  // The wrap's name as a small signature, like a brand mark at the foot of a poster.
  const mark = ctx.theme.uppercase ? title.toUpperCase() : title;
  if (ctx.theme.markOnTop) {
    const credit = watermark === "credit";
    if (!title && !credit) return null;
    const titleW = title ? measureText({ text: mark, family: display, weight: displayWeight, size: 34, width: 2000, lineHeight: 1, letterSpacing: 0 }, "none").maxLine : 0;
    const creditW = credit ? measureText({ text: "fait avec wrapcraft", family: body, weight: "normal", size: 22, width: 2000, lineHeight: 1, letterSpacing: 1 }, "none").maxLine : 0;
    const w = Math.min(CANVAS_W - 120, Math.max(titleW, creditW) + 88);
    const h = title && credit ? 112 : 76;
    const y = CANVAS_H - h - 44;
    return (
      <Group x={(CANVAS_W - w) / 2} y={y} listening={false}>
        <Rect width={w} height={h} cornerRadius={h / 2} fill={ctx.color("$bg")} opacity={0.94} />
        {title && <Text x={44} y={credit ? 20 : 21} width={w - 88} align="center" text={mark} fontFamily={display} fontStyle={displayWeight} fontSize={34} fill={ink} wrap="none" ellipsis />}
        {credit && <Text x={44} y={title ? 66 : 27} width={w - 88} align="center" text="fait avec wrapcraft" fontFamily={body} fontSize={22} fill={ink} opacity={0.6} letterSpacing={1} />}
      </Group>
    );
  }
  return (
    <Group listening={false}>
      {title && <Text x={90} y={1792} width={CANVAS_W - 180} align="center" text={mark} fontFamily={display} fontStyle={displayWeight} fontSize={38} fill={ink} wrap="none" ellipsis />}
      {watermark === "credit" && <Text x={90} y={1846} width={CANVAS_W - 180} align="center" text="fait avec wrapcraft" fontFamily={body} fontSize={24} fill={ink} opacity={0.55} letterSpacing={1} />}
    </Group>
  );
}
