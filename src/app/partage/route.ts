import { redirect } from "next/navigation";

/**
 * Where WhatsApp's share sends a chat file. The service worker (public/sw.js)
 * answers it on the device; this only runs without one, and never reads the
 * file: the import page asks for it again.
 */
export async function POST() {
  redirect("/creer/whatsapp?partage=vide");
}

export async function GET() {
  redirect("/creer/whatsapp");
}
