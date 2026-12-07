import type { ChatStats } from "@/lib/stats/compute";
import { BASKET_SAMPLE, generateBasketWrap } from "./basket";
import { generateWrap } from "./generate";
import { FORMS, generateManualWrap, type ManualKind } from "./manual";
import { DEVFEST_SAMPLE, generateDevfestWrap } from "./devfest";
import type { Wrap } from "./types";
import { generateVibeWrap, VIBE_SAMPLE } from "./vibe";

/** A made-up couple, to show finished wraps on the landing page. */
const SAMPLE_STATS: ChatStats = {
  period: { from: "2026-01-01", to: "2026-12-31" },
  totalMessages: 48213,
  totalWords: 301220,
  activeDays: 351,
  daysInPeriod: 365,
  perMonth: [3100, 3420, 4980, 3800, 3650, 3900, 4100, 4800, 3500, 3920, 4410, 4633].map((value, i) => ({
    label: `2026-${String(i + 1).padStart(2, "0")}`,
    value,
  })),
  perHour: [900, 420, 180, 60, 30, 80, 600, 1700, 2100, 1900, 1800, 2000, 2600, 2300, 1900, 1800, 2000, 2300, 2700, 3100, 3600, 4200, 4900, 3700],
  perWeekday: [6800, 6900, 7000, 7100, 7400, 6500, 6513],
  busiestMonth: { label: "2026-03", value: 4980 },
  busiestDay: { label: "2026-02-14", value: 612 },
  favoriteHour: 22,
  morningDays: 340,
  medianReplyMs: 95_000,
  longestStreak: { days: 87, from: "2026-06-02", to: "2026-08-27" },
  nightMessages: 1590,
  topEmojis: [
    { label: "😂", value: 3204 },
    { label: "❤️", value: 2210 },
    { label: "🥰", value: 1203 },
    { label: "😘", value: 980 },
    { label: "🙏", value: 512 },
    { label: "😭", value: 433 },
    { label: "🔥", value: 301 },
    { label: "👀", value: 250 },
  ],
  topWords: [
    { label: "bébé", value: 1840 },
    { label: "demain", value: 912 },
    { label: "manger", value: 640 },
    { label: "maman", value: 512 },
    { label: "cotonou", value: 401 },
  ],
  love: { total: 4120, firstILoveYou: "2026-01-01", firstILoveYouBy: "a" },
  goodNight: 298,
  laughs: 5120,
  media: { voice: 1830, photos: 2100, videos: 340, media: 0, stickers: 900, deleted: 64 },
  people: [
    { id: "a", messages: 25550, pct: 53, words: 160000, morningFirst: 218, firstOfDay: 230, nightMessages: 1100, medianReplyMs: 60_000, replies: 9000, voice: 1100, photos: 1200, videos: 200, media: 0, stickers: 500, deleted: 40, love: 2300, goodNight: 180, laughs: 2900, topEmojis: [], topWords: [] },
    { id: "b", messages: 22663, pct: 47, words: 141220, morningFirst: 122, firstOfDay: 135, nightMessages: 490, medianReplyMs: 240_000, replies: 9000, voice: 730, photos: 900, videos: 140, media: 0, stickers: 400, deleted: 24, love: 1820, goodNight: 118, laughs: 2220, topEmojis: [], topWords: [] },
  ],
  group: { joined: 0, left: 0, subjectChanges: 0, goneIds: [] },
};

export type SampleKind = "couple" | "basket" | "vibe" | "devfest" | ManualKind;

const COUPLE_PHOTO = "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=1200&q=80";

/** A finished example of each kind of wrap, in its own style. */
export function sampleWrap(kind: SampleKind = "couple", themeId?: string, style?: string): Wrap {
  if (kind === "basket") return generateBasketWrap({ id: "sample-basket", values: BASKET_SAMPLE, themeId });
  if (kind === "devfest") return generateDevfestWrap({ id: "sample-devfest", values: DEVFEST_SAMPLE, themeId });
  if (kind === "vibe") return generateVibeWrap({ id: "sample-vibe", values: VIBE_SAMPLE, themeId });
  if (kind !== "couple") return generateManualWrap({ id: `sample-${kind}`, kind, values: FORMS[kind].sample, themeId });
  const wrap = generateWrap({
    id: "sample-wrap",
    type: "couple",
    title: "Awa & Koffi",
    stats: SAMPLE_STATS,
    people: [
      { id: "a", displayName: "Awa" },
      { id: "b", displayName: "Koffi" },
    ],
    themeId,
    style,
  });
  // The cover's photo slot, filled.
  const cover = wrap.slides[0];
  cover.elements = cover.elements.map((el) => (el.kind === "image" && !el.url ? { ...el, url: COUPLE_PHOTO } : el));
  return wrap;
}
