/** Runs once when the server starts, before it handles any request. */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NODE_ENV !== "production" &&
    !process.env.DATABASE_URL
  ) {
    // Development without Neon: create the tables of the embedded database.
    const { prepareDevDb } = await import("@/lib/server/dev-schema");
    await prepareDevDb();
  }
}
