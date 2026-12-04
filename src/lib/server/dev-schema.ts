import { statSync } from "node:fs";
import path from "node:path";
import { migrate } from "drizzle-orm/pglite/migrator";
import { devDb } from "./dev-db";

const MIGRATIONS = path.join(process.cwd(), "drizzle");
const JOURNAL = path.join(MIGRATIONS, "meta", "_journal.json");

const store = globalThis as typeof globalThis & { __wrapDevSchema?: { version: number; ready: Promise<void> } };

function journalVersion() {
  try {
    return statSync(JOURNAL).mtimeMs;
  } catch {
    return 0;
  }
}

/** Applies drizzle/ migrations to the embedded dev database (and again when a new one appears). */
export function prepareDevDb() {
  if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL) return Promise.resolve();
  const version = journalVersion();
  const current = store.__wrapDevSchema;
  if (current && current.version === version) return current.ready;
  const ready = migrate(devDb(), { migrationsFolder: MIGRATIONS }).then(
    () => console.info("🗄️  Base de dev à jour (.pglite/) — pas de DATABASE_URL, PGlite est utilisé."),
    (error) => console.error("Migration de la base de dev impossible", error),
  );
  store.__wrapDevSchema = { version, ready };
  return ready;
}
