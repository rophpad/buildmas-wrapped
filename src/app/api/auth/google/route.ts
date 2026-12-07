import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { authorizeUrl, googleConfigured, newAttempt } from "@/lib/server/google";
import { safeRedirect } from "@/lib/server/magic-link";
import { getSession } from "@/lib/server/session";

/** "Continuer avec Google": off to Google's account picker. `suite`: where to go once signed in. */
export async function GET(request: NextRequest) {
  if (!googleConfigured()) redirect("/connexion");
  const next = safeRedirect(request.nextUrl.searchParams.get("suite"));
  const { state, verifier } = newAttempt();
  const session = await getSession();
  session.google = { state, verifier, next, at: Date.now() };
  await session.save();
  redirect(authorizeUrl(state, verifier));
}
