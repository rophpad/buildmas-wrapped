import { describe, expect, it } from "vitest";
import { renderSentence } from "@/content/sentences";
import { layoutsFor, SLIDES } from "./generate";
import { restyle } from "./ops";
import { sampleWrap } from "./sample";
import { defaultStyle, ownThemeId, styleOf, stylesFor, themeChoices } from "./styles";
import type { Wrap } from "./types";

const base = (templateId: string) => templateId.split("/")[0];
const photos = (wrap: Wrap) => wrap.slides.flatMap((s) => s.elements.flatMap((e) => (e.kind === "image" && e.url ? [e.url] : [])));

describe("wrap styles", () => {
  it("offers three styles for a couple wrap and one for the others", () => {
    expect(stylesFor("couple").map((s) => s.id)).toEqual(["rendezvous", "neon", "whatsapp"]);
    expect(stylesFor("group")).toHaveLength(1);
    expect(defaultStyle("couple").id).toBe("rendezvous");
  });

  it("counts a couple wrap made before styles as a WhatsApp one", () => {
    expect(styleOf({ type: "couple" })).toBe("whatsapp");
    expect(styleOf({ type: "couple", style: "neon" })).toBe("neon");
  });

  it.each(["rendezvous", "neon", "whatsapp"])("lays out every couple slide in the %s style, with its theme", (style) => {
    const wrap = sampleWrap("couple", undefined, style);
    expect(wrap.style).toBe(style);
    expect(wrap.themeId).toBe(style);
    expect(wrap.slides.length).toBeGreaterThanOrEqual(14);
    for (const slide of wrap.slides) {
      const layout = slide.templateId.split("/")[1];
      expect(SLIDES[base(slide.templateId)].layouts[layout].style ?? "whatsapp").toBe(style);
      expect(slide.elements.length).toBeGreaterThan(0);
    }
  });

  it("only lists the layouts of the wrap's own style", () => {
    expect(layoutsFor({ type: "couple", style: "neon" }, "total").map(([, l]) => l.style)).toEqual(["neon"]);
    const whatsapp = layoutsFor({ type: "couple", style: "whatsapp" }, "total");
    expect(whatsapp.length).toBeGreaterThan(1);
    expect(whatsapp.every(([, l]) => !l.style)).toBe(true);
  });

  it("keeps hidden slides and photos when switching style", () => {
    const wrap = sampleWrap("couple", undefined, "rendezvous");
    const hidden = wrap.slides[3];
    hidden.hidden = true;
    const neon = restyle(wrap, "neon");
    expect(neon.style).toBe("neon");
    expect(neon.themeId).toBe("neon");
    expect(neon.slides.find((s) => s.id === hidden.id)?.hidden).toBe(true);
    // The Néon cover has no place for a photo: the cover photo moves to the next free place.
    expect(photos(neon)).toEqual(photos(wrap));
    expect(photos(restyle(neon, "rendezvous"))).toEqual(photos(wrap));
  });
});

describe("renderSentence", () => {
  it("starts with a capital and never leaves punctuation or a digit group alone on a line", () => {
    const text = renderSentence("busiest_month", 0, { month: "mars", count: "4 980" });
    expect(text.charAt(0)).toBe(text.charAt(0).toUpperCase());
    expect(text).not.toMatch(/ [!?:;]/);
    expect(text).not.toMatch(/\d \d/);
  });

  it("keeps the style's own theme within reach after another theme is picked", () => {
    const wrap = { ...sampleWrap("couple", undefined, "rendezvous"), themeId: "github" };
    expect(ownThemeId(wrap)).toBe("rendezvous");
    const choices = themeChoices(wrap).map((t) => t.id);
    expect(choices[0]).toBe("rendezvous");
    expect(new Set(choices).size).toBe(choices.length);
    expect(choices).toContain("github");
    expect(themeChoices({ type: "couple" })[0].id).toBe("whatsapp");
  });
});
