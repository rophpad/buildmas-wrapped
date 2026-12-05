/**
 * Reads public GitHub data, straight from the visitor's browser: GitHub's API
 * allows it from any site, and each visitor then uses their own anonymous
 * quota instead of sharing the server's. Only when that quota is used up (a
 * phone network shared by many people) does a request go through our server,
 * which may hold a token.
 *
 * Nothing here needs the person to sign in to GitHub, so private repositories
 * are never seen.
 */

const API = "https://api.github.com";

export type GithubErrorCode = "not_found" | "rate_limit" | "network";

export class GithubError extends Error {
  constructor(readonly code: GithubErrorCode) {
    super(code);
  }
}

export type GhProfile = { login: string; name: string; avatarUrl: string; followers: number; publicRepos: number; createdAt: string; organization: boolean };

export type GhRepo = {
  name: string;
  fullName: string;
  description: string;
  language: string | null;
  stars: number;
  topics: string[];
  fork: boolean;
  createdAt: string;
  pushedAt: string;
  ownerAvatar: string;
  defaultBranch: string;
};

/** `date` keeps the author's own time zone ("2026-03-01T23:10:00.000+01:00"), so hours are theirs. */
export type GhCommit = { sha: string; date: string; message: string; repo: string; author: string; bot: boolean };

export type GhCalendar = { days: { date: string; count: number }[]; total: number; previousTotal: number | null };

export type GhUserData = {
  profile: GhProfile;
  repos: GhRepo[];
  commits: GhCommit[];
  /** More commits exist than the ones read. */
  truncated: boolean;
  calendar: GhCalendar | null;
  prs: number | null;
  mergedPrs: number | null;
};

export type GhContributor = { login: string; commits: number; additions: number; deletions: number };

export type GhRepoData = {
  repo: GhRepo;
  commits: GhCommit[];
  truncated: boolean;
  /** Exact totals per person for the year, when GitHub has them ready. */
  contributors: GhContributor[] | null;
  /** Exact commits per month (January first), from the same source. */
  perMonth: number[] | null;
  mergedPrs: number | null;
  closedIssues: number | null;
};

const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const REPO_NAME = /^[\w.-]{1,100}$/;

/** "torvalds", "@torvalds" or a profile URL → the login, or null. */
export function parseLogin(input: string): string | null {
  const value = input
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^@/, "")
    .replace(/\/+$/, "");
  return LOGIN.test(value) ? value : null;
}

/** "owner/name" or a repository URL → "owner/name", or null. */
export function parseRepo(input: string): string | null {
  const value = input
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");
  const [owner, name, ...rest] = value.split("/");
  if (!owner || !name || rest.length > 0 || !LOGIN.test(owner) || !REPO_NAME.test(name)) return null;
  return `${owner}/${name}`;
}

const limited = (response: Response) => response.status === 429 || response.status === 403;

/** Longest single pause worth taking: GitHub's search quota refills every minute. */
const MAX_WAIT_SECONDS = 70;
/** Most seconds spent waiting within five minutes; past that, the read fails or goes on with less. */
const WAIT_BUDGET_SECONDS = 140;
/** Searches sent in a burst trip GitHub's abuse protection: leave this long between two. */
const SEARCH_GAP_MS = 900;

let waiting: ((seconds: number | null) => void) | null = null;
const pauses: { at: number; seconds: number }[] = [];
let lastSearch = 0;

/** Told how many seconds are left while a read waits for GitHub's quota, then `null` when it resumes. */
export function watchWaiting(listener: ((seconds: number | null) => void) | null) {
  waiting = listener;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Seconds until GitHub accepts requests again, when that is worth waiting for.
 * A refusal that names no delay is GitHub's abuse protection, which asks for a
 * minute: only a read the wrap cannot do without (`patient`) waits that long.
 */
function secondsToWait(response: Response, patient: boolean) {
  const retry = Number(response.headers.get("retry-after"));
  const reset = Number(response.headers.get("x-ratelimit-reset"));
  let seconds: number;
  if (retry > 0) seconds = Math.ceil(retry);
  else if (response.headers.get("x-ratelimit-remaining") === "0" && reset) seconds = Math.max(1, Math.ceil(reset - Date.now() / 1000) + 1);
  else if (patient) seconds = 60;
  else return null;
  const spent = pauses.filter((pause) => Date.now() - pause.at < 5 * 60_000).reduce((sum, pause) => sum + pause.seconds, 0);
  return seconds <= MAX_WAIT_SECONDS && spent + seconds <= WAIT_BUDGET_SECONDS ? seconds : null;
}

async function pause(seconds: number) {
  pauses.push({ at: Date.now(), seconds });
  for (let left = seconds; left > 0; left--) {
    waiting?.(left);
    await sleep(1000);
  }
  waiting?.(null);
}

let searching: Promise<unknown> = Promise.resolve();

/**
 * Searches leave one at a time, whoever asks: two accounts read side by side
 * (a duel) still send GitHub one search after the other, which is all its
 * abuse protection accepts. Everything else is free to overlap.
 */
function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const turn = searching.then(task);
  searching = turn.catch(() => undefined);
  return turn;
}

