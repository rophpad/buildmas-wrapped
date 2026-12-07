import { ArrowUpRight, BadgeCheck, Check, Coins, Cpu, LockKeyhole, Palette, Send, ShieldCheck, Upload } from "lucide-react";
import Link from "next/link";
import { HeroStories, TemplateRow } from "@/components/Showcase";
import { SiteFooter, SiteHeader } from "@/components/site";
import { TypeIcon } from "@/components/TypeIcon";
import { formatPrice } from "@/lib/format";
import { CREDIT_COSTS, CREDIT_PACKS, creditLabel, packUses } from "@/lib/pricing";
import { CATALOGUE } from "@/lib/wrap/catalogue";

const COSTS = [
  { label: "Un Wrap", note: "toutes ses slides, à modifier librement", value: creditLabel(CREDIT_COSTS.wrap) },
  { label: "Export en images HD", note: "par Wrap, sans filigrane", value: creditLabel(CREDIT_COSTS.images) },
  { label: "Export en vidéo", note: "par Wrap, avec musique", value: creditLabel(CREDIT_COSTS.video) },
];

/** What a pack is enough for. */
function packLines(credits: number) {
  const uses = packUses(credits);
  return [uses.images, uses.other, "Lien de partage et page cadeau avec le premier export"];
}

const STEPS = [
  { pill: "bg-mint", icon: Upload, title: "Importez ou remplissez", text: "Une discussion WhatsApp exportée sans médias, ou un court formulaire avec vos chiffres." },
  { pill: "bg-sun", icon: Cpu, title: "WrapCraft compte tout", text: "Messages, emojis, vocaux, heures, séries. Calculé dans votre navigateur, sans IA." },
  { pill: "bg-sky", icon: Palette, title: "Modifiez vos slides", text: "Textes, couleurs, thèmes, photos, stickers, ordre. Tout se modifie en un geste." },
  { pill: "bg-pink", icon: Send, title: "Partagez en story", text: "Images HD ou vidéo avec musique, partage direct sur WhatsApp, ou un lien à envoyer." },
];

const MARQUEE = ["100 % privé", "Sans IA", "Prêt en 2 minutes", "Stories HD"];

/** The types shown on the home page; every other one is on /creer. */
const FEATURED = ["couple", "group", "vibe", "basket", "github", "solo"];
const featured = FEATURED.flatMap((type) => CATALOGUE.filter((entry) => entry.type === type));

