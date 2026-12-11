import { ArrowUpRight, BarChart3, Check, Link2, QrCode, Sparkles, Ticket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { formatPrice } from "@/lib/format";
import { BUSINESS_PASS } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "WrapCraft Pro, pour les organisateurs",
  description: "Un lien et un QR code : votre public fait son Wrap de votre événement et le partage. Offert par vous.",
};

const STEPS = [
  { title: "Créez un lien", text: "Choisissez un Wrap, ou demandez le vôtre : vos questions, vos couleurs, votre logo." },
  { title: "Partagez-le", text: "Sur l'écran de la salle, les badges, le groupe WhatsApp. Le QR code est prêt à imprimer." },
  { title: "Votre public poste", text: "Chacun fait son Wrap en une minute, sans compte, et le télécharge en entier pour sa story." },
];

const FEATURES = [
  { icon: Link2, title: "Liens privés", text: "Autant de liens que d'événements, à activer ou couper quand vous voulez." },
  { icon: QrCode, title: "QR codes", text: "En PNG pour l'écran, en SVG pour l'impression." },
  { icon: Ticket, title: "À l'affiche", text: "Votre événement sur WrapCraft, dans « À l'affiche » : tout le monde peut faire son Wrap, tant que votre pass court." },
  { icon: Sparkles, title: "Wraps sur mesure", text: "Envoyez vos questions : on prépare un Wrap à vos couleurs, avec votre logo." },
  { icon: BarChart3, title: "Des chiffres, pas des fiches", text: "Visites, Wraps créés, exports, partages et réponses. Jamais de noms, de photos ni de textes." },
];

export default function ProPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-8 sm:px-6 sm:pt-14">
        <section className="text-center">
          <p className="pill mx-auto bg-brand-soft text-brand-deep">WrapCraft Pro</p>
          <h1 className="display mx-auto mt-5 max-w-4xl text-5xl sm:text-7xl">Votre public fait son Wrap. Votre événement est partout.</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">Un lien, un QR code. Chacun répond à quelques questions drôles, obtient son Wrap en entier, et le partage. C&apos;est vous qui l&apos;offrez.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/paiement?pass=business" className="btn btn-primary py-3 text-base">
              Prendre le pass
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link href="/pro/tableau" className="btn btn-secondary py-3 text-base">
              Mon espace Pro
            </Link>
          </div>
        </section>

        <section className="mt-20 grid gap-3 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="panel p-6">
              <span className="display text-5xl text-brand">{i + 1}</span>
              <h2 className="mt-3 text-xl font-bold">{step.title}</h2>
              <p className="mt-2 text-muted">{step.text}</p>
            </div>
          ))}
        </section>

        <section className="mt-20 grid gap-10 md:grid-cols-[1.2fr_1fr] md:items-start">
          <div className="grid gap-6 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <Icon className="h-7 w-7 text-brand-deep" />
                <h3 className="mt-3 font-bold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            ))}
          </div>
          <div className="rounded-3xl bg-ink p-7 text-white">
            <h2 className="text-sm font-bold">Le pass Pro</h2>
            <p className="mt-4">
              <span className="display text-5xl">{formatPrice(BUSINESS_PASS.amount)}</span>
              <span className="text-white/60"> / {BUSINESS_PASS.days} jours</span>
            </p>
            <ul className="mt-6 grid gap-3 text-sm">
              {[`${BUSINESS_PASS.wraps} Wraps offerts à votre public`, "Toutes les slides et tous les exports, images et vidéo", "Liens et QR codes sans limite", "Votre événement « À l'affiche »", "Wraps sur mesure à vos couleurs", "Sans renouvellement automatique"].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  {line}
                </li>
              ))}
            </ul>
            <Link href="/paiement?pass=business" className="btn btn-primary mt-7 w-full">
              Prendre le pass
            </Link>
            <p className="mt-3 text-center text-xs text-white/60">Mobile Money ou carte · un nouveau paiement ajoute 30 jours</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
