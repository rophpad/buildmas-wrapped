import { buildSlide, contextFor, generateWrap } from "./generate";
import { renderSentence, SENTENCES } from "@/content/sentences";
import { type Element, type Slide, uid, type Wrap } from "./types";

/** Small immutable helpers used by the editor. */

function touch(wrap: Wrap, slides: Slide[]): Wrap {
  return { ...wrap, slides, updatedAt: new Date().toISOString() };
}

export function updateSlide(wrap: Wrap, slideId: string, fn: (s: Slide) => Slide): Wrap {
  return touch(wrap, wrap.slides.map((s) => (s.id === slideId ? fn(s) : s)));
}

export function updateElement(wrap: Wrap, slideId: string, elementId: string, patch: Partial<Element>): Wrap {
  return updateSlide(wrap, slideId, (s) => ({
    ...s,
    elements: s.elements.map((e) => (e.id === elementId ? ({ ...e, ...patch } as Element) : e)),
  }));
}

export function addElements(wrap: Wrap, slideId: string, elements: Element[]): Wrap {
  return updateSlide(wrap, slideId, (s) => ({ ...s, elements: [...s.elements, ...elements] }));
}

export function removeElement(wrap: Wrap, slideId: string, elementId: string): Wrap {
  return updateSlide(wrap, slideId, (s) => ({ ...s, elements: s.elements.filter((e) => e.id !== elementId) }));
}

export function duplicateElement(wrap: Wrap, slideId: string, elementId: string): { wrap: Wrap; newId: string | null } {
  let newId: string | null = null;
  const next = updateSlide(wrap, slideId, (s) => {
    const index = s.elements.findIndex((e) => e.id === elementId);
    if (index < 0) return s;
    const copy = { ...s.elements[index], id: uid("e"), x: s.elements[index].x + 40, y: s.elements[index].y + 40, locked: false } as Element;
    newId = copy.id;
    const elements = [...s.elements];
    elements.splice(index + 1, 0, copy);
    return { ...s, elements };
  });
  return { wrap: next, newId };
}

export function moveLayer(wrap: Wrap, slideId: string, elementId: string, direction: 1 | -1): Wrap {
  return updateSlide(wrap, slideId, (s) => {
    const index = s.elements.findIndex((e) => e.id === elementId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= s.elements.length) return s;
    const elements = [...s.elements];
    [elements[index], elements[target]] = [elements[target], elements[index]];
    return { ...s, elements };
  });
}

export function moveSlide(wrap: Wrap, from: number, to: number): Wrap {
  if (to < 0 || to >= wrap.slides.length || from === to) return wrap;
  const slides = [...wrap.slides];
  const [moved] = slides.splice(from, 1);
  slides.splice(to, 0, moved);
  return touch(wrap, slides);
}

export function duplicateSlide(wrap: Wrap, slideId: string): { wrap: Wrap; newId: string } {
  const index = wrap.slides.findIndex((s) => s.id === slideId);
  const original = wrap.slides[index];
  const copy: Slide = { ...original, id: uid("s"), elements: original.elements.map((e) => ({ ...e, id: uid("e") })) };
  const slides = [...wrap.slides];
  slides.splice(index + 1, 0, copy);
  return { wrap: touch(wrap, slides), newId: copy.id };
}

export function removeSlide(wrap: Wrap, slideId: string): Wrap {
  if (wrap.slides.length <= 1) return wrap;
  return touch(wrap, wrap.slides.filter((s) => s.id !== slideId));
}

export function insertSlide(wrap: Wrap, slide: Slide, afterId: string | null): Wrap {
  const index = afterId ? wrap.slides.findIndex((s) => s.id === afterId) : wrap.slides.length - 1;
  const slides = [...wrap.slides];
  slides.splice(index + 1, 0, slide);
  return touch(wrap, slides);
}

