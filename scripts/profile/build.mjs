#!/usr/bin/env node
// Usage: node scripts/profile/build.mjs [--from data.json] [--out dir] [--readme path]
// Without --from it reads live data from GitHub using GH_TOKEN or GITHUB_TOKEN.
import { readFile, writeFile, appendFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchProfile } from './github.mjs';
import { cover, activity, languages } from './render.mjs';
import { fmt } from './draw.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const out = resolve(args.out ?? join(root, 'assets'));
const readmePath = resolve(args.readme ?? join(root, 'README.md'));

const LOGIN = 'RykoTheDev';
const ORG = 'Rykode';

async function load() {
  if (args.from) return JSON.parse(await readFile(resolve(args.from), 'utf8'));
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error('Set GH_TOKEN or GITHUB_TOKEN, or pass --from assets/data.json');
  const data = await fetchProfile({ token, login: LOGIN, org: ORG });
  data.fetchedAt = new Date().toISOString();
  // Keep the old stamp when nothing else moved, so the workflow has nothing to commit.
  const prev = await readFile(join(out, 'data.json'), 'utf8').then(JSON.parse).catch(() => null);
  if (prev && JSON.stringify({ ...prev, fetchedAt: 0 }) === JSON.stringify({ ...data, fetchedAt: 0 })) data.fetchedAt = prev.fetchedAt;
  return data;
}

function derive(data) {
  const repos = data.repos.filter((r) => !r.archived);
  return {
    stars: repos.reduce((a, r) => a + r.stars, 0),
    forks: repos.reduce((a, r) => a + r.forks, 0),
    repos: repos.length,
    releases: repos.filter((r) => r.release).sort((a, b) => b.release.date.localeCompare(a.release.date)),
  };
}

const ago = (iso, now) => {
  const day = (v) => Date.parse(v.slice(0, 10));
  const days = Math.round((day(now) - day(iso)) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  return `${Math.round(days / 365)} years ago`;
};

function sections(data, projects, streak) {
  const byRepo = new Map(data.repos.map((r) => [r.repo, r]));
  const rows = projects
    .map((p) => {
      const r = byRepo.get(p.repo);
      if (!r) return null;
      const latest = r.release ? `[${r.release.tag}](${r.release.url})` : '-';
      const stars = r.stars >= 10 ? fmt(r.stars) : '-';
      return `| [**${r.name}**](${r.url}) | ${p.blurb} | ${p.stack} | ${stars} | ${latest} |`;
    })
    .filter(Boolean);

  const shipped = data.stats.releases
    .slice(0, 4)
    .map((r) => `- [${r.name} ${r.release.tag}](${r.release.url}), ${ago(r.release.date, data.fetchedAt)}`);

  return {
    stats:
      `**${fmt(data.stats.stars)}** stars and **${fmt(data.stats.forks)}** forks across **${data.stats.repos}** public repos` +
      ` · **${fmt(data.contributions.total)}** contributions in the last year · **${streak.longest}** day longest streak`,
    projects: ['| Project | What it is | Stack | Stars | Latest |', '|:--|:--|:--|--:|:--|', ...rows].join('\n'),
    shipped: shipped.join('\n'),
    built: `<sub>Numbers, charts and lists on this page are rebuilt from the GitHub API by [profile.yml](.github/workflows/profile.yml). Last data: ${data.fetchedAt.slice(0, 10)}.</sub>`,
  };
}

function inject(readme, blocks) {
  let text = readme;
  for (const [key, value] of Object.entries(blocks)) {
    const re = new RegExp(`(<!-- ${key}:start -->)[\\s\\S]*?(<!-- ${key}:end -->)`);
    if (!re.test(text)) throw new Error(`README is missing the ${key}:start/${key}:end markers`);
    text = text.replace(re, (_, open, close) => `${open}\n${value}\n${close}`);
  }
  return text;
}

const data = await load();
data.stats = derive(data);
const projects = JSON.parse(await readFile(join(here, 'projects.json'), 'utf8'));

await mkdir(out, { recursive: true });
let streak;
for (const mode of ['dark', 'light']) {
  const act = activity(data, mode);
  streak = act.streaks;
  await writeFile(join(out, `activity-${mode}.svg`), act.svg);
  await writeFile(join(out, `languages-${mode}.svg`), languages(data, mode));
}

await writeFile(join(out, 'cover.svg'), cover());

const { stats, ...raw } = data;
await writeFile(join(out, 'data.json'), JSON.stringify(raw, null, 2) + '\n');

const readme = await readFile(readmePath, 'utf8');
await writeFile(readmePath, inject(readme, sections(data, projects, streak)));
if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = [
    '### Profile build',
    `- ${fmt(data.stats.stars)} stars across ${data.stats.repos} public repos`,
    `- ${fmt(data.contributions.total)} contributions in the last year`,
    `- data from ${data.fetchedAt}`,
  ];
  await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
}
console.log(`built ${out} · ${fmt(data.stats.stars)} stars · ${fmt(data.contributions.total)} contributions`);
