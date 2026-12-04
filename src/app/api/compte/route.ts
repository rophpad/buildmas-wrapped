import { accountState } from "@/lib/server/credits";
import { currentUser } from "@/lib/server/session";

/** Who is signed in on this browser and what credits they have: for the header and the create pages. */
export async function GET() {
  return Response.json(accountState(await currentUser()), { headers: { "Cache-Control": "no-store" } });
}
