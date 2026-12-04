/** How long a sign-in link stays valid. */
export const LOGIN_LINK_TTL_MS = 30 * 60 * 1000;

/** Countries offered for the phone number Chariow asks for (ISO alpha-2). */
export const PHONE_COUNTRIES = [
  { code: "BJ", name: "Bénin", dial: "+229" },
  { code: "BF", name: "Burkina Faso", dial: "+226" },
  { code: "CM", name: "Cameroun", dial: "+237" },
  { code: "CG", name: "Congo", dial: "+242" },
  { code: "CI", name: "Côte d’Ivoire", dial: "+225" },
  { code: "GA", name: "Gabon", dial: "+241" },
  { code: "GN", name: "Guinée", dial: "+224" },
  { code: "ML", name: "Mali", dial: "+223" },
  { code: "NE", name: "Niger", dial: "+227" },
  { code: "CD", name: "RD Congo", dial: "+243" },
  { code: "SN", name: "Sénégal", dial: "+221" },
  { code: "TG", name: "Togo", dial: "+228" },
  { code: "FR", name: "France", dial: "+33" },
  { code: "BE", name: "Belgique", dial: "+32" },
  { code: "CA", name: "Canada", dial: "+1" },
] as const;
export const DEFAULT_PHONE_COUNTRY = "BJ";

/** Largest wrap document accepted (photos are on Cloudinary in production). */
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;

/** Absolute URL of a path on this site, for emails and payment redirects. */
export function appUrl(path = "") {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

export function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d’environnement manquante : ${name}`);
  return value;
}
