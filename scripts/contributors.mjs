// Regenerate the Contributors block in README.md (2026-12-11): everyone whose issue or pull request
// led to a change in a public repository of the quantum-many-body-leaderboard organisation, as
// CONTRIBUTING.md (Credit) promises. Run by hand, `node scripts/contributors.mjs`, in the pull
// request that lands such a change; build.sh does not run it, since main takes changes through pull
// requests only and the block changes only when someone new contributes.
//
// Two sources:
// - pull requests: the author of every merged pull request, read from GitHub;
// - issues: scripts/contributors.json lists each issue that led to a change, as repository, issue
//   number and the commit or pull request that made the change. Whether an issue led to a change
//   needs a reader, so the agent or maintainer that lands the change adds the issue there, in the
//   same pull request. An issue still open, or closed without a change, is not listed.
//
// The maintainers' GitHub account ids in contributors.json are left out: QMBL's authors are
// credited under Citing. Accounts are matched by id, which survives a rename. Bots are left out.
// Contributors are shown as avatars linked to their GitHub profile, with the GitHub name as hover
// text, ranked by a score as in OpenClaw's contributor list (scripts/update-clawtributors.ts there):
//   score = (10 * merged pull requests + 5 * issues + sqrt(lines changed in merged pull requests)) * tenure
//   tenure = 1 + 0.5 * (days since the first contribution / days since the first repository)^2
// so an early contributor gets up to 1.5 times the weight and a recent one about 1. Ties go by
// GitHub name. Without network the script stops and leaves README.md as it was. GITHUB_TOKEN,
// where set, raises GitHub's rate limit.
import fs from "node:fs";

const ORG = "quantum-many-body-leaderboard";
const BEGIN = "<!-- contributors:start -->";
const END = "<!-- contributors:end -->";
const PER_LINE = 10;

const headers = { accept: "application/vnd.github+json", "user-agent": "qmbl-contributors" };
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
const get = async url => {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
};
const getAll = async url => {
  const out = [];
  for (let page = 1; ; page++) {
    const batch = await get(`${url}${url.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) return out;
  }
};
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const config = JSON.parse(fs.readFileSync("scripts/contributors.json", "utf8"));
const maintainers = new Set(config.maintainers);

// Per account id: login, merged pull requests, issues, lines changed and the first contribution.
const people = new Map();
const add = (user, date, counts) => {
  if (user.type === "Bot" || maintainers.has(user.id)) return;
  const p = people.get(user.id) ?? { id: user.id, login: user.login, prs: 0, issues: 0, lines: 0, first: date };
  p.prs += counts.prs ?? 0;
  p.issues += counts.issues ?? 0;
  p.lines += counts.lines ?? 0;
  if (date < p.first) p.first = date;
  people.set(user.id, p);
};

const repos = (await getAll(`https://api.github.com/orgs/${ORG}/repos?type=public`)).filter(r => !r.fork && !r.archived);
for (const repo of repos) {
  for (const p of await getAll(`https://api.github.com/repos/${ORG}/${repo.name}/pulls?state=closed`)) {
    if (!p.merged_at || p.user.type === "Bot" || maintainers.has(p.user.id)) continue;
    // The list gives no line counts; the single pull request does.
    const full = await get(`https://api.github.com/repos/${ORG}/${repo.name}/pulls/${p.number}`);
    add(p.user, p.created_at, { prs: 1, lines: full.additions + full.deletions });
  }
}
for (const { repo, issue } of config.issues) {
  const i = await get(`https://api.github.com/repos/${ORG}/${repo}/issues/${issue}`);
  if (i.state !== "closed") throw new Error(`${repo}#${issue} is still open; list it in contributors.json once its change lands`);
  add(i.user, i.created_at, { issues: 1 });
}

const epoch = Math.min(...repos.map(r => Date.parse(r.created_at)));
const now = Date.now();
const tenure = first => 1 + 0.5 * Math.min(1, (now - Date.parse(first)) / Math.max(1, now - epoch)) ** 2;
for (const p of people.values()) p.score = (10 * p.prs + 5 * p.issues + Math.sqrt(p.lines)) * tenure(p.first);
const list = [...people.values()].sort((a, b) => b.score - a.score || a.login.localeCompare(b.login));
const tiles = list.map(p => `<a href="https://github.com/${esc(p.login)}"><img src="https://avatars.githubusercontent.com/u/${p.id}?v=4&s=96" width="48" height="48" alt="${esc(p.login)}" title="${esc(p.login)}"></a>`);
const lines = [];
for (let k = 0; k < tiles.length; k += PER_LINE) lines.push(tiles.slice(k, k + PER_LINE).join(" "));

const readme = fs.readFileSync("README.md", "utf8");
const i = readme.indexOf(BEGIN);
const j = readme.indexOf(END);
if (i < 0 || j < 0) throw new Error("README.md is missing the contributors markers");
// Spliced by index, never by String.replace (see readme_table.mjs).
const block = `${BEGIN}\n${lines.join("\n")}\n${END}`;
fs.writeFileSync("README.md", readme.slice(0, i) + block + readme.slice(j + END.length));
console.log(`README.md contributors: ${list.length} from ${repos.length} repositories`);
for (const p of list) console.log(`  ${p.login.padEnd(24)} score ${p.score.toFixed(1).padStart(7)}  PRs ${p.prs}  issues ${p.issues}  lines ${p.lines}  tenure ${tenure(p.first).toFixed(2)}  first ${p.first.slice(0, 10)}`);
