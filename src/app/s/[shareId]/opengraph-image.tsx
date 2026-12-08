import { io } from "next/cache";
import { ImageResponse } from "next/og";
import { giftFor, sharedWrap } from "@/lib/server/wraps";
import { FONTS, swatchFor, themeOf } from "@/lib/wrap/themes";
import type { FontKey } from "@/lib/wrap/types";

// The picture a link preview shows: the wrap's title in its own colours and
// display font, next to a fan of story cards. Nothing else from the wrap is
// drawn (no photos, no names), and a gift stays a surprise.

export const alt = "Un Wrap en stories, fait avec WrapCraft";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BRAND = { coral: "#FF5C39", ink: "#151334", cream: "#FAF5EE" };

/** Google Fonts names of the wrap fonts (FONTS labels are shortened). */
const GOOGLE: Record<FontKey, string> = {
  outfit: "Outfit",
  unbounded: "Unbounded",
  fredoka: "Fredoka",
  inter: "Inter",
  bricolage: "Bricolage Grotesque",
  anton: "Anton",
  archivo: "Archivo Black",
  caveat: "Caveat",
  playfair: "Playfair Display",
  antonio: "Antonio",
  bowlby: "Bowlby One",
  onest: "Onest",
  dosis: "Dosis",
  mono: "JetBrains Mono",
};

type Font = { name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700 | 800 | 900; style: "normal" };

// Fonts are fetched once per server instance. Only the font name goes to
// Google, never the wrap's text. A font that fails to load falls back to the
// renderer's own.
const loaded = new Map<string, Promise<ArrayBuffer | null>>();

