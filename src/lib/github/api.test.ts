import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchAiSignals, fetchUser, type GhRepo, userRepos } from "./api";

/*
 * GitHub played by a fake: every request is noted with when it left and when
 * it was answered, so the order of the reads can be checked without a network.
 */
type Call = { url: string; start: number; end: number };
let calls: Call[] = [];

const commit = (i: number) => ({ sha: `sha${i}`, commit: { message: `commit ${i}`, author: { name: "Ada", date: "2026-03-01T10:00:00.000+01:00" } }, author: { login: "ada", type: "User" }, repository: { full_name: "ada/app" } });
const rawRepo = (i: number) => ({ name: `r${i}`, full_name: `ada/r${i}`, description: null, language: "Go", stargazers_count: 1, fork: false, created_at: "2025-01-01T00:00:00Z", pushed_at: "2026-02-01T00:00:00Z", default_branch: "main", owner: { avatar_url: "" } });

function github(url: string): { ms: number; status?: number; body: unknown } {
  if (url.includes("/api/github/calendar")) return { ms: 1200, body: { days: [{ date: "2026-01-01", count: 2 }], total: 2, previousTotal: 1 } };
  if (url.includes("/api/github/proxy")) return { ms: 50, status: 503, body: {} };
  if (url.includes("/search/commits")) {
    if (url.includes("ghost")) return { ms: 300, status: 422, body: {} };
    const page = Number(/[?&]page=(\d+)/.exec(url)![1]);
    return { ms: 1500, body: { items: Array.from({ length: page < 3 ? 100 : 40 }, (_, i) => commit(page * 1000 + i)) } };
  }
  if (url.includes("/search/issues")) return { ms: 500, body: { total_count: url.includes("merged") ? 7 : 9 } };
  if (url.includes("/git/trees/")) return { ms: 300, body: { tree: [{ path: url.includes("/r1/") ? "CLAUDE.md" : "README.md", type: "blob" }] } };
  if (/\/users\/[^/]+\/repos/.test(url)) return { ms: 400, body: [rawRepo(1), rawRepo(2), rawRepo(3)] };
  if (url.endsWith("/users/ghost")) return { ms: 500, status: 404, body: {} };
  if (/\/users\/[^/]+$/.test(url)) return { ms: 500, body: { login: url.split("/").pop(), name: null, avatar_url: "", followers: 1, public_repos: 3, created_at: "2020-01-01T00:00:00Z", type: "User" } };
  throw new Error(`unexpected ${url}`);
}

beforeEach(() => {
  calls = [];
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-05T12:00:00Z"));
  vi.stubGlobal("fetch", (input: string) => {
    const call: Call = { url: input, start: Date.now(), end: Infinity };
    calls.push(call);
    const answer = github(input);
    return new Promise((resolve) =>
      setTimeout(() => {
        call.end = Date.now();
        resolve(new Response(JSON.stringify(answer.body), { status: answer.status ?? 200 }));
      }, answer.ms),
    );
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Lets the fake's clock run until the read is over. */
async function settle<T>(promise: Promise<T>) {
  let done = false;
  const watched = promise.then(
    (value) => ((done = true), { value }),
    (error: unknown) => ((done = true), { error }),
  );
  while (!done) await vi.advanceTimersByTimeAsync(50);
  return watched;
}

const since = (t0: number, match: string) => calls.filter((call) => call.url.includes(match)).map((call) => call.start - t0);
const searches = () => calls.filter((call) => call.url.includes("/search/"));

describe("fetchUser", () => {
  it("starts everything with the profile, and sends searches one at a time", async () => {
    const t0 = Date.now();
    const { value } = (await settle(fetchUser("ada", 2026))) as { value: Awaited<ReturnType<typeof fetchUser>> };
    expect(value.commits).toHaveLength(240);
    expect(value).toMatchObject({ prs: 9, mergedPrs: 7, truncated: false });
    expect(value.repos).toHaveLength(3);
    expect(value.calendar?.total).toBe(2);
    // Nothing waits for the profile.
    expect(since(t0, "/users/ada")).toEqual([0, 0]);
    expect(since(t0, "/api/github/calendar")).toEqual([0]);
    expect(since(t0, "/search/commits")[0]).toBe(0);
    // Five searches, never two at once, never less than 900 ms apart.
    const sent = searches();
    expect(sent).toHaveLength(5);
    for (let i = 1; i < sent.length; i++) {
      expect(sent[i].start).toBeGreaterThanOrEqual(sent[i - 1].end);
      expect(sent[i].start - sent[i - 1].start).toBeGreaterThanOrEqual(900);
    }
  });

  it("keeps two accounts' searches in turn when they are read side by side", async () => {
    await settle(Promise.all([fetchUser("bea", 2026, { commitPages: 2, counts: false }), fetchUser("carl", 2026, { commitPages: 2, counts: false })]));
    const sent = searches();
    expect(sent).toHaveLength(6);
    expect(new Set(sent.slice(0, 2).map((call) => /author%3A(\w+)/.exec(call.url)![1]))).toEqual(new Set(["bea", "carl"]));
    for (let i = 1; i < sent.length; i++) {
      expect(sent[i].start).toBeGreaterThanOrEqual(sent[i - 1].end);
      expect(sent[i].start - sent[i - 1].start).toBeGreaterThanOrEqual(900);
    }
    // The rest overlaps: both profiles left at the same moment.
    const profiles = calls.filter((call) => /\/users\/(bea|carl)$/.test(call.url));
    expect(profiles[0].start).toBe(profiles[1].start);
  });

  it("says an unknown account does not exist", async () => {
    const { error } = (await settle(fetchUser("ghost", 2026))) as { error: { code: string } };
    expect(error.code).toBe("not_found");
    // And a later try starts again from scratch.
    const before = calls.length;
    await settle(fetchUser("ghost", 2026));
    expect(calls.length).toBeGreaterThan(before);
  });
});

describe("userRepos", () => {
  it("reads an account's repositories once", async () => {
    const [first, second] = [userRepos("Dan"), userRepos("dan")];
    expect(first).toBe(second);
    const { value } = (await settle(first)) as { value: GhRepo[] };
    expect(value.map((repo) => repo.fullName)).toEqual(["ada/r1", "ada/r2", "ada/r3"]);
    expect(calls).toHaveLength(1);
  });
});

describe("fetchAiSignals", () => {
  it("lists the repositories together", async () => {
    const repos = ((await settle(userRepos("eve"))) as { value: GhRepo[] }).value;
    const t0 = Date.now();
    const { value } = (await settle(fetchAiSignals(repos, 2026))) as { value: Awaited<ReturnType<typeof fetchAiSignals>> };
    expect(since(t0, "/git/trees/")).toEqual([0, 0, 0]);
    expect(Date.now() - t0).toBeLessThan(400);
    expect(value).toEqual({ checked: 3, agentFiles: [{ label: "CLAUDE.md", value: 1 }], agentRepos: 1, envRepos: 0, noReadme: 1 });
  });
});
