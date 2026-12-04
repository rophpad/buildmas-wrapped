import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { MyWraps } from "./MyWraps";

export const metadata: Metadata = { title: "Mes Wraps", robots: { index: false } };

export default function MyWrapsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="display text-5xl">Mes Wraps</h1>
            <p className="mt-1 text-muted">Vos brouillons et les Wraps de votre compte.</p>
          </div>
          <Link href="/creer" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Nouveau Wrap
          </Link>
        </div>
        <MyWraps />
      </main>
      <SiteFooter />
    </>
  );
}
