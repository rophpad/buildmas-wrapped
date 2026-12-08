import { createHmac, timingSafeEqual } from "node:crypto";
import { requireEnv } from "@/lib/server/config";

// Chariow REST API: https://chariow.dev/api-reference/introduction
const API_BASE = (process.env.CHARIOW_API_URL || "https://api.chariow.com/v1").replace(/\/$/, "");

/** Sale statuses meaning the money was received ("settled" = paid out to the store). */
const PAID_STATUSES = new Set(["completed", "settled"]);

export class ChariowError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ChariowError";
  }
}

type ApiResponse = {
  data?: unknown;
  message?: string;
  errors?: Record<string, string[]>;
  pagination?: { next_cursor?: string | null; has_more_pages?: boolean };
  meta?: { next_cursor?: string | null; has_more_pages?: boolean };
  next_cursor?: string | null;
  has_more_pages?: boolean;
};

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  return (await request(path, init)).data as T;
}

/** One page of a cursor-paginated list. */
async function callList<T>(path: string) {
  const json = await request(path);
  const pagination = json.pagination ?? json.meta ?? json;
  return {
    items: (Array.isArray(json.data) ? json.data : []) as T[],
    nextCursor: pagination.has_more_pages === false ? null : (pagination.next_cursor ?? null),
  };
}

async function request(path: string, init: RequestInit = {}): Promise<ApiResponse> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${requireEnv("CHARIOW_API_KEY")}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...init.headers,
    },
    cache: "no-store",
  });

  const json = (await response.json().catch(() => ({}))) as ApiResponse;
  if (!response.ok) {
    throw new ChariowError(
      response.status,
      `Chariow ${init.method ?? "GET"} ${path} : ${response.status} ${json.message ?? ""}`.trim(),
      json.errors && !Array.isArray(json.errors) ? json.errors : {},
    );
  }
  return json;
}

export function isPaidStatus(status: string) {
  return PAID_STATUSES.has(status);
}

type CheckoutInput = {
  productId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: { number: string; countryCode: string };
  redirectUrl: string;
  /** Promo code typed by the buyer; Chariow applies it (case-insensitive). */
  discountCode?: string;
  customerIp?: string;
  metadata?: Record<string, string>;
};

type CheckoutResponse = {
  step: "payment" | "completed" | "already_purchased";
  message?: string;
  purchase: { id: string; status: string } | null;
  payment?: { checkout_url?: string } | null;
};

export type CheckoutResult =
  | { step: "payment"; saleId: string; checkoutUrl: string }
  | { step: "completed"; saleId: string }
  | { step: "already_purchased"; message: string };

/** Starts a sale of a published product and returns Chariow's hosted payment page. */
export async function initCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const data = await call<CheckoutResponse>("/checkout", {
    method: "POST",
    body: JSON.stringify({
      product_id: input.productId,
      email: input.email,
      first_name: input.firstName,
      last_name: input.lastName,
      phone: { number: input.phone.number, country_code: input.phone.countryCode },
      redirect_url: input.redirectUrl,
      discount_code: input.discountCode || undefined,
      custom_metadata: input.metadata,
      customer_ip: input.customerIp,
    }),
  });

  if (data.step === "already_purchased" || !data.purchase) {
    return { step: "already_purchased", message: data.message ?? "Produit déjà acheté" };
  }
  if (data.step === "completed") {
    return { step: "completed", saleId: data.purchase.id };
  }

  const checkoutUrl = data.payment?.checkout_url;
  if (!checkoutUrl) throw new Error("Réponse Chariow inattendue : pas d’URL de paiement");
  return { step: "payment", saleId: data.purchase.id, checkoutUrl };
}

type ChariowCustomer = {
  email?: string | null;
  first_name?: string | null;
  last_name?: string | null;
};

export type ChariowSale = {
  id: string;
  status: string;
  /** Set when the store took the buyer's access back (after a refund, for example). */
  is_access_revoked?: boolean | null;
  product?: { id?: string } | null;
  customer?: ChariowCustomer | null;
};

export async function getSale(saleId: string) {
  return call<ChariowSale>(`/sales/${encodeURIComponent(saleId)}`);
}

export type ChariowLicense = {
  key: string;
  status: "pending_activation" | "active" | "expired" | "revoked" | string;
  product?: { id?: string } | null;
  customer?: ChariowCustomer | null;
};

