import { accountState } from "@/lib/server/credits";
import { currentUser, renewSession } from "@/lib/server/session";

/** Who is signed in on this browser and what credits they have: for the header and the create pages. */
export async function GET() {
  // Every page asks this: the visit keeps the session going, so it only ends on sign-out.
  await renewSession();
  return Response.json(accountState(await currentUser()), { headers: { "Cache-Control": "no-store" } });
}