/** `patient`: the wrap cannot be made without this read, so it may wait a minute for it. */
function get<T>(path: string, patient = true): Promise<T> {
  return path.startsWith("/search/") ? inTurn(() => request<T>(path, patient)) : request<T>(path, patient);
}

async function request<T>(path: string, patient: boolean): Promise<T> {
  const search = path.startsWith("/search/");
  for (;;) {
    if (search) {
      const gap = lastSearch + SEARCH_GAP_MS - Date.now();
      if (gap > 0) await sleep(gap);
      lastSearch = Date.now();
    }
    let response = await fetch(API + path, { headers: { Accept: "application/vnd.github+json" } }).catch(() => null);
    if (!response || limited(response)) {
      const viaServer = await fetch(`/api/github/proxy?path=${encodeURIComponent(path)}`).catch(() => null);
      // 503: the server has no token to help with.
      if (viaServer && viaServer.status !== 503) response = viaServer;
    }
    if (!response) throw new GithubError("network");
    if (limited(response)) {
      const seconds = secondsToWait(response, patient);
      if (seconds === null) throw new GithubError("rate_limit");
      await pause(seconds);
      continue;
    }
    // 422 on a search: the account or repository named in it does not exist (or is private).
    if (response.status === 404 || response.status === 422) throw new GithubError("not_found");
    if (!response.ok) throw new GithubError("network");
    return (await response.json()) as T;
  }
}

type RawUser = { login: string; name: string | null; avatar_url: string; followers: number; public_repos: number; created_at: string; type: string };
type RawRepo = {
  name: string;
  full_name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  topics?: string[];
  fork: boolean;
  created_at: string;
  pushed_at: string | null;
  default_branch?: string;
  owner: { avatar_url: string };
};
type RawCommit = {
  sha: string;
  commit: { message: string; author: { name: string; date: string } };
  author: { login: string; type: string } | null;
  repository: { full_name: string; fork?: boolean };
};

const toRepo = (raw: RawRepo): GhRepo => ({
  name: raw.name,
  fullName: raw.full_name,
  description: raw.description ?? "",
  language: raw.language,
  stars: raw.stargazers_count,
  topics: raw.topics ?? [],
  fork: raw.fork,
  createdAt: raw.created_at,
  pushedAt: raw.pushed_at ?? raw.created_at,
  ownerAvatar: raw.owner.avatar_url,
  defaultBranch: raw.default_branch ?? "main",
});

/** First and last day to read for a year: never past today. */
export function yearRange(year: number, today = new Date()) {
  const end = `${year}-12-31`;
  const now = today.toISOString().slice(0, 10);
  return { from: `${year}-01-01`, to: now < end ? now : end };
}

/**
 * The latest commits matching a search, newest first, 100 per page. A commit
 * shows up once per fork that contains it, so they are de-duplicated. Stops
 * quietly when GitHub's search quota runs out after the first page.
 */
async function searchCommits(query: string, pages: number) {
  const seen = new Map<string, GhCommit>();
  /** Commits only seen in a fork so far. */
  const inFork = new Set<string>();
  let truncated = false;
  for (let page = 1; page <= pages; page++) {
    let items: RawCommit[];
    try {
      const result = await get<{ items: RawCommit[] }>(`/search/commits?q=${encodeURIComponent(query)}&sort=author-date&order=desc&per_page=100&page=${page}`, page === 1);
      items = result.items;
    } catch (error) {
      if (page > 1 && error instanceof GithubError && error.code === "rate_limit") {
        truncated = true;
        break;
      }
      throw error;
    }
    for (const item of items) {
      const known = seen.get(item.sha);
      if (known) {
        // The same commit, this time in the repository it was written for.
        if (inFork.has(item.sha) && !item.repository.fork) {
          known.repo = item.repository.full_name;
          inFork.delete(item.sha);
        }
        continue;
      }
      if (item.repository.fork) inFork.add(item.sha);
      const login = item.author?.login ?? item.commit.author.name;
      seen.set(item.sha, {
        sha: item.sha,
        date: item.commit.author.date,
        message: item.commit.message,
        repo: item.repository.full_name,
        author: login,
        bot: item.author?.type === "Bot" || /\[bot\]$/.test(login),
      });
    }
    if (items.length < 100) break;
    if (page === pages) truncated = true;
  }
  return { commits: [...seen.values()], truncated };
}

