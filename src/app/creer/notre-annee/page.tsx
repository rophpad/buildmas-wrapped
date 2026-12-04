import type { Metadata } from "next";
import { FormFlow } from "@/components/create/FormFlow";

export const metadata: Metadata = { title: "Notre 2026" };

export default function CoupleWrapPage() {
  return <FormFlow kind="couple_manual" />;
}
