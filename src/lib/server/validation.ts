const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Lower-cased, trimmed email, or null if it does not look like one. */
export function normalizeEmail(value: FormDataEntryValue | null | undefined) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null;
}

/** Shape returned by form actions used with useActionState. */
export type FormState = {
  error?: string;
  success?: string;
  /** Development without Resend: the link that would have been emailed. */
  devLink?: string;
  /** Development without Resend: the sign-in code that would have been emailed. */
  devCode?: string;
  /** The address a sign-in code was sent to: the form then asks for the code. */
  email?: string;
} | null;

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
