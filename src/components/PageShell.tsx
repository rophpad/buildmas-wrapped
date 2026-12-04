import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "./site";

/** Small centered layout for account and payment pages, under the site's header. */
export function PageShell({ children, back = "/" }: { children: React.ReactNode; back?: string }) {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-2">
        <Link href={back} className="btn btn-ghost -ml-2.5 mb-5 h-9 gap-1.5 px-2.5 text-sm">
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Link>
        {children}
      </main>
    </div>
  );
}
