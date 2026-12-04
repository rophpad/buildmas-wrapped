import Link from "next/link";

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span aria-hidden className={`grid place-items-center rounded-[10px] bg-ink text-brand ${className}`}>
      <svg viewBox="0 0 24 24" className="h-[58%] w-[58%]" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7l3.2 10L12 9l4.8 8L20 7" />
      </svg>
    </span>
  );
}

/** The wordmark: WRAPCRAFT. */
export function Wordmark({ size = "text-[1.1rem] sm:text-[1.3rem]" }: { size?: string }) {
  return <span className={`display uppercase leading-none tracking-[-0.01em] ${size}`}>WrapCraft</span>;
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex shrink-0 items-center gap-2 sm:gap-2.5 ${className}`} aria-label="WrapCraft, accueil">
      <LogoMark />
      {/* On the narrowest phones the mark alone leaves room for the buttons. */}
      <span className="max-[349px]:hidden">
        <Wordmark />
      </span>
    </Link>
  );
}
