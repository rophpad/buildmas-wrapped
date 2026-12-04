import type { NextRequest } from "next/server";
import { proxyGithub } from "@/lib/server/github";

/** Used by the browser only when its own anonymous GitHub quota is used up. */
export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path") ?? "";
  try {
    return (await proxyGithub(path)) ?? Response.json({ error: "Indisponible" }, { status: 503 });
  } catch (error) {
    console.error("Relais GitHub en échec", error);
    return Response.json({ error: "GitHub ne répond pas" }, { status: 502 });
  }
}