/** How many issues or pull requests match; null when the quota is used up. */
async function count(query: string) {
  try {
    const result = await get<{ total_count: number }>(`/search/issues?q=${encodeURIComponent(query)}&per_page=1`, false);
    return result.total_count;
  } catch {
    return null;
  }
}

async function fetchCalendar(login: string, year: number): Promise<GhCalendar | null> {
  try {
    const response = await fetch(`/api/github/calendar?login=${encodeURIComponent(login)}&year=${year}`);
    if (!response.ok) return null;
    const calendar = (await response.json()) as GhCalendar;
    return calendar.days.length > 0 ? calendar : null;
  } catch {
    return null;
  }
}

const repoLists = new Map<string, Promise<GhRepo[]>>();

/** An account's own public repositories, latest push first (200 at most). Read once, for whoever needs them. */
export function userRepos(input: string): Promise<GhRepo[]> {
  const login = parseLogin(input);
  if (!login) return Promise.reject(new GithubError("not_found"));
  const key = login.toLowerCase();
  const known = repoLists.get(key);
  if (known) return known;
  const page = (n: number) => `/users/${login}/repos?per_page=100&sort=pushed&type=owner${n > 1 ? `&page=${n}` : ""}`;
  const list = get<RawRepo[]>(page(1))
    // A full page: there may be more.
    .then(async (first) => (first.length === 100 ? [...first, ...(await get<RawRepo[]>(page(2), false).catch(() => []))] : first))
    .then((raw) => raw.map(toRepo));
  repoLists.set(key, list);
  list.catch(() => repoLists.delete(key));
  return list;
}

const users = new Map<string, Promise<GhUserData>>();

/**
 * Everything public about one account's year. `commitPages` (100 commits each)
 * and `counts` spend GitHub's small search quota (10 a minute per visitor):
 * a duel reads two accounts, so it asks for less of each.
 */
export function fetchUser(input: string, year: number, budget: { commitPages: number; counts: boolean } = { commitPages: 3, counts: true }): Promise<GhUserData> {
  const login = parseLogin(input);
  if (!login) return Promise.reject(new GithubError("not_found"));
  const key = `${login.toLowerCase()}:${year}:${budget.commitPages}:${budget.counts}`;
  const known = users.get(key);
  if (known) return known;
  const { from, to } = yearRange(year);
  const load = (async (): Promise<GhUserData> => {
    // Whatever only needs the name leaves now, with the profile and not after it.
    const reading = Promise.all([userRepos(login), fetchCalendar(login, year), searchCommits(`author:${login} author-date:${from}..${to}`, budget.commitPages)]);
    // An account that does not exist fails here too: the profile's answer is the one reported.
    reading.catch(() => undefined);
    const raw = await get<RawUser>(`/users/${login}`);
    const profile: GhProfile = {
      login: raw.login,
      name: raw.name ?? raw.login,
      avatarUrl: raw.avatar_url,
      followers: raw.followers,
      publicRepos: raw.public_repos,
      createdAt: raw.created_at,
      organization: raw.type === "Organization",
    };
    const [repos, calendar, found] = await reading;
    const prs = await count(`author:${raw.login} type:pr created:${from}..${to}`);
    const mergedPrs = budget.counts ? await count(`author:${raw.login} type:pr is:merged merged:${from}..${to}`) : null;
    return { profile, repos, commits: found.commits, truncated: found.truncated, calendar, prs, mergedPrs };
  })();
  users.set(key, load);
  // A failed read is not kept: the next try starts again.
  load.catch(() => users.delete(key));
  return load;
}

export type GhYearTotal = { year: number; total: number };

/** Contributions of the four full years before `year`, oldest first; empty when they cannot be read. */
export async function fetchHistory(input: string, year: number): Promise<GhYearTotal[]> {
  const login = parseLogin(input);
  if (!login) return [];
  try {
    const response = await fetch(`/api/github/history?login=${encodeURIComponent(login)}&year=${year}`);
    if (!response.ok) return [];
    const json = (await response.json()) as { years?: GhYearTotal[] };
    return Array.isArray(json.years) ? json.years : [];
  } catch {
    return [];
  }
}

/** What the root folder of the latest repositories says about working with AI. */
export type GhAiSignals = {
  /** Repositories whose files could be listed. */
  checked: number;
  /** Instruction files for coding assistants, with the number of repositories that have each. */
  agentFiles: { label: string; value: number }[];
  /** Repositories with at least one of them. */
  agentRepos: number;
  /** Repositories with a `.env` file committed at their root. */
  envRepos: number;
  noReadme: number;
};