/** Rebuilds a slide with another layout of the same stat ("Modèles"). */
export function switchLayout(wrap: Wrap, slideId: string, templateId: string): Wrap {
  const ctx = contextFor(wrap);
  const current = wrap.slides.find((s) => s.id === slideId);
  if (!ctx || !current) return wrap;
  const rebuilt = buildSlide(ctx, templateId, current.swatch);
  if (!rebuilt) return wrap;
  return updateSlide(wrap, slideId, () => ({ ...rebuilt, id: current.id, hidden: current.hidden, durationMs: current.durationMs, background: current.background }));
}

/** "Une autre phrase": next variant of a template sentence. */
export function cycleSentence(wrap: Wrap, slideId: string, elementId: string): Wrap {
  const slide = wrap.slides.find((s) => s.id === slideId);
  const el = slide?.elements.find((e) => e.id === elementId);
  if (!el || el.kind !== "text" || !el.sentence) return wrap;
  const pool = SENTENCES[el.sentence.key]?.length ?? 1;
  const index = (el.sentence.index + 1) % pool;
  return updateElement(wrap, slideId, elementId, {
    text: renderSentence(el.sentence.key, index, el.sentence.vars),
    sentence: { ...el.sentence, index },
  });
}

/**
 * Lays the wrap out again in another style (its slides are rebuilt from its
 * numbers). Hidden slides stay hidden, photos move to the new layout, slides
 * added by hand are kept at the end; texts edited by hand go back to the
 * template's.
 */
export function restyle(wrap: Wrap, styleId: string): Wrap {
  if (!wrap.stats || (wrap.type !== "couple" && wrap.type !== "group")) return wrap;
  const fresh = generateWrap({ id: wrap.id, type: wrap.type, title: wrap.title, stats: wrap.stats, people: wrap.people, style: styleId });
  const base = (s: Slide) => s.templateId.split("/")[0];
  const before = new Map(wrap.slides.map((s) => [base(s), s]));
  const photosOf = (s: Slide) => s.elements.flatMap((e) => (e.kind === "image" && e.url ? [e.url] : []));
  const fill = (s: Slide, photos: string[]) => ({ ...s, elements: s.elements.map((e) => (e.kind === "image" && !e.url && photos.length ? { ...e, url: photos.shift()! } : e)) });
  const leftover: string[] = [];
  let slides = fresh.slides.map((s) => {
    const old = before.get(base(s));
    if (!old) return s;
    const photos = photosOf(old);
    const filled = fill(s, photos);
    leftover.push(...photos);
    return { ...filled, id: old.id, hidden: old.hidden, durationMs: old.durationMs };
  });
  // A photo whose slide has no place for one in the new style goes to the next free place.
  if (leftover.length) slides = slides.map((s) => fill(s, leftover));
  const kept = new Set(fresh.slides.map(base));
  const added = wrap.slides.filter((s) => !kept.has(base(s)) && !s.templateId.startsWith("awards/"));
  return { ...wrap, style: fresh.style, themeId: fresh.themeId, slides: [...slides, ...added], updatedAt: new Date().toISOString() };
}

const FILLER = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor";

/**
 * A locked slide as it is drawn under its blur: the same layout, with none of
 * its content. Words become filler of the same length, figures become zeros,
 * emojis all the same one, photos and charts are left out, so the real slide is never on screen to be
 * unblurred.
 */
export function maskSlide(slide: Slide): Slide {
  let at = 0;
  const filler = (value: string) =>
    value.replace(/\p{L}|\p{N}/gu, (ch) => {
      if (/\p{N}/u.test(ch)) return "0";
      let letter = FILLER[at++ % FILLER.length];
      if (letter === " ") letter = FILLER[at++ % FILLER.length];
      return ch === ch.toLowerCase() ? letter : letter.toUpperCase();
    });
  const elements = slide.elements.flatMap((el): Element[] => {
    if (el.kind === "text") return [{ ...el, text: filler(el.text), sentence: undefined }];
    if (el.kind === "image") return [{ ...el, url: "" }];
    if (el.kind === "chart") return [];
    // An emoji can be content (the favourite ones): all of them become the same one.
    if (el.kind === "sticker" && el.stickerId.startsWith("emoji:")) return [{ ...el, stickerId: "emoji:💬" }];
    return [el];
  });
  return { ...slide, background: { ...slide.background, imageUrl: undefined }, elements };
}
