/**
 * The two GitHub reads the browser cannot do itself: the contribution
 * calendar (not part of the anonymous API), and API calls once a visitor's
 * anonymous quota is used up.
 *
 * With GITHUB_TOKEN (any token without scopes: it only reads public data) the
 * calendar comes from the GraphQL API and the fallback is available. Without
 * it, the calendar is read from the public profile page.
 */

export type Calendar = { days: { date: string; count: number }[]; total: number; previousTotal: number | null };

const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; value: Calendar }>();

export function isLogin(value: string) {
  return LOGIN.test(value);
}

/** The days of a profile's contribution calendar, from its HTML. */
export function parseContributionsHtml(html: string) {
  const dates = new Map<string, string>();
  for (const [tag] of html.matchAll(/<td\b[^>]*ContributionCalendar-day[^>]*>/g)) {
    const date = /\sdata-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1];
    const id = /\sid="([^"]+)"/.exec(tag)?.[1];
    if (date && id) dates.set(id, date);
  }
  const days: { date: string; count: number }[] = [];
  for (const [, id, text] of html.matchAll(/<tool-tip\b[^>]*\sfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const date = dates.get(id);
    if (!date) continue;
    const found = /^\s*(\d[\d,.]*)\s+contribution/i.exec(text);
    days.push({ date, count: found ? Number(found[1].replace(/[,.]/g, "")) : 0 });
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

async function scrape(login: string, from: string, to: string) {
  const response = await fetch(`https://github.com/users/${login}/contributions?from=${from}&to=${to}`, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; calendar-reader)", Accept: "text/html", "X-Requested-With": "XMLHttpRequest" },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub a répondu ${response.status}`);
  return parseContributionsHtml(await response.text()).filter((day) => day.date >= from && day.date <= to);
}

const QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!, $prevFrom: DateTime!, $prevTo: DateTime!) {
  user(login: $login) {
    current: contributionsCollection(from: $from, to: $to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
    previous: contributionsCollection(from: $prevFrom, to: $prevTo) {
      contributionCalendar { totalContributions }
    }
  }
}`;

type GraphResult = {
  data?: {
    user: {
      current: { contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] } };
      previous: { contributionCalendar: { totalContributions: number } };
    } | null;
  };
};

async function viaGraphql(token: string, login: string, year: number, prevTo: string): Promise<Calendar | null> {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "calendar-reader" },
    body: JSON.stringify({
      query: QUERY,
      variables: { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z`, prevFrom: `${year - 1}-01-01T00:00:00Z`, prevTo: `${prevTo}T23:59:59Z` },
    }),
  });
  if (!response.ok) throw new Error(`GitHub a répondu ${response.status}`);
  const user = ((await response.json()) as GraphResult).data?.user;
  if (!user) return null;
  const days = user.current.contributionCalendar.weeks
    .flatMap((week) => week.contributionDays)
    .filter((day) => day.date.startsWith(`${year}-`))
    .map((day) => ({ date: day.date, count: day.contributionCount }));
  return { days, total: days.reduce((sum, day) => sum + day.count, 0), previousTotal: user.previous.contributionCalendar.totalContributions };
}

/**
 * A year of contributions per day, and the previous year's total up to the
 * same day (so a year still running compares fairly). Null: no such account.
 */
export async function contributionCalendar(login: string, year: number, today = new Date()): Promise<Calendar | null> {
  const key = `${login.toLowerCase()}:${year}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  const now = today.toISOString().slice(0, 10);
  const sameDayLastYear = `${year - 1}${(now < `${year}-12-31` && now >= `${year}-01-01` ? now : `${year}-12-31`).slice(4)}`;
  const token = process.env.GITHUB_TOKEN;
  let value: Calendar | null;
  if (token) {
    value = await viaGraphql(token, login, year, sameDayLastYear);
  } else {
    // Both years at once: two pages of GitHub, read side by side.
    const [days, previous] = await Promise.all([scrape(login, `${year}-01-01`, `${year}-12-31`), scrape(login, `${year - 1}-01-01`, sameDayLastYear).catch(() => null)]);
    if (!days) return null;
    value = {
      days: days.map((day) => ({ date: day.date, count: day.count })),
      total: days.reduce((sum, day) => sum + day.count, 0),
      previousTotal: previous ? previous.reduce((sum, day) => sum + day.count, 0) : null,
    };
  }
  if (value) {
    if (cache.size > 500) cache.clear();
    cache.set(key, { at: Date.now(), value });
  }
  return value;
}

export type YearTotal = { year: number; total: number };
const histories = new Map<string, { at: number; value: YearTotal[] }>();

/**
 * Contributions of each of the `count` full years before `year`, oldest first:
 * what the account did before and after coding agents arrived. A year that
 * cannot be read is left out.
 */
export async function contributionHistory(login: string, year: number, count: number): Promise<YearTotal[]> {
  const key = `${login.toLowerCase()}:${year}:${count}`;
  const hit = histories.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const years = Array.from({ length: count }, (_, i) => year - count + i);
  const token = process.env.GITHUB_TOKEN;
  let value: YearTotal[];
  if (token) {
    const fields = years.map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { contributionCalendar { totalContributions } }`);
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "calendar-reader" },
      body: JSON.stringify({ query: `query($login: String!) { user(login: $login) { ${fields.join(" ")} } }`, variables: { login } }),
    });
    if (!response.ok) throw new Error(`GitHub a répondu ${response.status}`);
    const user = ((await response.json()) as { data?: { user: Record<string, { contributionCalendar: { totalContributions: number } }> | null } }).data?.user;
    value = user ? years.flatMap((y) => (user[`y${y}`] ? [{ year: y, total: user[`y${y}`].contributionCalendar.totalContributions }] : [])) : [];
  } else {
    const read = await Promise.all(years.map((y) => scrape(login, `${y}-01-01`, `${y}-12-31`).catch(() => null)));
    value = years.flatMap((y, i) => {
      const days = read[i];
      return days ? [{ year: y, total: days.reduce((sum, day) => sum + day.count, 0) }] : [];
    });
  }
  if (histories.size > 500) histories.clear();
  histories.set(key, { at: Date.now(), value });
  return value;
}

/** Only the public, read-only calls the wrap needs. */
const PROXIED = /^\/(users\/[\w-]+(\/repos)?|repos\/[\w.-]+\/[\w.-]+(\/git\/trees\/[\w.%-]+)?|search\/(commits|issues))(\?[^#\s]*)?$/;

/** Repeats an API call with the server's token. Null: no token, or a path that is not allowed. */
export async function proxyGithub(path: string): Promise<Response | null> {
  const token = process.env.GITHUB_TOKEN;
  if (!token || !PROXIED.test(path) || path.includes("..")) return null;
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "calendar-reader" },
  });
  return new Response(response.body, { status: response.status, headers: { "Content-Type": "application/json" } });
}
