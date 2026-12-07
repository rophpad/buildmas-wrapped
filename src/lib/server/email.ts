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

export function sendLoginEmail(to: string, url: string, code: string) {
  const body = `Votre code de connexion :</p>
      <p style="font-size:40px;font-weight:900;letter-spacing:10px;margin:0 0 20px;font-family:'Courier New',monospace">${code}</p>
      <p style="font-size:16px;line-height:1.5;margin:0 0 24px">Tapez-le sur la page où vous l'avez demandé, ou touchez le bouton. Il sert une seule fois, dans les 30 minutes ; ensuite, vous restez connecté jusqu'à ce que vous vous déconnectiez.`;
  return send(to, `${code} est votre code WrapCraft`, layout("Votre code de connexion", body, { label: "Ouvrir mes Wraps", url }), `${url} (code ${code})`);
}

export function sendCreditsEmail(to: string, url: string, added: number, balance: number) {
  const body = `Merci ! ${creditLabel(added)} ${added > 1 ? "ont été ajoutés" : "a été ajouté"} à votre compte : vous en avez ${balance}. Ils servent à créer de nouveaux Wraps et à les exporter en images HD ou en vidéo, sans filigrane. Ce lien vous reconnecte.`;
  return send(to, "Vos crédits WrapCraft sont arrivés", layout("Vos crédits sont là", body, { label: "Ouvrir WrapCraft", url }), url);
}

const day = (date: Date) => date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export function sendPassEmail(to: string, url: string, until: Date) {
  const body = `Merci ! Votre pass WrapCraft Pro est actif jusqu'au ${day(until)}. Créez vos liens et leurs QR codes, et partagez-les à votre public : chacun fait son Wrap, en entier, sans compte. Ce lien vous reconnecte.`;
  return send(to, "Votre pass WrapCraft Pro est actif", layout("Votre pass Pro est actif", body, { label: "Ouvrir mon espace Pro", url }), url);
}

export function sendPassReminderEmail(to: string, url: string, until: Date) {
  const body = `Votre pass WrapCraft Pro se termine le ${day(until)}. Après cette date, vos liens et QR codes ne permettent plus de créer de Wraps. Renouvelez-le pour 30 jours de plus : ils continuent de marcher sans rien changer.`;
  return send(to, "Votre pass WrapCraft Pro se termine bientôt", layout("Votre pass se termine bientôt", body, { label: "Renouveler mon pass", url }), url);
}

export function sendCustomWrapEmail(to: string, url: string, title: string, published: boolean, reply?: string | null) {
  const body = published
    ? `Votre Wrap sur mesure « ${title} » est prêt. Créez un lien et son QR code depuis votre espace Pro, et partagez-le à votre public.`
    : `Nous n'avons pas pu préparer votre Wrap sur mesure « ${title} ».${reply ? ` ${reply}` : ""} Vous pouvez envoyer une nouvelle demande depuis votre espace Pro.`;
  return send(to, published ? "Votre Wrap sur mesure est prêt" : "Votre demande de Wrap sur mesure", layout(published ? "Votre Wrap est prêt" : "À propos de votre demande", body, { label: "Ouvrir mon espace Pro", url }), url);
}
