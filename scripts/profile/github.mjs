const API = 'https://api.github.com/graphql';

const REPO_FIELDS = `
  nameWithOwner name description url stargazerCount forkCount pushedAt isArchived
  primaryLanguage { name }
  languages(first: 12, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
  latestRelease { tagName publishedAt url }
`;

const QUERY = `
query ($login: String!, $org: String!) {
  user(login: $login) {
    login name
    followers { totalCount }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes { ${REPO_FIELDS} }
    }
  }
  organization(login: $org) {
    repositories(first: 100, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes { ${REPO_FIELDS} }
    }
  }
}`;

async function graphql(token, query, variables) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-builder' },
      body: JSON.stringify({ query, variables }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && !json.errors) return json.data;
    if (attempt >= 3) throw new Error(`GitHub API ${res.status}: ${JSON.stringify(json.errors ?? json).slice(0, 400)}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

const slim = (r) => ({
  repo: r.nameWithOwner,
  name: r.name,
  description: r.description,
  url: r.url,
  stars: r.stargazerCount,
  forks: r.forkCount,
  pushedAt: r.pushedAt,
  archived: r.isArchived,
  language: r.primaryLanguage?.name ?? null,
  languages: r.languages.edges.map((e) => ({ name: e.node.name, size: e.size })),
  release: r.latestRelease ? { tag: r.latestRelease.tagName, date: r.latestRelease.publishedAt, url: r.latestRelease.url } : null,
});

export async function fetchProfile({ token, login, org }) {
  const data = await graphql(token, QUERY, { login, org });
  const days = data.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, weekday: d.weekday })),
  );
  return {
    login: data.user.login,
    name: data.user.name,
    org,
    followers: data.user.followers.totalCount,
    contributions: { total: data.user.contributionsCollection.contributionCalendar.totalContributions, days },
    repos: [...data.user.repositories.nodes, ...(data.organization?.repositories.nodes ?? [])].map(slim),
  };
}
