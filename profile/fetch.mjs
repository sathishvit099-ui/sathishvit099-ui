// Reads public GitHub data for the configured user through the GraphQL API
// and saves it to profile/data/github.json for render.mjs.
// Usage: GITHUB_TOKEN=... node profile/fetch.mjs
import fs from 'node:fs';
import path from 'node:path';
import { PROFILE, loadConfig } from './lib/common.mjs';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('fetch: GITHUB_TOKEN is not set, so nothing was fetched.');
  console.log('fetch: render.mjs will use profile/sample.json and mark those cards "Sample data".');
  process.exit(0);
}

const { username } = loadConfig();
const OUT = path.join(PROFILE, 'data', 'github.json');

async function gql(query, variables = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
      body: JSON.stringify({ query, variables }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && !body.errors) return body.data;
    const why = body.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`;
    if (attempt >= 3 || (res.status < 500 && res.status !== 403)) throw new Error(`GitHub GraphQL: ${why}`);
    console.warn(`fetch: ${why}; retrying (${attempt}/3)`);
    await new Promise((r) => setTimeout(r, attempt * 5000));
  }
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

// 1. Profile, totals and the contribution calendar for the last year.
const { user } = await gql(
  `query($login: String!) {
    user(login: $login) {
      login name createdAt
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection {
        contributionYears
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
    }
  }`,
  { login: username },
);
if (!user) throw new Error(`GitHub user "${username}" not found`);

// 2. Public repositories the user owns: stars, and language sizes from non-forks.
const repos = [];
let cursor = null;
let repoCount = 0;
do {
  const data = await gql(
    `query($login: String!, $cursor: String) {
      user(login: $login) {
        repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100, after: $cursor, orderBy: { field: NAME, direction: ASC }) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes {
            name isFork stargazerCount
            primaryLanguage { name }
            languages(first: 50, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
          }
        }
      }
    }`,
    { login: username, cursor },
  );
  const page = data.user.repositories;
  repoCount = page.totalCount;
  repos.push(...page.nodes);
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (cursor);

const languages = new Map();
for (const repo of repos.filter((r) => !r.isFork))
  for (const { size, node } of repo.languages.edges) {
    const l = languages.get(node.name) || { name: node.name, color: node.color, size: 0 };
    l.size += size;
    languages.set(node.name, l);
  }

// 3. Commits: GitHub only answers per year, so add up every year with activity.
const years = user.contributionsCollection.contributionYears;
let commits = 0;
if (years.length) {
  const fields = years
    .map((y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { totalCommitContributions }`)
    .join('\n');
  const data = await gql(`query($login: String!) { user(login: $login) { ${fields} } }`, { login: username });
  commits = years.reduce((sum, y) => sum + data.user[`y${y}`].totalCommitContributions, 0);
}

const cal = user.contributionsCollection.contributionCalendar;
const out = {
  source: 'GitHub GraphQL API',
  fetchedAt: new Date().toISOString(),
  login: user.login,
  name: user.name,
  createdAt: user.createdAt,
  followers: user.followers.totalCount,
  totals: {
    commits,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: repos.filter((r) => !r.isFork).reduce((s, r) => s + r.stargazerCount, 0),
    repos: repoCount,
  },
  languages: [...languages.values()].sort((a, b) => b.size - a.size),
  repos: repos.map((r) => ({ name: r.name, fork: r.isFork, stars: r.stargazerCount, language: r.primaryLanguage?.name ?? null })),
  calendar: {
    total: cal.totalContributions,
    days: cal.weeks
      .flatMap((w) => w.contributionDays)
      .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  },
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
const t = out.totals;
console.log(
  `fetch: ${out.login}: ${t.commits} commits, ${t.pullRequests} PRs, ${t.issues} issues, ${t.stars} stars, ${t.repos} repos, ` +
    `${out.followers} followers, ${out.calendar.total} contributions in the last year, ${out.languages.length} languages`,
);
console.log(`fetch: saved ${path.relative(process.cwd(), OUT)}`);
