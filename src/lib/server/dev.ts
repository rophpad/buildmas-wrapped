/**
 * Development preview: in `next dev`, every service whose environment
 * variable is missing is replaced by a local stand-in, so the whole flow can
 * be tried before any account is set up. None of this runs in production.
 */
export const IS_DEV = process.env.NODE_ENV !== "production";

export const devFallback = {
  /** Embedded Postgres (PGlite) in .pglite/ instead of Neon. */
  db: () => IS_DEV && !process.env.DATABASE_URL,
  /** Simulated payment that always succeeds, instead of Chariow. */
  chariow: () => IS_DEV && !process.env.CHARIOW_API_KEY,
  /** Emails printed in the terminal and links shown on screen, instead of Resend. */
  email: () => IS_DEV && !process.env.RESEND_API_KEY,
  /** Every signed-in account may open the admin pages, instead of only ADMIN_EMAILS. */
  admin: () => IS_DEV && !process.env.ADMIN_EMAILS,
};

export const DEV_SESSION_SECRET = "wrap-dev-only-session-secret-0123456789abcdef";
export const DEV_SALE_PREFIX = "dev_";