export default function Home() {
  return (
    <>
      <SiteHeader tone="brand" />
      <main className="flex w-full flex-col">
        {/* Hero: starts behind the transparent header, so the coral goes up to the top of the page. */}
        <section className="-mt-16 bg-brand px-4 pb-16 pt-26 text-center sm:px-6 sm:pb-20 sm:pt-32">
          <h1 className="display mx-auto max-w-5xl text-[3.4rem] sm:text-[5.5rem] lg:text-[6.5rem]">
            Votre année,
            <br />
            racontée en stories.
          </h1>
          <p className="mx-auto mt-5 max-w-md text-[15px] font-medium text-ink/80">
            Le « Wrapped » de votre couple, de votre groupe WhatsApp, de votre saison de basket, de vos projets de vibe coder, de votre entreprise ou de votre année à vous, fait avec vos vrais chiffres.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/creer" className="btn btn-primary px-5 py-3.5">
              Créer mon Wrap
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link href="#etapes" className="btn px-5 py-3.5 text-ink ring-1 ring-ink/25 hover:bg-black/10">
              Comment ça marche
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Laid out like a row of stories: wraps waiting, the one being played, more waiting. */}
          <div className="mt-12 pb-8">
            <HeroStories />
          </div>

          <div className="mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-semibold">
            <span className="flex items-center gap-1.5">
              <LockKeyhole className="h-4 w-4" />
              Rien ne quitte votre téléphone
            </span>
            <span className="flex items-center gap-1.5">
              <BadgeCheck className="h-4 w-4" />
              Sans inscription
            </span>
          </div>
        </section>

        {/* Marquee */}
        <div className="overflow-hidden border-y border-line bg-white py-4">
          <div className="animate-marquee flex w-max gap-10">
            {[...MARQUEE, ...MARQUEE, ...MARQUEE, ...MARQUEE].map((item, i) => (
              <span key={i} className="display flex items-center gap-10 text-2xl text-ink/25">
                {item}
                <span className="h-2.5 w-2.5 rounded-full bg-brand" />
              </span>
            ))}
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-7xl flex-col gap-20 px-4 py-20 sm:px-6">
          {/* Types */}
          <section className="text-center">
            <h2 className="display text-5xl sm:text-7xl">
              Choisissez
              <br />
              votre Wrap
            </h2>
            <p className="mx-auto mt-4 max-w-md text-muted">À partir d&apos;une discussion WhatsApp, d&apos;un quiz, d&apos;un compte GitHub ou d&apos;un simple formulaire. Chaque type a son propre style.</p>
            <div className="panel mt-10 grid gap-3 p-3 text-left sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((entry) => (
                <Link key={entry.type} href={entry.href} className="group rounded-2xl bg-white p-6 transition-shadow hover:shadow-float">
                  <div className="flex items-start justify-between gap-3">
                    <span className={`grid h-12 w-12 place-items-center rounded-2xl ${entry.tint}`}>
                      <TypeIcon type={entry.type} className="h-6 w-6" />
                    </span>
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-white transition-transform group-hover:rotate-45">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="display mt-6 text-3xl">{entry.title}</h3>
                  <p className="mt-2 text-sm text-muted">{entry.pitch}</p>
                  <p className="mt-4 text-xs font-semibold text-ink/50">
                    {entry.source} · {entry.slides}
                  </p>
                </Link>
              ))}
            </div>
            <Link href="/creer" className="btn btn-secondary mt-6 px-5 py-3.5">
              Voir les {CATALOGUE.length} types de Wrap
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </section>

          {/* How it works */}
          <section id="etapes" className="panel grid scroll-mt-24 gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_1.4fr] lg:items-center">
            <div>
              <h2 className="display text-5xl sm:text-7xl">
                Comment ça marche,
                <br />
                en quatre étapes
              </h2>
              <p className="mt-4 max-w-sm text-muted">Pas d&apos;application à installer, pas de compte à créer. Votre Wrap est prêt en deux minutes.</p>
              <Link href="/creer" className="btn btn-primary mt-6">
                Commencer
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <ol className="grid gap-3 sm:grid-cols-2">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex min-h-56 flex-col rounded-2xl bg-white p-5">
                  <div className="flex items-center justify-between">
                    <span className={`pill ${step.pill}`}>Étape 0{i + 1}</span>
                    <step.icon className="h-5 w-5 text-ink/30" />
                  </div>
                  <h3 className="display mt-auto pt-10 text-3xl">{step.title}</h3>
                  <p className="mt-2 text-sm text-muted">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Templates */}
          <section id="modeles" className="scroll-mt-24">
            <div className="text-center">
              <h2 className="display text-5xl sm:text-7xl">
                Des modèles
                <br />
                prêts à remplir
              </h2>
              <p className="mx-auto mt-4 max-w-md text-muted">Des exemples imaginaires. Chaque type de Wrap arrive dans son style, et vous pouvez en changer.</p>
            </div>
            <div className="mt-10 rounded-4xl bg-sun p-3 sm:p-5">
              <TemplateRow />
            </div>
          </section>

          {/* Privacy */}
          <section className="grid gap-8 rounded-4xl bg-ink p-8 text-white sm:p-12 md:grid-cols-[1.3fr_1fr] md:items-center">
            <div>
              <span className="pill bg-mint">
                <ShieldCheck className="h-3.5 w-3.5" />
                Privé
              </span>
              <h2 className="display mt-5 text-5xl sm:text-6xl">
                Vos messages ne sont
                <br />
                lus par personne.
              </h2>
              <p className="mt-4 max-w-lg text-white/70">
                La discussion est analysée dans votre navigateur et n&apos;est jamais envoyée. Pas même à une IA. Seuls les chiffres et vos slides sont enregistrés, et seulement si vous le décidez.
              </p>
              <Link href="/confidentialite" className="btn btn-brand mt-6">
                Ce qui est stocké
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <ul className="grid gap-3">
              {["Le fichier reste sur votre téléphone", "Aucune IA, aucun humain ne lit vos messages", "Les noms peuvent devenir des initiales", "Supprimez votre Wrap quand vous voulez"].map((item) => (
                <li key={item} className="flex items-center gap-3 rounded-2xl bg-white/5 p-4 text-sm font-medium">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-ink">
                    <Check className="h-4 w-4" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          {/* Pricing */}
          <section id="prix" className="scroll-mt-24">
            <div className="text-center">
              <h2 className="display text-[2.5rem] min-[375px]:text-5xl sm:text-7xl">
                Des crédits,
                <br />
                pas d&apos;abonnement
              </h2>
              <p className="mx-auto mt-4 max-w-md text-muted">Vos crédits servent à créer des Wraps et à les exporter. Ils restent sur votre compte, sans date limite.</p>
            </div>
            <div className="panel mx-auto mt-10 grid max-w-4xl gap-3 p-3 md:grid-cols-3">
              <div className="flex min-w-0 flex-col rounded-2xl bg-ink p-6 text-white sm:p-7">
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <Coins className="h-4 w-4 text-brand" />
                  Ce que ça coûte
                </h3>
                <ul className="mt-5 grid gap-4 text-sm">
                  {COSTS.map((cost) => (
                    <li key={cost.label} className="flex items-baseline justify-between gap-3">
                      <span>
                        {cost.label}
                        {cost.note && <span className="block text-xs text-white/60">{cost.note}</span>}
                      </span>
                      <span className="display whitespace-nowrap text-2xl">{cost.value}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-sm text-white/60 md:mt-auto md:pt-5">Un export payé se télécharge autant de fois que vous voulez.</p>
              </div>
              {CREDIT_PACKS.map((pack, index) => (
                <div key={pack.key} className="flex min-w-0 flex-col rounded-2xl bg-white p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">{pack.credits} crédits</h3>
                    <span className={`pill ${index === 0 ? "bg-mint" : "bg-sun"}`}>{index === 0 ? "Pour essayer" : "Le plus avantageux"}</span>
                  </div>
                  <p className="mt-5">
                    <span className="display whitespace-nowrap text-4xl min-[375px]:text-5xl">{formatPrice(pack.amount)}</span>
                  </p>
                  <ul className="mt-5 grid gap-3 text-sm">
                    {packLines(pack.credits).map((use) => (
                      <li key={use} className="flex gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-deep" />
                        {use}
                      </li>
                    ))}
                  </ul>
                  <Link href="/creer" className={`btn mt-6 self-start md:mt-auto ${index === 0 ? "btn-secondary" : "btn-primary"}`}>
                    Créer mon Wrap
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              ))}
            </div>
            <p className="mx-auto mt-4 max-w-4xl rounded-2xl bg-surface p-4 text-center text-sm text-muted">
              <span className="font-semibold text-ink">Toujours gratuit :</span> l&apos;éditeur, tous les thèmes et l&apos;aperçu en story. Paiement par Mobile Money ou carte, sans abonnement.
            </p>
            <Link href="/pro" className="mx-auto mt-3 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink p-5 text-white sm:p-6">
              <span>
                <span className="block font-bold">Vous organisez un événement ?</span>
                <span className="text-sm text-white/70">Un lien et un QR code : votre public fait son Wrap, offert par vous.</span>
              </span>
              <span className="btn btn-primary">
                WrapCraft Pro
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
