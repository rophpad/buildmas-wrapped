import type { Metadata } from "next";
import { Suspense } from "react";
import { GithubFlow } from "./GithubFlow";

export const metadata: Metadata = { title: "Wrap GitHub" };

export default function GithubWrapPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <GithubFlow />
    </Suspense>
  );
}
