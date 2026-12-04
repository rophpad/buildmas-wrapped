import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";

/*
 * Development-only database: Postgres compiled to WebAssembly (PGlite),
 * stored in .pglite/ so data survives restarts. Kept on globalThis so hot
 * reloads reuse the same instance.
 */
function createDevDb() {
  return drizzle(new PGlite(path.join(process.cwd(), ".pglite")), { schema });
}

type DevDb = ReturnType<typeof createDevDb>;
const store = globalThis as typeof globalThis & { __wrapDevDb?: DevDb };

export function devDb() {
  store.__wrapDevDb ??= createDevDb();
  return store.__wrapDevDb;
}
