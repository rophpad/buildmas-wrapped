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

const { bump, createLink, extendPass, knownPicks, linkTotals, liveEvents, passActive, passHistory, revokePassPayment, setLinkActive, setLinkListed, stopPass, syncPlan, sponsorWrap, wrapsUsed, businessFor } = await import("./business");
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
  await db().insert(schema.businessAccounts).values({ userId: user.id, name: `Événement ${n}` });
  if (passDays !== null) {
    // Through the ledger, like a real pass: a stretch, then plan_until worked out from it.
    const end = Date.now() + passDays * DAY;
    await db().insert(schema.businessPasses).values({ userId: user.id, source: "team", startsAt: new Date(Math.min(Date.now(), end) - 10 * DAY), endsAt: new Date(end) });
    await syncPlan(user.id);
  }
  return user;
}

async function payment(userId: string) {
  const [row] = await db().insert(schema.payments).values({ userId, product: BUSINESS_PASS.key, amount: BUSINESS_PASS.amount, status: "completed" }).returning();
  return row.id;
}

const daysFromNow = (date: Date | null | undefined) => Math.round(((date?.getTime() ?? 0) - Date.now()) / DAY);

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

  it("adds a payment's days once, however many times the payment is counted", async () => {
    const user = await owner(null);
    const paid = await payment(user.id);
    await extendPass(user.id, 30, paid);
    const again = await extendPass(user.id, 30, paid);
    expect(daysFromNow(again)).toBe(30);
    expect(await passHistory(user.id)).toHaveLength(1);
  });

  it("stops at once when the team stops it, days to come included", async () => {
    const user = await owner(null);
    await extendPass(user.id, 30, await payment(user.id));
    await extendPass(user.id, 30, await payment(user.id));
    await stopPass(user.id);
    expect(passActive(await businessFor(user.id))).toBe(false);
    expect((await passHistory(user.id)).every((s) => s.endReason === "team")).toBe(true);
  });

  it("loses only the revoked payment's days: the stretch paid after it moves back", async () => {
    const user = await owner(null);
    const first = await payment(user.id);
    const second = await payment(user.id);
    await extendPass(user.id, 30, first);
    expect(daysFromNow(await extendPass(user.id, 30, second))).toBe(60);
    expect(await revokePassPayment(first)).toBe(true);
    const business = await businessFor(user.id);
    expect(passActive(business)).toBe(true);
    expect(daysFromNow(business?.planUntil)).toBe(30);
    // Revoked once: asking again changes nothing.
    expect(await revokePassPayment(first)).toBe(false);
    expect(await revokePassPayment(second)).toBe(true);
    expect(passActive(await businessFor(user.id))).toBe(false);
  });
});

describe("the wraps a pass offers", () => {
  it("are counted per paid month: a new month of pass starts again from zero", async () => {
    const user = await owner(null);
    await db()
      .insert(schema.businessPasses)
      .values([
        { userId: user.id, source: "team", startsAt: new Date(Date.now() - 40 * DAY), endsAt: new Date(Date.now() - 10 * DAY) },
        { userId: user.id, source: "team", startsAt: new Date(Date.now() - 10 * DAY), endsAt: new Date(Date.now() + 20 * DAY) },
      ]);
    await syncPlan(user.id);
    await db()
      .insert(schema.creditEvents)
      .values([
        { userId: user.id, delta: 0, reason: "link", wrapId: wrapId(), fingerprint: PRINT, createdAt: new Date(Date.now() - 20 * DAY) },
        { userId: user.id, delta: 0, reason: "link", wrapId: wrapId(), fingerprint: PRINT, createdAt: new Date(Date.now() - 5 * DAY) },
      ]);
    expect(await wrapsUsed(user.id)).toBe(1);
  });

  it("are only event wraps: a link to an individual wrap offers nothing", async () => {
    const user = await owner(20);
    const link = await createLink(user.id, "Couple", "couple", true);
    expect(await sponsorWrap(link.slug, wrapId(), PRINT)).toEqual({ kind: "closed", state: "missing" });
    expect((await liveEvents()).map((e) => e.slug)).not.toContain(link.slug);
    expect(await wrapsUsed(user.id)).toBe(0);
  });
});

describe("« À l'affiche »", () => {
  const listedSlugs = async () => (await liveEvents()).map((e) => e.slug);

  it("shows a listed link while its pass runs, with its event and business", async () => {
    const user = await owner(20);
    const link = await createLink(user.id, "DevFest Lomé 2026", "devfest", true);
    const event = (await liveEvents()).find((e) => e.slug === link.slug);
    expect(event).toMatchObject({ title: "DevFest Lomé 2026", wrap: DEVFEST_DEFINITION.title });
    expect(event?.business).toMatch(/^Événement/);
  });

  it("never shows a link that is not listed, or turned off", async () => {
    const user = await owner(20);
    const hidden = await createLink(user.id, "Privé", "devfest");
    const off = await createLink(user.id, "Coupé", "devfest", true);
    await setLinkActive(user.id, off.id, false);
    const taken = await createLink(user.id, "Retiré", "devfest", true);
    await setLinkListed(user.id, taken.id, false);
    const slugs = await listedSlugs();
    expect(slugs).not.toContain(hidden.slug);
    expect(slugs).not.toContain(off.slug);
    expect(slugs).not.toContain(taken.slug);
  });

  it("takes the link off the moment the pass ends, is stopped or is revoked", async () => {
    const ended = await owner(-1 / 24 / 60); // ended a minute ago
    const endedLink = await createLink(ended.id, "Fini", "devfest", true);
    const stopped = await owner(20);
    const stoppedLink = await createLink(stopped.id, "Arrêté", "devfest", true);
    const revoked = await owner(null);
    const paid = await payment(revoked.id);
    await extendPass(revoked.id, 30, paid);
    const revokedLink = await createLink(revoked.id, "Remboursé", "devfest", true);
    expect(await listedSlugs()).toEqual(expect.arrayContaining([stoppedLink.slug, revokedLink.slug]));
    await stopPass(stopped.id);
    await revokePassPayment(paid);
    const slugs = await listedSlugs();
    expect(slugs).not.toContain(endedLink.slug);
    expect(slugs).not.toContain(stoppedLink.slug);
    expect(slugs).not.toContain(revokedLink.slug);
  });

  it("takes the link off when the month's wraps are all used", async () => {
    const user = await owner(20);
    const link = await createLink(user.id, "Complet", "devfest", true);
    await db()
      .insert(schema.creditEvents)
      .values(Array.from({ length: BUSINESS_PASS.wraps }, () => ({ userId: user.id, delta: 0, reason: "link", wrapId: wrapId(), fingerprint: PRINT })));
    expect(await listedSlugs()).not.toContain(link.slug);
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
