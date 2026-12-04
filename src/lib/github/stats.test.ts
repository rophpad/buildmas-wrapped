import { describe, expect, it } from "vitest";
import { parseContributionsHtml } from "@/lib/server/github";
import { parseLogin, parseRepo, yearRange, type GhCommit, type GhRepoData } from "./api";
import { agentEra, aiPersona, aiTools, calendarFromCommits, calendarStats, commitStats, isAiRepo, localTime, repoStats } from "./stats";

const commit = (date: string, message: string, patch: Partial<GhCommit> = {}): GhCommit => ({ sha: `${date}-${message}`, date, message, repo: "ada/app", author: "ada", bot: false, ...patch });

describe("aiTools", () => {
  it("reads assistants from co-author lines", () => {
    expect(aiTools("Add login\n\nCo-Authored-By: Claude <noreply@anthropic.com>")).toEqual(["Claude"]);
    expect(aiTools("Fix\n\nCo-authored-by: Copilot <175728472+Copilot@users.noreply.github.com>")).toEqual(["Copilot"]);
    expect(aiTools("Fix\n\nCo-authored-by: Cursor Agent <cursoragent@cursor.com>")).toEqual(["Cursor"]);
    expect(aiTools("Fix\n\nCo-authored-by: Claude Opus 4 <noreply@example.com>")).toEqual(["Claude"]);
  });

  it("reads a generated footer", () => {
    expect(aiTools("Add page\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)")).toEqual(["Claude"]);
  });

  it("counts each assistant once", () => {
    const message = "Refactor\n\nCo-authored-by: Claude <noreply@anthropic.com>\nCo-authored-by: Copilot <copilot@github.com>\nGenerated with Claude Code";
    expect(aiTools(message).sort()).toEqual(["Claude", "Copilot"]);
  });

  it("does not take a person for an assistant", () => {
    expect(aiTools("Pair work\n\nCo-authored-by: Claude Dupont <claude.dupont@gmail.com>")).toEqual([]);
    expect(aiTools("Pair work\n\nCo-authored-by: Devin Martin <devin@example.org>")).toEqual([]);
    expect(aiTools("Ask claude about the cursor position")).toEqual([]);
  });
});

describe("localTime", () => {
  it("keeps the author's own day and hour", () => {
    expect(localTime("2026-03-01T23:10:00.000+01:00")).toEqual({ date: "2026-03-01", hour: 23 });
    expect(localTime("2026-12-03T02:04:50.000-08:00")).toEqual({ date: "2026-12-03", hour: 2 });
  });
});

describe("calendarStats", () => {
  const days = [
    { date: "2026-01-01", count: 0 },
    { date: "2026-01-02", count: 2 },
    { date: "2026-01-03", count: 5 },
    { date: "2026-01-04", count: 1 },
    { date: "2026-01-05", count: 0 },
    { date: "2026-01-06", count: 0 },
    { date: "2026-01-07", count: 0 },
    { date: "2026-01-08", count: 3 },
    { date: "2026-01-09", count: 0 },
    { date: "2026-01-10", count: 9 },
  ];

  it("finds the streak, the break and the record day", () => {
    const stats = calendarStats(days, "2026-01-09");
    expect(stats.total).toBe(11);
    expect(stats.activeDays).toBe(4);
    expect(stats.elapsedDays).toBe(9);
    expect(stats.longestStreak).toEqual({ days: 3, from: "2026-01-02", to: "2026-01-04" });
    expect(stats.longestBreak).toEqual({ days: 3, from: "2026-01-05", to: "2026-01-07" });
    expect(stats.busiestDay).toEqual({ date: "2026-01-03", count: 5 });
    expect(stats.perMonth[0]).toBe(11);
  });

  it("ignores days after today", () => {
    expect(calendarStats(days, "2026-01-09").busiestDay?.count).toBe(5);
    expect(calendarStats(days, "2026-01-10").busiestDay?.count).toBe(9);
  });

  it("counts the week-end", () => {
    // 3 and 4 January 2026 are a Saturday and a Sunday.
    const stats = calendarStats(days, "2026-01-09");
    expect(stats.perWeekday[5]).toBe(5);
    expect(stats.perWeekday[6]).toBe(1);
    expect(stats.weekendPct).toBe(55);
    expect(stats.favoriteWeekday).toBe(5);
  });

  it("copes with an empty year", () => {
    const stats = calendarStats([], "2026-01-09");
    expect(stats.total).toBe(0);
    expect(stats.longestStreak).toBeNull();
    expect(stats.busiestDay).toBeNull();
  });
});

