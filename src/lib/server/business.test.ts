import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { BUSINESS_PASS } from "@/lib/pricing";
import { DEVFEST_DEFINITION } from "@/lib/wrap/devfest";

// The real migrations, on an in-memory Postgres.
const testDb = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("./db", () => ({ db: () => testDb.current }));

const { bump, createLink, ensureBusiness, extendPass, knownPicks, linkTotals, setLinkActive, sponsorWrap, wrapsUsed } = await import("./business");
const { hasOpened, unlockedFormats } = await import("./credits");

const db = () => testDb.current as ReturnType<typeof drizzle<typeof schema>>;
const PRINT = "a".repeat(64);
const OTHER = "b".repeat(64);
const DAY = 24 * 60 * 60 * 1000;
let n = 0;
const wrapId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

beforeAll(async () => {
  testDb.current = drizzle(new PGlite(), { schema });
  await migrate(db(), { migrationsFolder: path.join(process.cwd(), "drizzle") });
});

async function owner(passDays: number | null) {
  const [user] = await db().insert(schema.users).values({ email: `pro${++n}@example.com` }).returning();
  await ensureBusiness(user.id);
  if (passDays !== null) await db().update(schema.businessAccounts).set({ planUntil: new Date(Date.now() + passDays * DAY) }).where(sql`user_id = ${user.id}`);
  return user;
}

describe("the Pro pass", () => {
  it("lasts 30 days from today, and a payment while it runs adds 30 days to its end", async () => {
    const user = await owner(null);
    const first = await extendPass(user.id, 30);
    expect(Math.round((first.getTime() - Date.now()) / DAY)).toBe(30);
    const second = await extendPass(user.id, 30);
    expect(Math.round((second.getTime() - first.getTime()) / DAY)).toBe(30);
  });

  it("starts again from today when it had ended", async () => {
    const user = await owner(-10);
    const until = await extendPass(user.id, 30);
    expect(Math.round((until.getTime() - Date.now()) / DAY)).toBe(30);
  });
});

describe("a wrap made from a link", () => {
  let slug: string;
  let user: { id: string };
  beforeEach(async () => {
    user = await owner(20);
    slug = (await createLink(user.id, "DevFest Lomé", "devfest")).slug;
  });

  it("is paid by the pass once, and opens in full with every export for anyone who has it", async () => {
    const id = wrapId();
    expect(await sponsorWrap(slug, id, PRINT)).toEqual({ kind: "ok", counted: true });
    expect(await sponsorWrap(slug, id, PRINT)).toEqual({ kind: "ok", counted: false });
    expect(await wrapsUsed(user.id)).toBe(1);
    expect(await hasOpened(null, id, PRINT)).toBe(true);
    expect(await unlockedFormats(null, id, PRINT)).toEqual(["images", "video"]);
    // Another wrap's data pasted under this id gets nothing.
    expect(await hasOpened(null, id, OTHER)).toBe(false);
    expect(await unlockedFormats(null, id, OTHER)).toEqual([]);
    expect(await sponsorWrap(slug, id, OTHER)).toEqual({ kind: "taken" });
  });

  it("counts the wrap in the link's month", async () => {
    await sponsorWrap(slug, wrapId(), PRINT);
    await sponsorWrap(slug, wrapId(), PRINT);
    const [link] = await db().select().from(schema.links).where(sql`slug = ${slug}`);
    await bump(link.id, "visits");
    const { month, all } = await linkTotals(user.id);
    expect(month.get(link.id)).toEqual({ visits: 1, created: 2, exports: 0, shares: 0 });
    expect(all.get(link.id)?.created).toBe(2);
  });

  it("is not paid once the link is turned off, the pass has ended or the month's wraps are used", async () => {
    const [link] = await db().select().from(schema.links).where(sql`slug = ${slug}`);
    await setLinkActive(user.id, link.id, false);
    expect(await sponsorWrap(slug, wrapId(), PRINT)).toEqual({ kind: "closed", state: "off" });
    await setLinkActive(user.id, link.id, true);

    await db().update(schema.businessAccounts).set({ planUntil: new Date(Date.now() - DAY) }).where(sql`user_id = ${user.id}`);
    expect(await sponsorWrap(slug, wrapId(), PRINT)).toEqual({ kind: "closed", state: "expired" });
    await db().update(schema.businessAccounts).set({ planUntil: new Date(Date.now() + DAY) }).where(sql`user_id = ${user.id}`);

    await db().execute(sql`insert into credit_events (user_id, delta, reason, wrap_id, link_id) select ${user.id}, 0, 'link', gen_random_uuid(), ${link.id} from generate_series(1, ${BUSINESS_PASS.wraps})`);
    expect(await sponsorWrap(slug, wrapId(), PRINT)).toEqual({ kind: "closed", state: "full" });
  });

  it("does nothing for a link that does not exist", async () => {
    expect(await sponsorWrap("nope-nope-nope", wrapId(), PRINT)).toEqual({ kind: "closed", state: "missing" });
  });
});

describe("knownPicks", () => {
  it("keeps only the quiz's own questions and options, once each, and typed answers as 'own'", () => {
    expect(
      knownPicks(DEVFEST_DEFINITION, [
        { key: "role", option: "speaker" },
        { key: "pouvoir", option: "prises" },
        { key: "pouvoir", option: "notes" },
        { key: "phrase", option: "own" },
        { key: "emoji", option: "own" },
        { key: "premiere", option: "Kossi" },
        { key: "nope", option: "x" },
      ]),
    ).toEqual([
      { key: "role", option: "speaker" },
      { key: "pouvoir", option: "prises" },
      { key: "phrase", option: "own" },
    ]);
  });
});
