import { markReminded, passesEndingSoon } from "@/lib/server/business";
import { IS_DEV } from "@/lib/server/dev";
import { sendPassReminderEmail } from "@/lib/server/email";
import { createMagicLink } from "@/lib/server/magic-link";
import { checkPassSales } from "@/lib/server/payments";

/** How long before a Pro pass ends its owner is reminded, once. */
const DAYS_BEFORE = 5;

/**
 * Called once a day by Vercel's cron (vercel.json), with CRON_SECRET. First
 * re-reads the Chariow sales behind running passes (a revoked access stops its
 * pass), then e-mails the businesses whose pass ends within five days, with a
 * link to renew it.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!IS_DEV && (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)) return Response.json({ error: "Accès refusé" }, { status: 401 });
  const stopped = await checkPassSales();
  const due = await passesEndingSoon(DAYS_BEFORE);
  let sent = 0;
  for (const pass of due) {
    try {
      await sendPassReminderEmail(pass.email, await createMagicLink(pass.userId, "/pro/tableau"), pass.planUntil!);
      await markReminded(pass.userId);
      sent++;
    } catch (error) {
      console.error("Rappel de fin de pass non envoyé", pass.userId, error);
    }
  }
  return Response.json({ stopped, sent });
}