const AGENT_FILES: { label: string; match: RegExp }[] = [
  { label: "CLAUDE.md", match: /^(claude\.md|\.claude)$/i },
  { label: "AGENTS.md", match: /^agents?\.md$/i },
  { label: ".cursor", match: /^(\.cursorrules|\.cursor)$/i },
  { label: "GEMINI.md", match: /^(gemini\.md|\.gemini)$/i },
  { label: ".windsurf", match: /^(\.windsurfrules|\.windsurf)$/i },
  { label: ".mcp.json", match: /^\.mcp\.json$/i },
  { label: ".clinerules", match: /^(\.clinerules|\.roo|\.roorules)$/i },
  { label: ".kiro", match: /^\.kiro$/i },
  { label: ".aider", match: /^\.aider/i },
  { label: "llms.txt", match: /^llms(-full)?\.txt$/i },
];
/** A real environment file, not its example. */
const ENV_FILE = /^\.env(\.(local|production|prod|development|dev|staging|test))?$/i;

/**
 * Lists the root of the latest repositories worked on this year (one call
 * each, so only a few, all sent together). Only file names are read, never
 * their content.
 */
export async function fetchAiSignals(repos: GhRepo[], year: number, limit = 6): Promise<GhAiSignals | null> {
  const recent = repos.filter((repo) => !repo.fork && repo.pushedAt.startsWith(`${year}-`)).slice(0, limit);
  const kinds = new Map<string, number>();
  let checked = 0;
  let agentRepos = 0;
  let envRepos = 0;
  let noReadme = 0;
  const listings = await Promise.all(
    recent.map((repo) =>
      get<{ tree: { path: string; type: string }[] }>(`/repos/${repo.fullName}/git/trees/${encodeURIComponent(repo.defaultBranch)}`, false).then(
        (listing) => listing.tree,
        () => null, // An empty repository has no tree; a used-up quota answers nothing either.
      ),
    ),
  );
  for (const names of listings) {
    if (!names) continue;
    checked += 1;
    const found = AGENT_FILES.filter((kind) => names.some((entry) => kind.match.test(entry.path)));
    for (const kind of found) kinds.set(kind.label, (kinds.get(kind.label) ?? 0) + 1);
    if (found.length > 0) agentRepos += 1;
    if (names.some((entry) => entry.type === "blob" && ENV_FILE.test(entry.path))) envRepos += 1;
    if (!names.some((entry) => /^readme(\.|$)/i.test(entry.path))) noReadme += 1;
  }
  if (checked === 0) return null;
  const agentFiles = [...kinds.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  return { checked, agentFiles, agentRepos, envRepos, noReadme };
}

type RawContributor = { author: { login: string } | null; weeks: { w: number; a: number; d: number; c: number }[] };

/** Per-person totals for the year. GitHub computes them on demand and answers 202 until they are ready. */
async function fetchContributors(fullName: string, year: number): Promise<{ people: GhContributor[]; perMonth: number[] } | null> {
  const from = Date.UTC(year, 0, 1) / 1000;
  const to = Date.UTC(year + 1, 0, 1) / 1000;
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(`${API}/repos/${fullName}/stats/contributors`, { headers: { Accept: "application/vnd.github+json" } }).catch(() => null);
    if (!response || (response.status !== 200 && response.status !== 202)) return null;
    if (response.status === 200) {
      const list = (await response.json().catch(() => null)) as RawContributor[] | null;
      if (!Array.isArray(list)) return null;
      const perMonth = Array.from({ length: 12 }, () => 0);
      const people = list
        .map((entry) => {
          const weeks = entry.weeks.filter((week) => week.w >= from && week.w < to);
          // A week is counted in the month it starts in.
          for (const week of weeks) perMonth[new Date(week.w * 1000).getUTCMonth()] += week.c;
          return {
            login: entry.author?.login ?? "",
            commits: weeks.reduce((sum, week) => sum + week.c, 0),
            additions: weeks.reduce((sum, week) => sum + week.a, 0),
            deletions: weeks.reduce((sum, week) => sum + week.d, 0),
          };
        })
        .filter((entry) => entry.login && entry.commits > 0)
        .sort((a, b) => b.commits - a.commits);
      return { people, perMonth };
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  return null;
}

/** A repository's year: who committed, when, and what got merged. */
export async function fetchRepo(input: string, year: number): Promise<GhRepoData> {
  const fullName = parseRepo(input);
  if (!fullName) throw new GithubError("not_found");
  const { from, to } = yearRange(year);
  const repo = toRepo(await get<RawRepo>(`/repos/${fullName}`));
  const [found, totals] = await Promise.all([searchCommits(`repo:${repo.fullName} author-date:${from}..${to}`, 3), fetchContributors(repo.fullName, year)]);
  const mergedPrs = await count(`repo:${repo.fullName} type:pr is:merged merged:${from}..${to}`);
  const closedIssues = await count(`repo:${repo.fullName} type:issue closed:${from}..${to}`);
  return { repo, commits: found.commits, truncated: found.truncated, contributors: totals?.people ?? null, perMonth: totals?.perMonth ?? null, mergedPrs, closedIssues };
}
