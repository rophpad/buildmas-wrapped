import type { Metadata } from "next";
import { VibeFlow } from "./VibeFlow";

export const metadata: Metadata = { title: "Mes années vibe coder" };

export default function VibeWrapPage() {
  return <VibeFlow />;
}
