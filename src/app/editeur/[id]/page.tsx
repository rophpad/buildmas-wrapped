import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorLoader } from "@/components/editor/EditorLoader";

export const metadata: Metadata = { title: "Éditeur", robots: { index: false } };

export default function EditorPage({ params }: PageProps<"/editeur/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-canvas" />}>
      <EditorLoader params={params} />
    </Suspense>
  );
}
