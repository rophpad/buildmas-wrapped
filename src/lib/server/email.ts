import { Resend } from "resend";
import { creditLabel } from "@/lib/pricing";
import { requireEnv } from "./config";
import { devFallback } from "./dev";

let client: Resend | undefined;

function layout(title: string, body: string, cta: { label: string; url: string }) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#FAF5EE;font-family:Arial,sans-serif;color:#151334">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <p style="font-size:26px;font-weight:900;letter-spacing:-0.5px;line-height:1;margin:0 0 24px">WRAPCRAFT</p>
    <div style="background:#FFFFFF;border-radius:24px;padding:28px">
      <h1 style="font-size:28px;line-height:1.1;margin:0 0 12px">${title}</h1>
      <p style="font-size:16px;line-height:1.5;margin:0 0 24px">${body}</p>
      <a href="${cta.url}" style="display:inline-block;background:#FF5C39;color:#FFFFFF;border-radius:999px;padding:14px 24px;font-weight:700;text-decoration:none">${cta.label}</a>
    </div>
    <p style="font-size:12px;color:#666380;margin-top:24px">Si vous n'avez rien demandé, ignorez cet e-mail.</p>
  </div></body></html>`;
}

async function send(to: string, subject: string, html: string, link: string) {
  if (devFallback.email()) {
    console.info(`\n✉️  [e-mail non envoyé, pas de RESEND_API_KEY]\n   À : ${to}\n   Objet : ${subject}\n   Lien : ${link}\n`);
    return;
  }
  client ??= new Resend(requireEnv("RESEND_API_KEY"));
  const { error } = await client.emails.send({
    from: requireEnv("EMAIL_FROM").trim().replace(/^(["'])(.*)\1$/, "$2"),
    to,
    subject,
    html,
  });
  if (error) throw new Error(`Échec de l’envoi de l’e-mail : ${error.message}`);
}

export function sendLoginEmail(to: string, url: string) {
  return send(to, "Votre lien pour ouvrir WrapCraft", layout("Vos Wraps vous attendent", "Touchez le bouton pour vous connecter. Ce lien sert une seule fois, dans les 30 minutes ; ensuite, vous restez connecté jusqu'à ce que vous vous déconnectiez.", { label: "Ouvrir mes Wraps", url }), url);
}

export function sendCreditsEmail(to: string, url: string, added: number, balance: number) {
  const body = `Merci ! ${creditLabel(added)} ${added > 1 ? "ont été ajoutés" : "a été ajouté"} à votre compte : vous en avez ${balance}. Ils servent à créer de nouveaux Wraps et à les exporter en images HD ou en vidéo, sans filigrane. Ce lien vous reconnecte.`;
  return send(to, "Vos crédits WrapCraft sont arrivés", layout("Vos crédits sont là", body, { label: "Ouvrir WrapCraft", url }), url);
}