describe("calendarFromCommits", () => {
  it("builds one day per day up to today", () => {
    const days = calendarFromCommits([commit("2026-01-02T10:00:00.000+01:00", "a"), commit("2026-01-02T11:00:00.000+01:00", "b")], 2026, "2026-01-03");
    expect(days).toEqual([
      { date: "2026-01-01", count: 0 },
      { date: "2026-01-02", count: 2 },
      { date: "2026-01-03", count: 0 },
    ]);
  });
});

describe("commitStats", () => {
  const commits = [
    commit("2026-02-01T02:10:00.000+01:00", "fix: login crash"),
    commit("2026-02-01T02:40:00.000+01:00", "wip"),
    commit("2026-02-02T14:00:00.000+01:00", "wip"),
    commit("2026-02-03T14:30:00.000+01:00", "feat: add the export button\n\nA long explanation of what changed and why it matters.\n\nCo-Authored-By: Claude <noreply@anthropic.com>", { repo: "ada/site" }),
    commit("2026-02-03T14:45:00.000+01:00", "Merge branch 'main' into dev"),
  ];
  const stats = commitStats(commits);

  it("reads hours in the author's time", () => {
    expect(stats.count).toBe(5);
    expect(stats.perHour[2]).toBe(2);
    expect(stats.perHour[14]).toBe(3);
    expect(stats.favoriteHour).toBe(14);
    expect(stats.night).toBe(2);
    expect(stats.nightPct).toBe(40);
  });

  it("reads the messages, merges aside", () => {
    expect(stats.messages.read).toBe(4);
    expect(stats.messages.fixes).toBe(1);
    expect(stats.messages.wips).toBe(2);
    expect(stats.messages.repeated).toEqual({ text: "wip", count: 2 });
    expect(stats.messages.shortest).toBe("wip");
    expect(stats.messages.conventionalPct).toBe(50);
  });

  it("measures the share of the assistants", () => {
    expect(stats.ai.commits).toBe(1);
    expect(stats.ai.pct).toBe(20);
    expect(stats.ai.tools).toEqual([{ label: "Claude", value: 1 }]);
    expect(stats.ai.first).toBe("2026-02-03");
    expect(stats.ai.wordsAi).toBeGreaterThan(stats.ai.wordsHuman);
  });

  it("ranks repositories", () => {
    expect(stats.repos[0]).toEqual({ label: "ada/app", value: 4 });
  });
});

describe("AI profile", () => {
  it("names a persona for each share", () => {
    expect(aiPersona(0).title).toBe("L'artisan");
    expect(aiPersona(5).title).toBe("Le curieux");
    expect(aiPersona(25).title).toBe("Le copilote");
    expect(aiPersona(60).title).toBe("Le chef d'orchestre");
    expect(aiPersona(90).title).toBe("Le cyborg");
  });

  it("spots AI projects by whole words only", () => {
    const repo = { name: "x", fullName: "ada/x", description: "", language: null, stars: 0, topics: [] as string[], fork: false, createdAt: "", pushedAt: "", ownerAvatar: "", defaultBranch: "main" };
    expect(isAiRepo({ ...repo, name: "mcp-server" })).toBe(true);
    expect(isAiRepo({ ...repo, topics: ["llm-tools"] })).toBe(true);
    expect(isAiRepo({ ...repo, description: "Un agent qui lit vos mails" })).toBe(true);
    expect(isAiRepo({ ...repo, name: "email-campaign", description: "Maintain the trail map" })).toBe(false);
  });
});

