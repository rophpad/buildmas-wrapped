import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { verifiedEmail } from "./google";

// The real migrations, on an in-memory Postgres.
const testDb = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("./db", () => ({ db: () => testDb.current }));

const { consumeCode, consumeMagicLink, createLogin, MAX_CODE_ATTEMPTS, MAX_LOGINS, tooManyLogins } = await import("./magic-link");

const db = () => testDb.current as ReturnType<typeof drizzle<typeof schema>>;
let n = 0;

beforeAll(async () => {
  testDb.current = drizzle(new PGlite(), { schema });
  await migrate(db(), { migrationsFolder: path.join(process.cwd(), "drizzle") });
});

async function user() {
  const [row] = await db().insert(schema.users).values({ email: `code${++n}@example.com` }).returning();
  return row;
}

const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");
const tokenOf = (url: string) => new URL(url).searchParams.get("token")!;

describe("sign-in codes", () => {
  it("sign in once, to the page asked for", async () => {
    const u = await user();
    const { code } = await createLogin(u.id, "/pro/tableau");
    expect(code).toMatch(/^\d{6}$/);
    expect((await consumeCode(u.id, code))?.redirectTo).toBe("/pro/tableau");
    expect(await consumeCode(u.id, code)).toBeNull();
  });

  it("only the latest e-mail's code works", async () => {
    const u = await user();
    const first = await createLogin(u.id);
    const second = await createLogin(u.id);
    if (first.code !== second.code) expect(await consumeCode(u.id, first.code)).toBeNull();
    expect(await consumeMagicLink(tokenOf(first.url))).not.toBeNull();
    expect(await consumeCode(u.id, second.code)).not.toBeNull();
  });

  it("stop working after too many wrong codes", async () => {
    const u = await user();
    const { code } = await createLogin(u.id);
    for (let i = 0; i < MAX_CODE_ATTEMPTS; i++) expect(await consumeCode(u.id, wrong(code))).toBeNull();
    expect(await consumeCode(u.id, code)).toBeNull();
  });

  it("die with their link, and the link with its code", async () => {
    const u = await user();
    const a = await createLogin(u.id);
    expect(await consumeMagicLink(tokenOf(a.url))).not.toBeNull();
    expect(await consumeCode(u.id, a.code)).toBeNull();
    const b = await createLogin(u.id);
    expect(await consumeCode(u.id, b.code)).not.toBeNull();
    expect(await consumeMagicLink(tokenOf(b.url))).toBeNull();
  });

  it("are limited in number per half hour", async () => {
    const u = await user();
    for (let i = 0; i < MAX_LOGINS - 1; i++) await createLogin(u.id);
    expect(await tooManyLogins(u.id)).toBe(false);
    await createLogin(u.id);
    expect(await tooManyLogins(u.id)).toBe(true);
  });
});

describe("Google's answer", () => {
  const good = { iss: "https://accounts.google.com", aud: "client", exp: Date.now() / 1000 + 600, email: "Ama@Gmail.com", email_verified: true };

  it("gives the verified address, in lower case", () => {
    expect(verifiedEmail(good, "client")).toBe("ama@gmail.com");
  });

  it.each([
    ["another app's token", { ...good, aud: "other" }],
    ["another issuer", { ...good, iss: "https://evil.example" }],
    ["an expired token", { ...good, exp: Date.now() / 1000 - 10 }],
    ["an unverified address", { ...good, email_verified: false }],
    ["no address", { ...good, email: undefined }],
  ])("is refused for %s", (_, claims) => {
    expect(verifiedEmail(claims, "client")).toBeNull();
  });
});
