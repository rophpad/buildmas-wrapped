import type { NextRequest } from "next/server";
import { contributionHistory, isLogin } from "@/lib/server/github";

/** A public profile's contributions per year, for the years before `year`. */
export async function GET(request: NextRequest) {
  const login = request.nextUrl.searchParams.get("login") ?? "";
  const year = Number(request.nextUrl.searchParams.get("year"));
  if (!isLogin(login) || !Number.isInteger(year) || year < 2008 || year > new Date().getFullYear()) {
    return Response.json({ error: "Demande invalide" }, { status: 400 });
  }
  try {
    return Response.json({ years: await contributionHistory(login, year, 4) }, { headers: { "Cache-Control": "private, max-age=600" } });
  } catch (error) {
    console.error("Historique GitHub illisible", error);
    return Response.json({ error: "GitHub ne répond pas" }, { status: 502 });
  }
}
