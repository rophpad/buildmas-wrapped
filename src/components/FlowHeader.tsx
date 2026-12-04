import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "./site";

type Props = {
  step?: number;
  total?: number;
  /** Previous step, when it is another page. */
  backHref?: string;
  /** Previous step, when it is on the same page. Wins over `backHref`. */
  onBack?: () => void;
};

const BACK = "btn btn-ghost -ml-2.5 h-9 shrink-0 gap-1.5 px-2.5 text-sm";

/** Top of the create pages: the site's header, then a thin bar with the way back and the step. */
export function FlowHeader({ step, total = 3, backHref, onBack }: Props) {
  const label = (
    <>
      <ArrowLeft className="h-4 w-4" />
      Retour
    </>
  );
  return (
    <>
      <SiteHeader />
      <div className="mx-auto flex h-11 w-full max-w-5xl items-center gap-3 px-4 sm:px-6">
        {onBack ? (
          <button type="button" onClick={onBack} className={BACK}>
            {label}
          </button>
        ) : (
          backHref && (
            <Link href={backHref} className={BACK}>
              {label}
            </Link>
          )
        )}
        {step !== undefined && (
          <div className="ml-auto flex w-40 items-center gap-2.5 sm:w-56">
            <div className="flex flex-1 gap-1.5">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-brand" : "bg-line"}`} />
              ))}
            </div>
            <span className="whitespace-nowrap text-xs font-medium text-muted">
              Étape {step}/{total}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
