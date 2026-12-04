import { X } from "lucide-react";
import Link from "next/link";
import { Logo } from "./brand";

/** Header of the create flow: logo, step progress, close. */
export function FlowHeader({ step, total = 3, closeHref = "/" }: { step?: number; total?: number; closeHref?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4 sm:px-6">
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
        <Link href={closeHref} aria-label="Fermer" className="btn btn-ghost ml-auto h-10 w-10 p-0">
          <X className="h-5 w-5" />
        </Link>
      </div>
    </header>
  );
}