describe("parsing what people type", () => {
  it("accepts a login, an @ or a profile link", () => {
    expect(parseLogin(" @torvalds ")).toBe("torvalds");
    expect(parseLogin("https://github.com/torvalds/")).toBe("torvalds");
    expect(parseLogin("not a login")).toBeNull();
    expect(parseLogin("-dash")).toBeNull();
  });

  it("accepts owner/name or a repository link", () => {
    expect(parseRepo("honojs/hono")).toBe("honojs/hono");
    expect(parseRepo("https://github.com/honojs/hono.git")).toBe("honojs/hono");
    expect(parseRepo("hono")).toBeNull();
    expect(parseRepo("a/b/c")).toBeNull();
  });

  it("never reads past today", () => {
    expect(yearRange(2026, new Date("2026-06-15T12:00:00Z"))).toEqual({ from: "2026-01-01", to: "2026-06-15" });
    expect(yearRange(2025, new Date("2026-06-15T12:00:00Z"))).toEqual({ from: "2025-01-01", to: "2025-12-31" });
  });
});

describe("parseContributionsHtml", () => {
  it("joins each day to its tooltip", () => {
    const html = `
      <td tabindex="0" data-ix="0" aria-selected="false" style="width: 10px" data-date="2026-01-05" id="contribution-day-component-1-0" data-level="2" role="gridcell" class="ContributionCalendar-day"></td>
      <td tabindex="0" data-ix="0" aria-selected="false" style="width: 10px" data-date="2026-01-04" id="contribution-day-component-0-0" data-level="0" role="gridcell" class="ContributionCalendar-day"></td>
      <td tabindex="0" data-date="2026-01-06" id="contribution-day-component-2-0" data-level="4" role="gridcell" class="ContributionCalendar-day"></td>
      <tool-tip id="tooltip-1" for="contribution-day-component-1-0" popover="manual" class="sr-only position-absolute">7 contributions on January 5th.</tool-tip>
      <tool-tip id="tooltip-2" for="contribution-day-component-0-0" popover="manual" class="sr-only position-absolute">No contributions on January 4th.</tool-tip>
      <tool-tip id="tooltip-3" for="contribution-day-component-2-0" popover="manual" class="sr-only position-absolute">1,204 contributions on January 6th.</tool-tip>`;
    expect(parseContributionsHtml(html)).toEqual([
      { date: "2026-01-04", count: 0 },
      { date: "2026-01-05", count: 7 },
      { date: "2026-01-06", count: 1204 },
    ]);
  });
});

