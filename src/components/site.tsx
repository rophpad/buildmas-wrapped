import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { AccountLink } from "./AccountLink";
import { Logo, Wordmark } from "./brand";

const NAV = [
  { href: "/creer", label: "Créer" },
  { href: "/#modeles", label: "Modèles" },
  { href: "/#prix", label: "Prix" },
  { href: "/confidentialite", label: "Confidentialité" },
];

/** `tone="brand"` sits on the coral hero; default is white. */
export function SiteHeader({ tone = "light" }: { tone?: "light" | "brand" }) {
  const brand = tone === "brand";
  return (
    <header className={`sticky top-0 z-40 ${brand ? "bg-brand" : "border-b border-line bg-white/90 backdrop-blur"}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 text-sm font-semibold text-ink transition-colors ${brand ? "hover:bg-black/10" : "hover:bg-surface"}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/mes-wraps"
            className={`hidden rounded-lg px-3 py-2 text-sm font-semibold text-ink sm:inline-flex ${brand ? "hover:bg-black/10" : "hover:bg-surface"}`}
          >
            Mes Wraps
          </Link>
          <AccountLink brand={brand} />
          <Link href="/creer" className="btn btn-primary ml-1" aria-label="Créer un Wrap">
            <span className="sm:hidden">Créer</span>
            <span className="hidden sm:inline">Créer un Wrap</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-block text-brand" aria-label="WrapCraft, accueil">
            <Wordmark size="text-4xl sm:text-5xl" />
          </Link>
          <p className="mt-3 max-w-xs text-sm text-white/60">
            Votre année en stories, faites avec vos vrais chiffres. Sans IA : tout est calculé sur votre téléphone.
          </p>
        </div>
        <FooterColumn title="Créer" links={[["/creer/whatsapp?type=couple", "Wrap couple"], ["/creer/whatsapp?type=group", "Wrap groupe"], ["/creer", "Tous les types"]]} />
        <FooterColumn title="Aide" links={[["/guide-whatsapp", "Exporter une discussion"], ["/confidentialite", "Confidentialité"], ["/#prix", "Prix"]]} />
        <FooterColumn title="Compte" links={[["/mes-wraps", "Mes Wraps"], ["/connexion", "Connexion"]]} />
      </div>
      <p className="border-t border-white/10 py-5 text-center text-xs text-white/50">© 2026 WrapCraft · Fait au Bénin</p>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="text-sm font-semibold">{title}</p>
      <ul className="mt-3 grid gap-2 text-sm text-white/60">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="hover:text-white">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
