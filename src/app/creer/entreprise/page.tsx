import type { Metadata } from "next";
import { FormFlow } from "@/components/create/FormFlow";

export const metadata: Metadata = { title: "Wrap entreprise" };

export default function BusinessWrapPage() {
  return <FormFlow kind="business" />;
}