/** A license by its key, or null if Chariow doesn't know it. */
export async function getLicense(key: string) {
  try {
    const data = await call<ChariowLicense & { license?: { key?: string } }>(
      `/licenses/${encodeURIComponent(key)}`,
    );
    // The key may sit under "license" or at the top level depending on the payload.
    return { ...data, key: data.key ?? data.license?.key ?? key };
  } catch (error) {
    if (error instanceof ChariowError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Licenses of a product bought with this email.
 * Chariow can't filter licenses by email, so this walks the product's
 * licenses (100 per page, at most `maxPages` pages) and keeps the matches.
 */
export async function findLicensesByEmail(productId: string, email: string, maxPages = 10) {
  const wanted = email.trim().toLowerCase();
  const matches: ChariowLicense[] = [];
  let cursor: string | null = null;

  for (let page = 0; page < maxPages; page += 1) {
    const query = new URLSearchParams({ product_id: productId, per_page: "100" });
    if (cursor) query.set("cursor", cursor);
    const { items, nextCursor } = await callList<ChariowLicense>(`/licenses?${query}`);
    matches.push(...items.filter((license) => license.customer?.email?.toLowerCase() === wanted));
    if (!nextCursor) break;
    cursor = nextCursor;
  }
  return matches;
}

/** Revoked and expired licenses no longer give access. */
export function licenseGrantsAccess(license: Pick<ChariowLicense, "status">) {
  return license.status === "active" || license.status === "pending_activation";
}

/**
 * Activates a license for one calendar (device_identifier = calendar id), so
 * the store shows it as used. Best effort: products that don't require
 * activation answer 400, which is fine.
 */
export async function activateLicense(key: string, calendarId: string) {
  try {
    await call(`/licenses/${encodeURIComponent(key)}/activate`, {
      method: "POST",
      body: JSON.stringify({ device_identifier: `calendrier:${calendarId}` }),
    });
  } catch (error) {
    if (error instanceof ChariowError && error.status === 400) {
      console.info(`Licence ${key} non activée : ${error.message}`);
      return;
    }
    throw error;
  }
}

type ProductResponse = {
  status?: string;
  pricing?: {
    current_price?: { formatted?: string } | null;
    price?: { formatted?: string } | null;
  };
};

/**
 * Rewrites a Chariow price label the French way: "F CFA 2,500" → "2 500 FCFA".
 * Anything it doesn't recognise is returned unchanged.
 */
export function formatPriceLabel(label: string) {
  const text = label.trim();
  const match =
    /^([^\d.,]*?[^\d\s.,])\s*([\d.,\s\u00a0\u202f]+)$/u.exec(text) ??
    /^([\d.,\s\u00a0\u202f]+?)\s*([^\d\s.,][^\d.,]*)$/u.exec(text);
  if (!match) return label;

  const [rawCurrency, raw] = /\d/.test(match[1]) ? [match[2], match[1]] : [match[1], match[2]];
  const currency = rawCurrency.replace(/[\s\u00a0\u202f]+/gu, ""); // "F CFA" → "FCFA"
  const digits = raw.replace(/[\s\u00a0\u202f]/gu, "");
  let amount: number;
  if (/^\d{1,3}([.,]\d{3})+$/.test(digits) || /^\d+$/.test(digits)) {
    amount = Number(digits.replace(/[.,]/g, "")); // "2,500" or "2.500" or "2500"
  } else if (/^\d{1,3}(,\d{3})*\.\d{1,2}$/.test(digits)) {
    amount = Number(digits.replace(/,/g, "")); // "2,500.00"
  } else if (/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(digits)) {
    amount = Number(digits.replace(/\./g, "").replace(",", ".")); // "2.500,00"
  } else {
    return label;
  }

  const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(amount);
  return `${number}\u00a0${currency}`;
}

/** The product's current price, formatted the French way, e.g. "2 500 FCFA". */
export async function getProductPrice(productId: string) {
  const product = await call<ProductResponse>(`/products/${encodeURIComponent(productId)}`);
  const label = product.pricing?.current_price?.formatted ?? product.pricing?.price?.formatted;
  return label ? formatPriceLabel(label) : null;
}

/**
 * Checks the x-chariow-signature header of a Pulse (webhook):
 * "sha256=" + hex HMAC-SHA256 of the raw body, keyed with the Pulse's signing secret.
 */
export function verifyPulseSignature(rawBody: string, header: string | null) {
  if (!header) return false;
  const expected = `sha256=${createHmac("sha256", requireEnv("CHARIOW_PULSE_SECRET"))
    .update(rawBody, "utf8")
    .digest("hex")}`;

  const a = Buffer.from(expected);
  const b = Buffer.from(header.trim());
  return a.length === b.length && timingSafeEqual(a, b);
}