function googleFont(family: string, weight: string) {
  const key = `${family}:${weight}`;
  let font = loaded.get(key);
  if (!font) {
    font = (async () => {
      try {
        const css = await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}`).then((r) => (r.ok ? r.text() : ""));
        const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
        if (!url) return null;
        const res = await fetch(url);
        return res.ok ? await res.arrayBuffer() : null;
      } catch {
        return null;
      }
    })();
    loaded.set(key, font);
    // A failure is retried on the next preview rather than kept forever.
    font.then((data) => data || loaded.delete(key));
  }
  return font;
}

async function fonts(display: FontKey): Promise<Font[]> {
  const heavy = FONTS[display].heavy;
  const [title, label] = await Promise.all([googleFont(GOOGLE[display], heavy), googleFont(GOOGLE.bricolage, "700")]);
  const list: Font[] = [];
  if (title) list.push({ name: "Title", data: title, weight: Number(heavy) as Font["weight"], style: "normal" });
  if (label) list.push({ name: "Label", data: label, weight: 700, style: "normal" });
  return list;
}

/** The WrapCraft mark (app/icon.svg). */
const LOGO = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="18" fill="#151334"/><g transform="translate(35.11 46.84) scale(0.902)"><g transform="rotate(45)"><rect x="-17" y="-25.5" width="34" height="51" rx="6" fill="#faf5ee"/></g><g transform="translate(33 7) rotate(45)"><rect x="-17" y="-25.5" width="34" height="51" rx="6" fill="#ff5c39"/></g></g></svg>',
).toString("base64")}`;

function titleSize(text: string) {
  if (text.length <= 12) return 104;
  if (text.length <= 24) return 88;
  if (text.length <= 40) return 72;
  return 58;
}

type Card = { bg: string; ink: string; accent: string; accentInk: string };

/** One story card of the fan. The front one carries the progress bars and a play button (or a gift). */
function StoryCard({ card, front, gift, style }: { card: Card; front?: boolean; gift?: boolean; style: React.CSSProperties }) {
  return (
    <div
      style={{
        position: "absolute",
        width: 250,
        height: 444,
        borderRadius: 30,
        background: card.bg,
        border: `4px solid ${card.ink}22`,
        display: "flex",
        flexDirection: "column",
        padding: 22,
        ...style,
      }}
    >
      {front && (
        <div style={{ display: "flex", gap: 6 }}>
          {[1, 0.45, 0.45, 0.45].map((opacity, i) => (
            <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: card.ink, opacity }} />
          ))}
        </div>
      )}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {front && gift ? (
          <div style={{ position: "relative", width: 120, height: 104, display: "flex" }}>
            <div style={{ position: "absolute", left: 0, top: 26, width: 120, height: 78, borderRadius: 12, background: card.accent }} />
            <div style={{ position: "absolute", left: -8, top: 8, width: 136, height: 30, borderRadius: 10, background: card.accent }} />
            <div style={{ position: "absolute", left: 50, top: 8, width: 20, height: 96, background: card.accentInk }} />
          </div>
        ) : front ? (
          <div style={{ width: 120, height: 120, borderRadius: 60, background: card.accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="52" height="56" viewBox="0 0 52 56" style={{ marginLeft: 10 }}>
              <path d="M6 4 L48 28 L6 52 Z" fill={card.accentInk} stroke={card.accentInk} strokeWidth="6" strokeLinejoin="round" />
            </svg>
          </div>
        ) : (
          <div style={{ width: 96, height: 96, borderRadius: 48, background: card.accent }} />
        )}
      </div>
      {front && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ width: "80%", height: 16, borderRadius: 8, background: card.ink, opacity: 0.85 }} />
          <div style={{ width: "55%", height: 16, borderRadius: 8, background: card.ink, opacity: 0.45 }} />
        </div>
      )}
    </div>
  );
}

function Preview({ title, kicker, bg, ink, accent, accentInk, cards, gift, uppercase }: { title: string; kicker: string; bg: string; ink: string; accent: string; accentInk: string; cards: Card[]; gift?: boolean; uppercase?: boolean }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: bg, position: "relative", overflow: "hidden" }}>
      <div style={{ width: 700, height: "100%", display: "flex", flexDirection: "column", padding: "64px 0 56px 72px" }}>
        <div style={{ display: "flex" }}>
          <div style={{ fontFamily: "Label", fontSize: 26, letterSpacing: 2, padding: "10px 22px", borderRadius: 999, background: accent, color: accentInk }}>{kicker}</div>
        </div>
        <div
          style={{
            fontFamily: "Title",
            fontSize: titleSize(title),
            lineHeight: 1.02,
            color: ink,
            marginTop: 36,
            textTransform: uppercase ? "uppercase" : "none",
            display: "block",
            lineClamp: 3,
          }}
        >
          {title}
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <img src={LOGO} width={56} height={56} alt="" />
          <div style={{ fontFamily: "Label", fontSize: 30, color: ink }}>Fait avec WrapCraft</div>
        </div>
      </div>
      <StoryCard card={cards[2]} style={{ left: 760, top: 118, transform: "rotate(-12deg)" }} />
      <StoryCard card={cards[1]} style={{ left: 900, top: 104, transform: "rotate(10deg)" }} />
      <StoryCard card={cards[0]} front gift={gift} style={{ left: 826, top: 92, transform: "rotate(-2deg)" }} />
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  await io();
  const wrap = await sharedWrap(shareId);

  // A link that is unknown or cut: the plain WrapCraft card.
  if (!wrap) {
    const brand: Card = { bg: BRAND.cream, ink: BRAND.ink, accent: BRAND.coral, accentInk: BRAND.ink };
    return new ImageResponse(
      <Preview title="Votre année en stories" kicker="WRAPCRAFT" bg={BRAND.coral} ink={BRAND.ink} accent={BRAND.ink} accentInk={BRAND.cream} cards={[brand, { ...brand, bg: BRAND.ink, ink: BRAND.cream }, brand]} />,
      { ...size, fonts: await fonts("bricolage") },
    );
  }

  const theme = themeOf(wrap);
  const cover = swatchFor(theme, 0);
  const card = (i: number): Card => {
    const s = swatchFor(theme, i);
    return { bg: s.bg, ink: s.ink, accent: s.accent, accentInk: s.accentInk };
  };
  const gift = Boolean(giftFor(wrap.gift).gift);
  const stories = wrap.slides.filter((slide) => !slide.hidden).length;
  const title = gift ? "Un cadeau vous attend" : (wrap.title.trim() || "Un Wrap pour vous").slice(0, 80);
  const kicker = gift ? "CADEAU" : `WRAP · ${stories} STORIES`;
  return new ImageResponse(
    <Preview
      title={title}
      kicker={kicker}
      bg={cover.bg}
      ink={cover.ink}
      accent={cover.accent}
      accentInk={cover.accentInk}
      cards={[card(1), card(2), card(3)]}
      gift={gift}
      uppercase={theme.uppercase}
    />,
    { ...size, fonts: await fonts(theme.fonts.display) },
  );
}
