import { Check, KeyRound, ShieldCheck, X } from "lucide-react";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site";

export const metadata: Metadata = { title: "Confidentialité" };

const STORED = [
  "Les chiffres calculés : nombres de messages, d'emojis, de vocaux, heures, séries.",
  "Les noms tels que vous les avez tapés (ou leurs initiales).",
  "Les phrases et mots que vous gardez sur vos slides (par exemple vos 5 mots préférés).",
  "Les photos que vous ajoutez vous-même.",
  "Pour un Wrap GitHub : les chiffres tirés des données publiques du compte (contributions, commits, dépôts).",
  "Votre e-mail, seulement si vous achetez des crédits : il sert à les retrouver, rien d'autre. Aucun compte n'est demandé pour créer un Wrap.",
];
const NEVER = [
  "Le fichier de la discussion : il est lu dans votre navigateur et n'est jamais envoyé.",
  "Le texte de vos messages.",
  "Les numéros de téléphone des participants.",
  "Les photos, vidéos et vocaux de la discussion.",
  "Vos dépôts privés GitHub : aucune connexion à GitHub n'est demandée.",
];

const CONTROL = [
  "Supprimez un Wrap à tout moment depuis « Mes Wraps » : ses slides et ses photos sont effacées.",
  "Un lien de partage utilise un identifiant long et aléatoire, et vous pouvez le désactiver.",
  "Le lien de partage montre uniquement les slides, jamais les statistiques complètes.",
  "Pour un groupe, vous pouvez remplacer les noms par des initiales. Pensez aux personnes concernées avant de partager.",
  "Pour supprimer votre compte, écrivez-nous depuis l'adresse du compte.",
];

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
        <span className="chip bg-emerald-50 text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          En clair
        </span>
        <h1 className="mt-4 display text-5xl sm:text-6xl">Vos messages ne sont lus par personne</h1>
        <p className="mt-4 max-w-2xl text-muted">
          Pas par nous, pas par une IA. WrapCraft n&apos;utilise aucune intelligence artificielle : il compte. Tout le calcul se fait sur votre téléphone, et vos Wraps y restent : notre serveur ne connaît que votre e-mail et vos crédits.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <section className="card p-6">
            <h2 className="font-semibold">Ce qui est enregistré</h2>
            <p className="mt-1 text-sm text-muted">Sur votre appareil. Les slides d&apos;un Wrap n&apos;arrivent sur nos serveurs que si vous créez son lien de partage.</p>
            <ul className="mt-5 grid gap-3 text-sm">
              {STORED.map((s) => (
                <li key={s} className="flex gap-3">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                    <Check className="h-3 w-3" />
                  </span>
                  {s}
                </li>
              ))}
            </ul>
          </section>
          <section className="card p-6">
            <h2 className="font-semibold">Ce qui ne l&apos;est jamais</h2>
            <p className="mt-1 text-sm text-muted">Ni sur nos serveurs, ni ailleurs.</p>
            <ul className="mt-5 grid gap-3 text-sm">
              {NEVER.map((s) => (
                <li key={s} className="flex gap-3">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-red-50 text-red-600">
                    <X className="h-3 w-3" />
                  </span>
                  {s}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section className="mt-5 rounded-2xl bg-surface p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <KeyRound className="h-5 w-5 text-brand-deep" />
            Vous gardez la main
          </h2>
          <ul className="mt-4 grid gap-2.5 text-sm text-muted">
            {CONTROL.map((s) => (
              <li key={s} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                {s}
              </li>
            ))}
          </ul>
        </section>
        <p className="mt-6 text-xs text-muted">
          Les emojis des slides sont ceux de Twemoji, © Twitter, Inc. et autres contributeurs, sous licence{" "}
          <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC-BY 4.0
          </a>
          .
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
