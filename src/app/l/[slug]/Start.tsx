"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { setPendingLink } from "@/lib/wrap/link-pass";

/** Goes on to the wrap's create page: the wrap made there is the business's. */
export function Start({ slug, business, href }: { slug: string; business: string; href: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-primary mt-6 w-full"
      onClick={() => {
        setPendingLink(slug, business);
        router.push(href);
      }}
    >
      Commencer
      <ArrowRight className="h-4 w-4" />
    </button>
  );
}
