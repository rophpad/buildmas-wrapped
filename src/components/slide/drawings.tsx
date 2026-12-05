"use client";

import type { ReactNode } from "react";
import { Circle, Ellipse, Group, Path, Rect, Star } from "react-konva";

/*
 * Drawings in thick black lines, like stickers cut from a comic: the
 * basketball set, then a smiley and a spiky star. Each is drawn in a 100 × 100 box and scaled to its size;
 * `fill` colours the part that takes the sticker's colour (the jersey, the
 * shoe, the whistle), the rest keeps its own colours.
 */

const INK = "#111111";
const WHITE = "#FFFFFF";
const RED = "#E8472F";
const GOLD = "#F5C63B";
const line = { stroke: INK, lineCap: "round" as const, lineJoin: "round" as const };

export const DRAWINGS: { id: string; label: string }[] = [
  { id: "ball", label: "Ballon" },
  { id: "hoop", label: "Panier" },
  { id: "sneaker", label: "Basket" },
  { id: "jersey", label: "Maillot" },
  { id: "hand", label: "Main" },
  { id: "whistle", label: "Sifflet" },
  { id: "trophy", label: "Coupe" },
  { id: "stopwatch", label: "Chrono" },
  { id: "smiley", label: "Smiley" },
  { id: "spike", label: "Étoile vive" },
];

