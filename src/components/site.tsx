import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { AccountLink } from "./AccountLink";
import { Logo, Wordmark } from "./brand";
import { HeaderMenu } from "./HeaderMenu";
import { HeaderShell } from "./HeaderShell";

const NAV = [
  { href: "/creer", label: "Créer" },
  { href: "/#modeles", label: "Modèles" },
  { href: "/#prix", label: "Prix" },
  { href: "/pro", label: "Pro" },
  { href: "/confidentialite", label: "Confidentialité" },
];

/** The same links on a phone, in the menu, with the way to the wraps kept on this device. */
const MENU = [NAV[0], { href: "/mes-wraps", label: "Mes Wraps" }, ...NAV.slice(1)];

/** The one header of the site, on every page but the editor. Transparent at the top of the page. `tone="brand"` sits on the coral hero; default is on a light page. */
export function SiteHeader({ tone = "light" }: { tone?: "light" | "brand" }) {
  const brand = tone === "brand";
  const link = `rounded-lg px-3 py-2 text-sm font-semibold text-ink transition-colors ${brand ? "hover:bg-black/10" : "hover:bg-surface"}`;
  return (
    <HeaderShell>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={link}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {/* Wide screens show every link; a phone keeps the create button and puts the rest in a menu. */}
          <div className="hidden items-center gap-1 md:flex">
            <Link href="/mes-wraps" className={link}>
              Mes Wraps
            </Link>
            <AccountLink brand={brand} />
          </div>
          <Link href="/creer" className="btn btn-primary ml-1 px-4 py-2.5 sm:px-5 sm:py-3" aria-label="Créer un Wrap">
            <span className="sm:hidden">Créer</span>
            <span className="hidden sm:inline">Créer un Wrap</span>
            <ArrowUpRight className="hidden h-4 w-4 sm:block" />
          </Link>
          <HeaderMenu items={MENU} brand={brand} />
        </div>
      </div>
    </HeaderShell>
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
        <FooterColumn title="Créer" links={[["/creer/whatsapp?type=couple", "Wrap couple"], ["/creer/whatsapp?type=group", "Wrap groupe"], ["/creer/basket", "Wrap basketteur"], ["/creer/vibe-coder", "Wrap vibe coder"], ["/creer/devfest", "Wrap DevFest"], ["/creer/mon-annee", "Mon année à moi"], ["/creer/github", "Wrap GitHub"], ["/creer", "Tous les types"]]} />
        <FooterColumn title="Aide" links={[["/guide-whatsapp", "Exporter une discussion"], ["/confidentialite", "Confidentialité"], ["/#prix", "Prix"]]} />
        <FooterColumn title="Compte" links={[["/mes-wraps", "Mes Wraps"], ["/compte", "Mon compte"], ["/pro", "WrapCraft Pro"], ["/pro/tableau", "Espace Pro"]]} />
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
