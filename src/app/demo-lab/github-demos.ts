import { fetchAiSignals, fetchHistory, fetchRepo, fetchUser, type GhCommit, type GhRepo, type GhUserData, userRepos } from "@/lib/github/api";
import { type DevStats, devStats, repoStats } from "@/lib/github/stats";
import { generateGithubWrap } from "@/lib/wrap/github";
import type { Wrap } from "@/lib/wrap/types";
import { ME } from "./people";

const YEAR = 2026;
const today = () => new Date().toISOString().slice(0, 10);

/** The same reading as the create screen: the account's public year, from GitHub. */
async function developer(login: string, depth: "light" | "full" | "ai"): Promise<DevStats> {
  const reading = fetchUser(login, YEAR, depth === "light" ? { commitPages: 2, counts: false } : undefined);
  const extras =
    depth === "ai"
      ? Promise.all([
          fetchHistory(login, YEAR),
          userRepos(login)
            .then((repos) => fetchAiSignals(repos, YEAR))
            .catch(() => null),
        ])
      : null;
  const data = await reading;
  const [history, signals] = extras ? await extras : [[], null];
  return devStats(data, YEAR, today(), { history, signals });
}

export const githubSolo = async (): Promise<Wrap> => generateGithubWrap({ id: "demo-github-solo", mode: "solo", dev: await developer(ME.github, "full") });
export const githubAi = async (): Promise<Wrap> => generateGithubWrap({ id: "demo-github-ai", mode: "ai", dev: await developer(ME.github, "ai") });
export const githubRepo = async (): Promise<Wrap> => generateGithubWrap({ id: "demo-github-repo", mode: "repo", repo: repoStats(await fetchRepo("honojs/hono", YEAR), YEAR) });

/* ------------------------------------------------------------------ */
/* The rival of the duel: made up                                       */
/* ------------------------------------------------------------------ */

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MESSAGES = [
  "feat: add mobile money checkout",
  "fix: handle empty cart",
  "chore: bump dependencies",
  "refactor: split payment service",
  "fix: typo in invoice template",
  "feat: export invoices as PDF",
  "test: cover tontine rounds",
  "docs: update readme",
  "fix: timezone bug on reminders",
  "feat: whatsapp reminder for late payments",
  "style: format with prettier",
  "fix: crash on first launch",
  "feat: dark mode",
  "perf: cache member list",
  "fix: wrong total when two members leave",
  "wip",
  "merge fixes",
  "fix tests",
  "update",
  "feat: invite members by link",
];

const REPOS: [string, string, string | null, string, number][] = [
  ["tontine-bot", "Manage a neighbourhood tontine on WhatsApp", "TypeScript", "2026-01-18", 4],
  ["facture-api", "Invoices API for freelancers", "TypeScript", "2026-02-09", 2],
  ["momo-checkout", "Mobile money checkout widget", "TypeScript", "2026-03-22", 7],
  ["portfolio", "My website", "JavaScript", "2023-05-02", 0],
  ["rappel-sms", "SMS reminders for small shops", "Python", "2026-05-14", 1],
  ["kossi-dotfiles", "", null, "2022-08-11", 0],
  ["go-ledger", "A tiny ledger in Go", "Go", "2026-07-01", 3],
  ["stock-manager", "Stock management for boutiques", "TypeScript", "2025-10-09", 5],
];

/** A developer who works office hours, ships steadily and writes short commit messages. */
export function rival(): DevStats {
  const r = seeded(7_007);
  const login = "kossi-dev";
  const commits: GhCommit[] = [];
  const days: { date: string; count: number }[] = [];
  const end = Date.parse(`${today()}T00:00:00Z`);
  for (let t = Date.UTC(YEAR, 0, 1), index = 0; t <= end; t += 86_400_000, index++) {
    const date = new Date(t).toISOString().slice(0, 10);
    const weekday = (new Date(t).getUTCDay() + 6) % 7;
    // Weekdays, a long summer break and a few quiet weeks.
    const quiet = date >= "2026-08-03" && date <= "2026-08-21";
    const rate = quiet ? 0.03 : weekday < 5 ? 0.82 : weekday === 5 ? 0.25 : 0.1;
    const worked = r() < rate;
    const n = worked ? Math.max(1, Math.round(r() * r() * 9) + 1) : 0;
    let count = n;
    for (let i = 0; i < n; i++) {
      const hour = r() < 0.12 ? 19 + Math.floor(r() * 4) : 9 + Math.floor(r() * 9);
      const minute = Math.floor(r() * 60);
      const stamp = `${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(Math.floor(r() * 60)).padStart(2, "0")}.000+01:00`;
      const repo = REPOS[Math.floor(r() * r() * REPOS.length)][0];
      const message = MESSAGES[Math.floor(r() * MESSAGES.length)] + (r() < 0.07 ? "\n\nCo-authored-by: Copilot <copilot@github.com>" : "");
      commits.push({ sha: Array.from({ length: 10 }, () => Math.floor(r() * 16).toString(16)).join(""), date: stamp, message, repo: `${login}/${repo}`, author: login, bot: false });
    }
    // Reviews, issues and pull requests count in GitHub's calendar too.
    if (worked) count += Math.floor(r() * 3);
    days.push({ date, count });
  }
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const repos: GhRepo[] = REPOS.map(([name, description, language, createdAt, stars]) => ({
    name,
    fullName: `${login}/${name}`,
    description,
    language,
    stars,
    topics: [],
    fork: false,
    createdAt: `${createdAt}T10:00:00Z`,
    pushedAt: createdAt.startsWith("2026") ? `2026-${String(8 + Math.floor(r() * 4)).padStart(2, "0")}-1${Math.floor(r() * 9)}T10:00:00Z` : "2026-04-02T10:00:00Z",
    ownerAvatar: "",
    defaultBranch: "main",
  }));
  const data: GhUserData = {
    profile: { login, name: "Kossi A.", avatarUrl: "", followers: 214, publicRepos: repos.length, createdAt: "2019-03-02T09:00:00Z", organization: false },
    repos,
    commits,
    truncated: false,
    calendar: { days, total, previousTotal: Math.round(total * 0.82) },
    prs: 64,
    mergedPrs: 51,
  };
  return devStats(data, YEAR, today());
}

export const githubDuel = async (): Promise<Wrap> => generateGithubWrap({ id: "demo-github-duel", mode: "duel", a: await developer(ME.github, "light"), b: rival() });
