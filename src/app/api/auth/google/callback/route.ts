import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { emailFromCode, googleConfigured } from "@/lib/server/google";
import { getSession, signIn, userForEmail } from "@/lib/server/session";

/** How long a Google sign-in may take, from the button to the return. */
const ATTEMPT_MS = 10 * 60 * 1000;

/** Google sends the person back here with a code: it is traded for their e-mail address, which signs them in. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const session = await getSession();
  const attempt = session.google;
  if (attempt) {
    delete session.google;
    await session.save();
  }
  const code = params.get("code");
  // No code: the person closed Google's window or said no. Nothing to report.
  if (!googleConfigured() || !attempt || params.get("error")) redirect("/connexion");
  if (!code || params.get("state") !== attempt.state || Date.now() - attempt.at > ATTEMPT_MS) redirect("/connexion?erreur=google");

  let email: string | null = null;
  try {
    email = await emailFromCode(code, attempt.verifier);
  } catch (error) {
    console.error("Connexion Google impossible", error);
  }
  if (!email) redirect("/connexion?erreur=google");
  const user = await userForEmail(email);
  await signIn(user.id);
  redirect(attempt.next);
}
