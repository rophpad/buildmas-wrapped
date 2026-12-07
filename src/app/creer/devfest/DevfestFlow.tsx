"use client";

import { QuizFlow } from "@/components/create/QuizFlow";
import { DEVFEST_DEFINITION } from "@/lib/wrap/devfest";

/* "Mon DevFest": the event quiz with DevFest's questions (see lib/wrap/devfest.ts). */
export function DevfestFlow() {
  return <QuizFlow definition={DEVFEST_DEFINITION} />;
}
