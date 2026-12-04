import type { Metadata } from "next";
import { FormFlow } from "@/components/create/FormFlow";

export const metadata: Metadata = { title: "Mon année à moi" };

export default function SoloWrapPage() {
  return <FormFlow kind="solo" />;
}
