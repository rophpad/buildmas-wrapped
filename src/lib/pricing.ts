/**
 * WrapCraft is paid with credits, bought in packs and kept on the account.
 *
 * - A Wrap costs a credit. An account that has one spends it when the Wrap is
 *   created. Without credits the Wrap is still made, but only its first slides
 *   (FREE_SLIDES) show until a credit is spent on it.
 * - Exporting a Wrap costs credits, once per format and per Wrap: after that
 *   the format can be downloaded again and again.
 * - Editing, previewing and all themes cost nothing.
 *
 * Each pack is one Chariow product ("license" type, so the same customer can
 * buy it again). Chariow sells no free quantity: one payment is one pack. The
 * amounts shown on the site must match the prices set on the Chariow products.
 */
export const CREDIT_COSTS = { wrap: 1, images: 3, video: 5 } as const;

/** Slides of a Wrap made without credits that can be seen and edited before a credit is spent on it. */
export const FREE_SLIDES = 3;

/** A Wrap this short has nothing to hide: it needs no opening. */
export function needsOpening(slides: number) {
  return slides > FREE_SLIDES;
}

export const CREDIT_PACKS = [
  { key: "pack5", credits: 5, amount: 600, env: "CHARIOW_PRODUCT_CREDITS_5" },
  { key: "pack15", credits: 15, amount: 1000, env: "CHARIOW_PRODUCT_CREDITS_15" },
] as const;

export type CreditPack = (typeof CREDIT_PACKS)[number];

export function findPack(key: unknown): CreditPack | undefined {
  return CREDIT_PACKS.find((pack) => pack.key === key);
}

/** The cheapest pack that covers what is missing (the biggest one when none does). */
export function packFor(missing: number): CreditPack {
  return CREDIT_PACKS.find((pack) => pack.credits >= missing) ?? CREDIT_PACKS[CREDIT_PACKS.length - 1];
}

/** What a pack is enough for, counting whole Wraps: created, then exported. */
export function packUses(credits: number) {
  const images = Math.floor(credits / (CREDIT_COSTS.wrap + CREDIT_COSTS.images));
  const videos = Math.floor(credits / (CREDIT_COSTS.wrap + CREDIT_COSTS.video));
  const plural = (n: number) => (n > 1 ? "s" : "");
  return {
    images: `${images} Wrap${plural(images)} créé${plural(images)} et exporté${plural(images)} en images`,
    other: videos > 0 ? `Ou ${videos} en vidéo avec musique` : `Ou ${credits} Wraps à créer`,
  };
}

/** "1 crédit", "5 crédits" */
export function creditLabel(count: number) {
  return `${count} crédit${count > 1 ? "s" : ""}`;
}

/** What paying for an export opens for a Wrap. */
export type ExportFormat = "images" | "video";

export const EXPORT_FORMATS: Record<ExportFormat, { label: string; thing: string; detail: string }> = {
  images: { label: "Images", thing: "les images", detail: "Toutes les slides en images HD (PNG), sans filigrane." },
  video: { label: "Vidéo", thing: "la vidéo", detail: "Une vidéo MP4 de vos slides avec la musique de votre choix, sans filigrane." },
};

export function isExportFormat(value: unknown): value is ExportFormat {
  return value === "images" || value === "video";
}

/**
 * Before credits, a monthly subscription was sold. Accounts that still have
 * one running create and export without spending credits until it ends.
 */
export const LEGACY_SUBSCRIPTION = { key: "subscription", days: 30 } as const;

/**
 * WrapCraft Pro: a monthly pass for businesses and event organisers. Each
 * month of pass gives `wraps` wraps to offer to their community, through links
 * (with their QR codes) to event wraps, private or listed in « À l'affiche ».
 * The people who open a link make the wrap for free, in full and in every
 * format. Individual wraps are not part of it: those are bought with credits. Sold on Chariow as a "license"
 * product, 30 days at a time (a payment while a pass runs adds 30 days to it).
 *
 * The amount must match the Chariow product's price.
 */
export const BUSINESS_PASS = { key: "business", credits: 0, amount: 5000, days: 30, wraps: 300, env: "CHARIOW_PRODUCT_BUSINESS" } as const;

/** What a payment can buy: a credit pack or the Pro pass. */
export type Product = CreditPack | typeof BUSINESS_PASS;


export function findProduct(key: unknown): Product | undefined {
  return key === BUSINESS_PASS.key ? BUSINESS_PASS : findPack(key);
}
