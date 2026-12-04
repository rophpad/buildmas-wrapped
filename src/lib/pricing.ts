/**
 * WrapCraft is paid with credits, bought in packs and kept on the account.
 *
 * - The first Wrap of an account is free to create. Each one after costs a credit.
 * - Exporting costs credits, once per format and per Wrap: after that the
 *   format can be downloaded again and again.
 * - Editing, previewing and all themes cost nothing.
 *
 * Each pack is one Chariow product ("license" type, so the same customer can
 * buy it again). Chariow sells no free quantity: one payment is one pack. The
 * amounts shown on the site must match the prices set on the Chariow products.
 */
export const CREDIT_COSTS = { wrap: 1, images: 3, video: 5 } as const;

export const CREDIT_PACKS = [
  { key: "pack5", credits: 5, amount: 500, env: "CHARIOW_PRODUCT_CREDITS_5" },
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
