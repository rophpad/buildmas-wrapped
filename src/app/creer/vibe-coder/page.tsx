import type { Metadata } from "next";
import { VibeFlow } from "./VibeFlow";

export const metadata: Metadata = { title: "Mon année de vibe coding" };

export default function VibeWrapPage() {
  return <VibeFlow />;
}
