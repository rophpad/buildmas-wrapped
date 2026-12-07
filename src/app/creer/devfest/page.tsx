import type { Metadata } from "next";
import { DevfestFlow } from "./DevfestFlow";

export const metadata: Metadata = { title: "Mon DevFest" };

export default function DevfestWrapPage() {
  return <DevfestFlow />;
}
