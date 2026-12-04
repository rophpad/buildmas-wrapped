import { ArrowLeft, X } from "lucide-react";
import Link from "next/link";
import { Logo } from "./brand";

type Props = {
  step?: number;
  total?: number;
  /** Where the cross leaves the flow to. */
  closeHref?: string;
  /** Previous step, when it is another page. */
  backHref?: string;
  /** Previous step, when it is on the same page. Wins over `backHref`. */
  onBack?: () => void;
};

const BACK = "btn btn-ghost -ml-2 h-10 shrink-0 gap-1.5 px-2.5 text-sm";

/** Header of the create flow: back to the previous step, logo, step progress, close. */
export function FlowHeader({ step, total = 3, closeHref = "/", backHref, onBack }: Props) {
  const label = (
    <>
      <ArrowLeft className="h-5 w-5" />
      <span className="hidden sm:inline">Retour</span>
    </>
  );
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Étape précédente" className={BACK}>
            {label}
          </button>
        ) : (
          backHref && (
            <Link href={backHref} aria-label="Étape précédente" className={BACK}>
              {label}
            </Link>
          )
        )}
        <Logo />
        {step !== undefined && (
          <div className="mx-auto hidden w-full max-w-xs items-center gap-3 sm:flex">
            <div className="flex flex-1 gap-1.5">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-brand" : "bg-line"}`} />
              ))}
            </div>
            <span className="text-xs font-medium text-muted">
              Étape {step}/{total}
            </span>
          </div>
        )}
        <Link href={closeHref} aria-label="Fermer" className="btn btn-ghost ml-auto h-10 w-10 shrink-0 p-0">
          <X className="h-5 w-5" />
        </Link>
      </div>
    </header>
  );
}
