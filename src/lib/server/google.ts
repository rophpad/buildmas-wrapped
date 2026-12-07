import { createHash, randomBytes } from "node:crypto";
import { appUrl } from "./config";

/*
 * "Continuer avec Google" (OpenID Connect, authorization code with PKCE).
 * Google tells us the account's e-mail address, checked by Google: it signs
 * in to the WrapCraft account with that address, made the first time, like
 * the e-mail code does. Nothing else from Google is kept.
 *
 * Set up in Google Cloud: an OAuth client of type "Web application" whose
 * authorised redirect URI is {APP_URL}/api/auth/google/callback.
 */

const AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

/** Without GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET the Google button is not shown. */
export function googleConfigured() {
  return !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
}

export function redirectUri() {
  return appUrl("/api/auth/google/callback");
}

/** A fresh `state` (against forged returns) and PKCE verifier, kept in the session until Google sends the person back. */
export function newAttempt() {
  return { state: randomBytes(24).toString("base64url"), verifier: randomBytes(48).toString("base64url") };
}

export function authorizeUrl(state: string, verifier: string) {
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${AUTHORIZE}?${params}`;
}

type Claims = { iss?: string; aud?: string; exp?: number; email?: string; email_verified?: boolean | string };

/** The claims of an ID token. Its signature needs no check: it comes straight from Google's token endpoint, over TLS. */
export function readIdToken(idToken: string): Claims | null {
  const part = idToken.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Claims;
  } catch {
    return null;
  }
}

/** The verified e-mail address in Google's answer, or null when anything is off. */
export function verifiedEmail(claims: Claims | null, clientId: string, now = Date.now()) {
  if (!claims || !ISSUERS.includes(claims.iss ?? "") || claims.aud !== clientId) return null;
  if (!claims.exp || claims.exp * 1000 < now) return null;
  if (claims.email_verified !== true && claims.email_verified !== "true") return null;
  const email = claims.email?.trim().toLowerCase();
  return email && email.length <= 254 ? email : null;
}

/** Trades the code Google sent back for the account's verified e-mail address. */
export async function emailFromCode(code: string, verifier: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  const response = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new Error(`Google a refusé le code (${response.status})`);
  const json = (await response.json()) as { id_token?: string };
  return json.id_token ? verifiedEmail(readIdToken(json.id_token), clientId) : null;
}
