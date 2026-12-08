import type { Metadata } from "next";
import { NotFoundView } from "@/components/NotFound";

export const metadata: Metadata = { title: "Page introuvable" };

/** Every address that matches nothing, and every notFound(): the 404 told as a Wrap. */
export default function NotFound() {
  return <NotFoundView />;
}
