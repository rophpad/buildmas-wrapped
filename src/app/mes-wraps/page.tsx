import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site";
import { MyWraps } from "./MyWraps";

export const metadata: Metadata = { title: "Mes Wraps", robots: { index: false } };

export default function MyWrapsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="display text-5xl">Mes Wraps</h1>
        <p className="mt-1 text-muted">Enregistrés sur cet appareil.</p>
        <MyWraps />
      </main>
      <SiteFooter />
    </>
  );
}
