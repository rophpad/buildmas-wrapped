import type { Metadata } from "next";
import { FormFlow } from "@/components/create/FormFlow";

export const metadata: Metadata = { title: "Wrap organisation" };

export default function OrganisationWrapPage() {
  return <FormFlow kind="organisation" />;
}
