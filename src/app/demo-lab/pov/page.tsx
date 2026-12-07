import { notFound } from "next/navigation";
import { PovLab } from "./PovLab";

/** Development only: renders the POV videos for social networks into content/. */
export default function PovPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <PovLab />;
}
