import { desc, eq } from "drizzle-orm";
import { wraps } from "@/db/schema";
import { db } from "@/lib/server/db";
import { currentUser } from "@/lib/server/session";
import { stateFor, upsertWrap, validateDocument } from "@/lib/server/wraps";

/** The signed-in user's wraps (for "Mes Wraps"). */
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ signedIn: false, subscribed: false, subscribedUntil: null, wraps: [] });
  const until = user.subscribedUntil;
  const rows = await db()
    .select({ id: wraps.id, title: wraps.title, type: wraps.type, updatedAt: wraps.updatedAt, document: wraps.document })
    .from(wraps)
    .where(eq(wraps.userId, user.id))
    .orderBy(desc(wraps.updatedAt));
  return Response.json({
    signedIn: true,
    subscribed: !!until && until.getTime() > Date.now(),
    subscribedUntil: until?.toISOString() ?? null,
    wraps: rows.map((r) => ({ id: r.id, title: r.title, type: r.type, updatedAt: r.updatedAt, themeId: r.document.themeId, slides: r.document.slides.length })),
  });
}

/** Saves a wrap on the server (before payment or sharing). */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { document?: unknown } | null;
  const doc = validateDocument(body?.document);
  if (!doc) return Response.json({ error: "Document invalide" }, { status: 400 });
  const row = await upsertWrap(doc);
  if (!row) return Response.json({ error: "Accès refusé" }, { status: 403 });
  return Response.json(await stateFor(row));
}
