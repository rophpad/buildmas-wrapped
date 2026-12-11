import { desc, eq } from "drizzle-orm";
import { wraps } from "@/db/schema";
import { businessFor, passActive } from "@/lib/server/business";
import { accountState } from "@/lib/server/credits";
import { db } from "@/lib/server/db";
import { currentUser } from "@/lib/server/session";
import { stateFor, upsertWrap, validateDocument } from "@/lib/server/wraps";

/** The signed-in user's wraps and credits (for "Mes Wraps"), and their WrapCraft Pro space when they have one. */
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ ...accountState(null), pro: null, wraps: [] });
  const [rows, business] = await Promise.all([
    db()
      .select({ id: wraps.id, title: wraps.title, type: wraps.type, updatedAt: wraps.updatedAt, document: wraps.document })
      .from(wraps)
      .where(eq(wraps.userId, user.id))
      .orderBy(desc(wraps.updatedAt)),
    businessFor(user.id),
  ]);
  return Response.json({
    ...accountState(user),
    pro: business ? { name: business.name, active: passActive(business), until: business.planUntil } : null,
    wraps: rows.map((r) => ({ id: r.id, title: r.title, type: r.type, updatedAt: r.updatedAt, themeId: r.document.themeId, slides: r.document.slides.length })),
  });
}

/** Saves a wrap on the server: needed for its share link, which shows the slides to other people. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { document?: unknown } | null;
  const doc = validateDocument(body?.document);
  if (!doc) return Response.json({ error: "Document invalide" }, { status: 400 });
  const row = await upsertWrap(doc);
  if (!row) return Response.json({ error: "Accès refusé" }, { status: 403 });
  return Response.json(await stateFor(row));
}
