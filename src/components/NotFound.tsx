import { ArrowUpRight, Home } from "lucide-react";
import Link from "next/link";
import { StoriesMark } from "./brand";
import { SiteHeader } from "./site";

/*
 * The 404, told as a Wrap: a little story of three slides that plays by
 * itself (pure CSS, see "Lost story" in globals.css), next to the way back.
 * No client JavaScript: the root not-found ships with every page.
 */

function Bars({ color }: { color: string }) {
  return (
    <div className="absolute inset-x-4 top-4 z-10 flex gap-1" aria-hidden>
      {[1, 2, 3].map((n) => (
        <span key={n} className="h-[3px] flex-1 overflow-hidden rounded-full" style={{ background: `${color}40` }}>
          <span className={`lost-bar lost-bar-${n} block h-full origin-left rounded-full`} style={{ background: color }} />
        </span>
      ))}
    </div>
  );
}

function Mark({ color, back, front }: { color: string; back: string; front: string }) {
  return (
    <div className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-1.5" style={{ color }}>
      <StoriesMark className="w-4" back={back} front={front} backBar={front} frontBar={back} />
      <span className="font-display text-[11px] font-extrabold uppercase tracking-tight">WrapCraft</span>
    </div>
  );
}

/** Two googly eyes, the sticker of the first slide. Their pupils look around. */
function GooglyEyes() {
  return (
    <svg viewBox="0 0 120 64" className="w-24" aria-hidden>
      {[32, 88].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={32} r={27} fill="#fff" />
          <circle className="lost-pupil" cx={cx} cy={36} r={12} fill="#151334" />
          <circle className="lost-pupil" cx={cx + 4} cy={31} r={3.5} fill="#fff" />
        </g>
      ))}
    </svg>
  );
}

function LostStory() {
  return (
    <div className="lost-story relative aspect-[9/16] w-[280px] shrink-0 overflow-hidden rounded-[28px] shadow-float sm:w-[310px]" role="img" aria-label="Erreur 404 : 0 page trouvée à cette adresse.">
      {/* 1. The headline number */}
      <section className="lost-slide lost-slide-1 absolute inset-0 bg-brand px-7 pt-14 text-ink">
        <Bars color="#151334" />
        <p className="pill bg-white/30">Le Wrap de cette page</p>
        <div className="absolute right-6 top-24">
          <GooglyEyes />
        </div>
        <p className="font-display mt-28 text-[9.5rem] font-extrabold leading-[0.8] tracking-[-0.06em]">0</p>
        <p className="font-display mt-4 text-3xl font-extrabold leading-[1.05] tracking-tight">page trouvée à cette adresse.</p>
        <Mark color="#151334" back="#151334" front="#ffffff" />
      </section>

      {/* 2. The "top moment" */}
      <section className="lost-slide lost-slide-2 absolute inset-0 bg-ink px-7 pt-14 text-white">
        <Bars color="#ffffff" />
        <p className="pill bg-white/10 text-white">Moment le plus marquant</p>
        <p className="font-display mt-24 text-[7.5rem] font-extrabold leading-[0.85] tracking-[-0.06em] text-brand">404</p>
        <p className="font-display mt-5 text-2xl font-extrabold leading-tight tracking-tight">Une page introuvable.</p>
        <p className="mt-2 text-sm text-white/65">Adresse mal tapée, ou page déplacée. Ça arrive aux meilleurs.</p>
        <Mark color="#ffffff" back="#ff5c39" front="#ffffff" />
      </section>

      {/* 3. What next */}
      <section className="lost-slide lost-slide-3 absolute inset-0 bg-surface px-7 pt-14 text-ink">
        <Bars color="#151334" />
        <p className="pill bg-ink/5">Et maintenant ?</p>
        <div className="mx-auto mt-10 grid h-36 w-28 place-items-center rounded-t-full bg-brand">
          <StoriesMark className="w-14" back="#151334" front="#ffffff" backBar="#ffffff" frontBar="#ff5c39" />
        </div>
        <p className="font-display mt-6 text-[2rem] font-extrabold leading-[1.02] tracking-tight">Votre Wrap vous attend.</p>
        <p className="mt-3 flex flex-wrap gap-1.5">
          {["Couple", "Groupe WhatsApp", "GitHub", "Événement"].map((t) => (
            <span key={t} className="chip bg-white text-ink ring-1 ring-line">
              {t}
            </span>
          ))}
        </p>
        <Mark color="#151334" back="#151334" front="#ff5c39" />
      </section>
    </div>
  );
}

/** The whole 404 page: the site's header, the story, and the way back. */
export function NotFoundView() {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-4 py-10 sm:px-6 md:grid-cols-[auto_1fr] md:gap-16">
        <div className="flex justify-center">
          <LostStory />
        </div>
        <div className="text-center md:text-left">
          <p className="pill bg-brand-soft text-brand-deep">Erreur 404</p>
          <h1 className="display mt-4 text-5xl sm:text-6xl">Cette page n&apos;est pas dans le Wrap.</h1>
          <p className="mx-auto mt-4 max-w-md text-lg text-muted md:mx-0">L&apos;adresse est peut-être mal tapée, ou la page a changé de place. Vos Wraps, eux, n&apos;ont pas bougé.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-2 md:justify-start">
            <Link href="/" className="btn btn-primary">
              <Home className="h-4 w-4" />
              Retour à l&apos;accueil
            </Link>
            <Link href="/creer" className="btn btn-brand">
              Créer un Wrap
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <p className="mt-6 text-sm text-muted">
            Ou allez voir{" "}
            <Link href="/mes-wraps" className="font-semibold text-ink underline-offset-4 hover:underline">
              Mes Wraps
            </Link>
            ,{" "}
            <Link href="/evenements" className="font-semibold text-ink underline-offset-4 hover:underline">
              À l&apos;affiche
            </Link>{" "}
            ou{" "}
            <Link href="/#modeles" className="font-semibold text-ink underline-offset-4 hover:underline">
              les modèles
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
