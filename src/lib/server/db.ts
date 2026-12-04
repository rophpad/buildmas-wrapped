import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/db/schema";
import { requireEnv } from "./config";
import { devFallback } from "./dev";
import { devDb } from "./dev-db";
import { prepareDevDb } from "./dev-schema";

function createDb() {
  return drizzle(neon(requireEnv("DATABASE_URL")), { schema });
}

type Db = ReturnType<typeof createDb>;
let instance: Db | undefined;

/** Connects on first use, so the build works without DATABASE_URL. Uses PGlite in dev without it. */
export function db(): Db {
  if (devFallback.db()) {
    void prepareDevDb();
    return devDb() as unknown as Db;
  }
  instance ??= createDb();
  return instance;
}
