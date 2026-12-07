import { notFound } from "next/navigation";
import { Lab } from "./Lab";

/** Development only: builds the example wraps used to show what each type looks like. */
export default function DemoLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Lab />;
}