describe("repoStats", () => {
  const repo = { name: "app", fullName: "team/app", description: "", language: "TypeScript", stars: 3, topics: [], fork: false, createdAt: "2025-01-01T00:00:00Z", pushedAt: "2026-03-01T00:00:00Z", ownerAvatar: "", defaultBranch: "main" };
  const data: GhRepoData = {
    repo,
    commits: [
      commit("2026-02-01T10:00:00.000+01:00", "feat: a", { author: "ada" }),
      commit("2026-02-02T10:00:00.000+01:00", "feat: b", { author: "ada" }),
      commit("2026-02-03T02:00:00.000+01:00", "fix: c", { author: "ada" }),
      commit("2026-02-04T03:00:00.000+01:00", "fix: d", { author: "ada" }),
      commit("2026-03-01T01:00:00.000+01:00", "fix: e", { author: "bob" }),
      commit("2026-03-02T02:00:00.000+01:00", "fix: f", { author: "bob" }),
      commit("2026-03-03T09:00:00.000+01:00", "chore: bump", { author: "dependabot[bot]", bot: true }),
      commit("2026-03-04T09:00:00.000+01:00", "chore: bump", { author: "dependabot[bot]", bot: true }),
    ],
    truncated: false,
    contributors: null,
    perMonth: null,
    mergedPrs: 4,
    closedIssues: 2,
  };

  it("ranks people and keeps robots apart", () => {
    const stats = repoStats(data, 2026);
    expect(stats.people).toEqual([
      { label: "ada", value: 4 },
      { label: "bob", value: 2 },
    ]);
    expect(stats.botCommits).toBe(2);
    expect(stats.topBot).toEqual({ label: "dependabot[bot]", value: 2 });
    expect(stats.commits).toBe(8);
    expect(stats.exact).toBe(false);
    expect(stats.perMonth[1]).toBe(4);
    expect(stats.perMonth[2]).toBe(4);
  });

  it("shares the trophies across the team", () => {
    const awards = repoStats(data, 2026).awards;
    expect(awards[0]).toMatchObject({ title: "Le marathonien", login: "ada" });
    // Ada also has two night commits, but she already holds a trophy.
    expect(awards[1]).toMatchObject({ title: "Le hibou", login: "bob" });
    // Nobody is left without a trophy: the best score wins.
    expect(awards[2]).toMatchObject({ title: "Le pompier", login: "ada" });
  });

  it("prefers GitHub's exact totals when it has them", () => {
    const perMonth = [0, 40, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const stats = repoStats({ ...data, perMonth, contributors: [{ login: "ada", commits: 70, additions: 900, deletions: 300 }, { login: "bob", commits: 30, additions: 100, deletions: 20 }] }, 2026);
    expect(stats.exact).toBe(true);
    expect(stats.commits).toBe(100);
    expect(stats.monthsExact).toBe(true);
    expect(stats.perMonth).toEqual(perMonth);
    expect(stats.people[0]).toEqual({ label: "ada", value: 70 });
  });
});

describe("the AI era", () => {
  it("compares the monthly pace before and since coding agents", () => {
    const history = [
      { year: 2022, total: 365 },
      { year: 2023, total: 365 },
      { year: 2024, total: 366 },
      { year: 2025, total: 1095 },
    ];
    // 2026 so far: 3 a day over 100 days.
    const era = agentEra(history, { year: 2026, total: 300, elapsedDays: 100 }, 2020);
    expect(era).toMatchObject({ before: 30, after: 91, from: 2022 });
    expect(era?.ratio).toBeCloseTo(3, 1);
  });

  it("leaves out the years before the account existed", () => {
    const history = [
      { year: 2022, total: 0 },
      { year: 2023, total: 0 },
      { year: 2024, total: 366 },
      { year: 2025, total: 730 },
    ];
    expect(agentEra(history, { year: 2026, total: 200, elapsedDays: 100 }, 2024)).toMatchObject({ from: 2024, before: 30, after: 61 });
  });

  it("has nothing to say without a year before agents", () => {
    expect(agentEra([{ year: 2025, total: 500 }], { year: 2026, total: 200, elapsedDays: 100 }, 2025)).toBeNull();
    expect(agentEra([], { year: 2026, total: 200, elapsedDays: 100 }, 2020)).toBeNull();
  });

  it("finds the busiest hour, across time zones", () => {
    const stats = commitStats([
      commit("2026-05-01T09:00:00.000+02:00", "a"),
      commit("2026-05-01T14:00:00.000+02:00", "b"),
      commit("2026-05-01T14:20:00.000+02:00", "c"),
      // 14:50 in Paris, written from New York.
      commit("2026-05-01T08:50:00.000-04:00", "d"),
      commit("2026-05-01T15:30:00.000+02:00", "e"),
    ]);
    expect(stats.burst).toEqual({ count: 3, date: "2026-05-01", hour: 14 });
  });

  it("counts the commits that take a secret back out", () => {
    const stats = commitStats([
      commit("2026-05-01T09:00:00.000+02:00", "remove api key"),
      commit("2026-05-02T09:00:00.000+02:00", "oups le .env"),
      commit("2026-05-03T09:00:00.000+02:00", "Delete leaked credentials from config"),
      commit("2026-05-04T09:00:00.000+02:00", "add token refresh to the client"),
      commit("2026-05-05T09:00:00.000+02:00", "remove unused imports"),
    ]);
    expect(stats.messages.secrets).toBe(3);
  });
});
