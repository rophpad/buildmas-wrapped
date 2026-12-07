import { googleConfigured } from "@/lib/server/google";
import { LoginForm } from "./LoginForm";

/** The sign-in form, with the Google button when Google sign-in is set up. */
export function SignIn({ next }: { next?: string }) {
  return <LoginForm next={next} google={googleConfigured()} />;
}
