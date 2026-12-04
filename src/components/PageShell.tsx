import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Logo } from "./brand";

/** Small centered layout for account and payment pages. */
export function PageShell({ children, back = "/" }: { children: React.ReactNode; back?: string }) {
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-xl items-center justify-between px-4">
          <Logo />
          <Link href={back} className="btn btn-ghost px-3 py-2 text-sm">
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 pb-16 pt-8">{children}</main>
    </div>
  );
}
