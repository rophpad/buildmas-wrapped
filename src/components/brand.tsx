import Link from "next/link";

/**
 * Two stories stacked at 45°, the second a little lower: a pen running along
 * their bottom edges draws the W. `tile` puts them on the ink square used for
 * app icons.
 */
export function StoriesMark({ back = "#151334", front = "#ff5c39", backBar = "#ff5c39", frontBar = "#ffffff", className }: { back?: string; front?: string; backBar?: string; frontBar?: string; className?: string }) {
  return (
    <svg viewBox="-31 -31 95 69" className={className} aria-hidden>
      {[
        { x: 0, y: 0, fill: back, bar: backBar },
        { x: 33, y: 7, fill: front, bar: frontBar },
      ].map((card) => (
        <g key={card.x} transform={`translate(${card.x} ${card.y}) rotate(45)`}>
          <rect x={-17} y={-25.5} width={34} height={51} rx={6} fill={card.fill} />
          <rect x={-10.9} y={-21.4} width={21.8} height={2.6} rx={1.3} fill={card.bar} />
        </g>
      ))}
    </svg>
  );
}

/** The mark on its ink square, as on the app icon: it shows on the coral, white and cream headers alike. */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span aria-hidden className={`grid place-items-center rounded-[10px] bg-ink ${className}`}>
      <StoriesMark className="w-[84%]" back="#faf5ee" front="#ff5c39" backBar="#ff5c39" frontBar="#ffffff" />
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
