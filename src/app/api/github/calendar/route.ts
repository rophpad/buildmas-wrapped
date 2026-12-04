import type { NextRequest } from "next/server";
import { contributionCalendar, isLogin } from "@/lib/server/github";

/** A public profile's contributions per day for one year. */
export async function GET(request: NextRequest) {
  const login = request.nextUrl.searchParams.get("login") ?? "";
  const year = Number(request.nextUrl.searchParams.get("year"));
  if (!isLogin(login) || !Number.isInteger(year) || year < 2008 || year > new Date().getFullYear()) {
    return Response.json({ error: "Demande invalide" }, { status: 400 });
  }
  try {
    const calendar = await contributionCalendar(login, year);
    if (!calendar) return Response.json({ error: "Compte introuvable" }, { status: 404 });
    return Response.json(calendar, { headers: { "Cache-Control": "private, max-age=600" } });
  } catch (error) {
    console.error("Calendrier GitHub illisible", error);
    return Response.json({ error: "GitHub ne répond pas" }, { status: 502 });
  }
}