function art(id: string, fill: string): ReactNode {
  switch (id) {
    case "ball":
      return (
        <>
          <Circle x={50} y={50} radius={44} fill="#F28C28" {...line} strokeWidth={5} />
          <Path data="M50 6 V94 M6 50 H94 M19 19 C38 38 38 62 19 81 M81 19 C62 38 62 62 81 81" {...line} strokeWidth={4} />
          <Path data="M21 37 C25 28 32 21 41 17" stroke={WHITE} strokeWidth={4} lineCap="round" />
        </>
      );
    case "hoop":
      return (
        <>
          <Rect x={10} y={4} width={80} height={56} cornerRadius={7} fill={WHITE} {...line} strokeWidth={5} />
          <Rect x={37} y={24} width={26} height={22} cornerRadius={2} stroke={RED} strokeWidth={4} lineJoin="round" />
          <Path data="M27 64 L36 96 H64 L73 64 Z" fill={WHITE} {...line} strokeWidth={4} />
          <Path data="M39 64 L44 96 M50 64 V96 M61 64 L56 96 M30 75 H70 M33 86 H67" {...line} strokeWidth={3} />
          <Rect x={22} y={56} width={56} height={10} cornerRadius={5} fill={RED} {...line} strokeWidth={4} />
        </>
      );
    case "sneaker":
      return (
        <>
          <Path data="M14 72 V26 C14 21 17 18 22 18 H36 C40 18 42 21 42 25 C43 37 50 43 62 47 C77 52 90 56 92 72 Z" fill={fill} {...line} strokeWidth={5} />
          <Path data="M70 50 C81 54 90 59 92 72 H67 C65 63 66 56 70 50 Z" fill={WHITE} {...line} strokeWidth={4} />
          <Path data="M45 37 L54 31 M50 44 L60 38 M57 49 L66 44" {...line} strokeWidth={4} />
          <Circle x={27} y={38} radius={7} fill={WHITE} {...line} strokeWidth={3.5} />
          <Rect x={8} y={70} width={88} height={14} cornerRadius={7} fill={WHITE} {...line} strokeWidth={5} />
        </>
      );
    case "jersey":
      return (
        <>
          <Path data="M30 8 C30 22 70 22 70 8 H84 C84 22 88 30 94 35 V94 H6 V35 C12 30 16 22 16 8 Z" fill={fill} {...line} strokeWidth={5} />
          <Path data="M6 83 H94" {...line} strokeWidth={4} />
        </>
      );
    case "hand":
      return (
        <>
          <Rect x={5} y={46} width={12} height={32} cornerRadius={6} rotation={-38} offsetX={0} fill={WHITE} {...line} strokeWidth={5} />
          {[
            [25, 20],
            [37, 10],
            [49, 12],
            [61, 22],
          ].map(([x, y]) => (
            <Rect key={x} x={x} y={y} width={12} height={50} cornerRadius={6} fill={WHITE} {...line} strokeWidth={5} />
          ))}
          <Rect x={22} y={48} width={54} height={42} cornerRadius={14} fill={WHITE} {...line} strokeWidth={5} />
          <Rect x={27.5} y={45} width={43} height={14} fill={WHITE} />
          <Path data="M37 58 V50 M49 58 V50 M61 58 V52" {...line} strokeWidth={3.5} />
          <Rect x={27} y={84} width={44} height={12} cornerRadius={5} fill={fill} {...line} strokeWidth={4} />
        </>
      );
    case "whistle":
      return (
        <>
          <Circle x={20} y={28} radius={9} {...line} strokeWidth={5} />
          <Path data="M38 34 H88 C91 34 92 36 92 38 V50 C92 52 91 54 88 54 H63 C64 56 64 58 64 60 A26 26 0 1 1 38 34 Z" fill={fill} {...line} strokeWidth={5} />
          <Rect x={54} y={34} width={12} height={9} fill={INK} />
          <Circle x={38} y={60} radius={8} fill={INK} />
        </>
      );
    case "trophy":
      return (
        <>
          <Path data="M28 18 H17 C12 18 12 23 12 27 C12 37 20 43 31 43 M72 18 H83 C88 18 88 23 88 27 C88 37 80 43 69 43" {...line} strokeWidth={5} />
          <Rect x={44} y={56} width={12} height={20} fill={GOLD} {...line} strokeWidth={5} />
          <Path data="M28 10 H72 V34 C72 50 62 59 50 59 C38 59 28 50 28 34 Z" fill={GOLD} {...line} strokeWidth={5} />
          <Rect x={28} y={76} width={44} height={14} cornerRadius={4} fill={GOLD} {...line} strokeWidth={5} />
          <Star x={50} y={32} numPoints={5} innerRadius={5} outerRadius={11} fill={WHITE} {...line} strokeWidth={3} />
        </>
      );
    case "stopwatch":
      return (
        <>
          <Rect x={44} y={10} width={12} height={16} fill={INK} />
          <Rect x={36} y={4} width={28} height={10} cornerRadius={5} fill={RED} {...line} strokeWidth={4} />
          <Path data="M77 31 L84 24" {...line} strokeWidth={7} />
          <Circle x={50} y={58} radius={35} fill={WHITE} {...line} strokeWidth={5} />
          <Path data="M50 29 V35 M50 81 V87 M21 58 H27 M73 58 H79" {...line} strokeWidth={4} />
          <Path data="M50 58 V38" {...line} strokeWidth={5} />
          <Path data="M50 58 L65 67" stroke={RED} strokeWidth={5} lineCap="round" />
          <Circle x={50} y={58} radius={4.5} fill={INK} />
        </>
      );
    case "smiley":
      return (
        <>
          <Circle x={50} y={50} radius={47} fill={fill} />
          <Ellipse x={37} y={40} radiusX={4.5} radiusY={7.5} fill={INK} />
          <Ellipse x={63} y={40} radiusX={4.5} radiusY={7.5} fill={INK} />
          <Path data="M27 57 C35 74 65 74 73 57" {...line} strokeWidth={5} />
        </>
      );
    case "spike":
      return <Star x={50} y={50} numPoints={12} innerRadius={30} outerRadius={49} fill={fill} />;
    default:
      return null;
  }
}

export function Drawing({ id, w, fill }: { id: string; w: number; fill: string }) {
  const body = art(id, fill);
  if (!body) return null;
  return (
    <Group scaleX={w / 100} scaleY={w / 100}>
      {body}
    </Group>
  );
}
