import type { Metadata } from "next";
import { Suspense } from "react";
import { WhatsAppFlow } from "./WhatsAppFlow";

export const metadata: Metadata = { title: "Importer une discussion WhatsApp" };

export default function WhatsAppPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <WhatsAppFlow />
    </Suspense>
  );
}
