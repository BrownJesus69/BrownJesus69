// CLI entry point: regenerate the FEED region, four SVGs and bench-status.json.
// Exit codes: 0 ok (also when GitHub is unreachable: files untouched),
// 3 upstream README fetched but benchmark strings missing, 1 hard error.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { THEMES } from "../../lib/theme.mjs";
import { replaceRegion } from "../../lib/region.mjs";
import { buildRows, dailyCounts, selectCandidateRepos, windowBounds } from "./events.mjs";
import { renderFeedBlock, renderHeartbeatSvg, renderBenchSvg } from "./render.mjs";
import { verifyBench, UA } from "./bench.mjs";

const FLAGS = new Set([
  "readme", "assets", "bench", "config",
  "commits-fixture", "repos-fixture", "bench-fixture", "now",
]);

export function parseArgs(argv) {
  const opts = {
    readme: "README.md",
    assets: "assets/feed",
    bench: "data/bench.json",
    config: "data/feed-config.json",
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const key = arg.startsWith("--") ? arg.slice(2) : null;
    if (!key || !FLAGS.has(key) || i + 1 >= argv.length) throw new Error(`bad argument: ${arg}`);
    opts[key] = argv[++i];
  }
  return opts;
}

async function getJson(url, fetchImpl, token, { allow409 = false } = {}) {
  const headers = { "User-Agent": UA, Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(15000) });
  if (allow409 && res.status === 409) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function loadGithub(opts, config, fetchImpl, token, now) {
  if (opts["commits-fixture"] || opts["repos-fixture"]) {
    const commitsByRepo = JSON.parse(await readFile(opts["commits-fixture"], "utf8"));
    const repos = JSON.parse(await readFile(opts["repos-fixture"], "utf8"));
    if (!Array.isArray(repos)) throw new Error("unexpected repos fixture");
    if (!commitsByRepo || typeof commitsByRepo !== "object" || Array.isArray(commitsByRepo)) {
      throw new Error("unexpected commits fixture");
    }
    return { commitsByRepo, repos };
  }
  const user = encodeURIComponent(config.user);
  const repos = await getJson(`https://api.github.com/users/${user}/repos?type=owner&per_page=100`, fetchImpl, token);
  if (!Array.isArray(repos)) throw new Error("unexpected repos response");

  const candidates = selectCandidateRepos(repos, config, now);
  const since = encodeURIComponent(windowBounds(config, now).startISO);
  const commitsByRepo = {};
  for (const repo of candidates) {
    const name = encodeURIComponent(repo.name);
    const list = [];
    for (let page = 1; page <= 3; page++) {
      // No `author=` filter on purpose: GitHub cannot attribute old-style noreply
      // emails or tool-authored commits to the account, and these are all repos the user owns.
      const url = `https://api.github.com/repos/${user}/${name}/commits?since=${since}&per_page=100&page=${page}`;
      const batch = await getJson(url, fetchImpl, token, { allow409: true });
      if (batch === null) break;
      if (!Array.isArray(batch)) throw new Error("unexpected commits response");
      list.push(...batch);
      if (batch.length < 100) break;
    }
    commitsByRepo[repo.name] = list;
  }
  return { commitsByRepo, repos };
}

export async function run(argv, { fetchImpl = fetch, env = process.env, log = console.log, warn = console.warn } = {}) {
  const opts = parseArgs(argv);
  const config = JSON.parse(await readFile(opts.config, "utf8"));
  const bench = JSON.parse(await readFile(opts.bench, "utf8"));
  const now = opts.now ? new Date(opts.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error("bad --now value");
  const token = env.GH_TOKEN || "";

  let github;
  try {
    github = await loadGithub(opts, config, fetchImpl, token, now);
  } catch (err) {
    // Message only, never headers: the token must not reach the log.
    warn(`feed: GitHub fetch failed, leaving files untouched (${err.message})`);
    return 0;
  }

  let benchFetch = fetchImpl;
  if (opts["bench-fixture"]) {
    const text = await readFile(opts["bench-fixture"], "utf8");
    benchFetch = async () => ({ ok: true, status: 200, text: async () => text });
  }
  const status = await verifyBench(bench, benchFetch, now);

  const rows = buildRows(github.commitsByRepo, github.repos, config, now);
  const counts = dailyCounts(github.commitsByRepo, github.repos, config, now);
  const stats = { totalCommits: counts.totalCommits, repoCount: counts.repoCount };
  const block = renderFeedBlock({ rows, stats, bench, status, now, config });
  const readme = replaceRegion(await readFile(opts.readme, "utf8"), "FEED", block);

  await mkdir(opts.assets, { recursive: true });
  const meta = { weeks: config.weeks, ...stats };
  for (const name of ["light", "dark"]) {
    await writeFile(path.join(opts.assets, `heartbeat-${name}.svg`), renderHeartbeatSvg(counts.days, THEMES[name], meta));
    await writeFile(path.join(opts.assets, `bench-${name}.svg`), renderBenchSvg(bench, THEMES[name], { status }));
  }
  await writeFile(path.join(opts.assets, "bench-status.json"), JSON.stringify(status, null, 2) + "\n");
  await writeFile(opts.readme, readme);

  if (status.fetched && status.ok === false) {
    warn(`feed: upstream README is missing ${status.missing.length} expected string(s)`);
    return 3;
  }
  log(`feed: wrote ${rows.length} rows, ${counts.totalCommits} commits`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(`feed: ${err.message}`);
      process.exit(1);
    },
  );
}
