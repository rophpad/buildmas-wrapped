import type { Metadata } from "next";
import { BasketFlow } from "./BasketFlow";

export const metadata: Metadata = { title: "Wrap basketteur" };

export default function BasketWrapPage() {
  return <BasketFlow />;
}
