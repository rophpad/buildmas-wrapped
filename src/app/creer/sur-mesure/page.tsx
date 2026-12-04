import type { Metadata } from "next";
import { FormFlow } from "@/components/create/FormFlow";

export const metadata: Metadata = { title: "Wrap sur mesure" };

export default function CustomWrapPage() {
  return <FormFlow kind="custom" />;
}
