import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  buildRows,
  dailyCounts,
  relativeTime,
  sanitizeHeadline,
  selectCandidateRepos,
} from "../scripts/feed/events.mjs";
import { renderFeedBlock, renderHeartbeatSvg, renderBenchSvg } from "../scripts/feed/render.mjs";
import { verifyBench } from "../scripts/feed/bench.mjs";
import { run } from "../scripts/feed/feed.mjs";
import { THEMES } from "../lib/theme.mjs";

const FIX = "tests/fixtures/feed";
const readJson = async (p) => JSON.parse(await readFile(p, "utf8"));
const commits = await readJson(`${FIX}/commits.json`);
const repos = await readJson(`${FIX}/repos.json`);
const config = await readJson("data/feed-config.json");
const bench = await readJson("data/bench.json");
const upstream = await readFile(`${FIX}/upstream-readme.txt`, "utf8");
const NOW = new Date("2026-12-14T06:00:00Z");

const mkCommit = (message, date, { sha = "abc1234", authorDate = date, committerDate = date } = {}) => ({
  sha,
  commit: {
    message,
    author: { date: authorDate },
    committer: { date: committerDate },
  },
});
const pub = (name, pushed_at = "2026-12-13T12:00:00Z", extra = {}) => ({
  name,
  fork: false,
  private: false,
  pushed_at,
  ...extra,
});

test("selectCandidateRepos filters forks, private, excluded, old pushed_at and caps at 30", () => {
  const names = selectCandidateRepos(repos, config, NOW).map((r) => r.name);
  for (const bad of ["beta", "gamma", "ancient-repo", "BrownJesus69"]) {
    assert.ok(!names.includes(bad), bad);
  }
  assert.deepEqual(names, ["alpha", "delta", "epsilon", "zeta", "old-repo"]);

  const many = Array.from({ length: 35 }, (_, i) =>
    pub(`r${String(i).padStart(2, "0")}`, `2026-12-${String((i % 14) + 1).padStart(2, "0")}T10:00:00Z`),
  );
  const capped = selectCandidateRepos(many, config, NOW);
  assert.equal(capped.length, 30);
});

test("ignored commits excluded from both headline and counts; repo with only ignored commits omitted", () => {
  const byRepo = {
    a: [
      mkCommit("Merge branch 'x'", "2026-12-13T11:00:00Z"),
      mkCommit("Real change", "2026-12-13T10:00:00Z"),
    ],
    b: [
      mkCommit("Update resume.pdf", "2026-12-13T09:00:00Z"),
      mkCommit("[bot] sync", "2026-12-13T08:00:00Z"),
    ],
  };
  const repoList = [pub("a"), pub("b")];
  const rows = buildRows(byRepo, repoList, config, NOW);
  assert.deepEqual(rows.map((r) => [r.name, r.headline]), [["a", "Real change"]]);
  const counts = dailyCounts(byRepo, repoList, config, NOW);
  assert.equal(counts.totalCommits, 1);
  assert.equal(counts.repoCount, 1);
});

test("commit date falls back to author.date and skips invalid dates", () => {
  const byRepo = {
    a: [
      mkCommit("Fallback date", null, { authorDate: "2026-12-13T10:00:00Z", committerDate: null }),
      mkCommit("Bad date", null, { authorDate: "not-a-date", committerDate: "nope" }),
    ],
  };
  const rows = buildRows(byRepo, [pub("a")], config, NOW);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].headline, "Fallback date");
  assert.equal(rows[0].committedAt, "2026-12-13T10:00:00.000Z");
});

test("headline is sanitised, truncated and escaped", () => {
  const nasty = "x | <script>alert(1)</script> `tick`\nsecond line\t" + "a".repeat(200);
  const h = sanitizeHeadline(nasty, 72);
  assert.ok(!h.includes("\n") && !h.includes("<") && !h.includes(">"));
  assert.ok(!/(^|[^\\])\|/.test(h), "pipe must be escaped");
  assert.ok(!/(^|[^\\])`/.test(h), "backtick must be escaped");
  assert.ok(h.includes("&lt;script&gt;"));
  assert.ok(!h.includes("second line"));
  const long = sanitizeHeadline("b".repeat(200), 72);
  assert.equal(long, "b".repeat(71) + "…");
  assert.equal(sanitizeHeadline("a\u0000b\u0007   c", 72), "a b c");
  assert.equal(sanitizeHeadline("under_score*star~#", 72), "under\\_score\\*star\\~\\#");
});

test("relative time boundaries", () => {
  const at = (d) => new Date(NOW.getTime() - d * 86400000);
  assert.equal(relativeTime("2026-12-14T00:00:00Z", NOW), "today");
  assert.equal(relativeTime("2026-12-13T23:59:59Z", NOW), "yesterday");
  assert.equal(relativeTime(at(2), NOW), "2 days ago");
  assert.equal(relativeTime(at(13), NOW), "13 days ago");
  assert.equal(relativeTime(at(14), NOW), "2 weeks ago");
  assert.equal(relativeTime(at(55), NOW), "7 weeks ago");
  assert.equal(relativeTime(at(56), NOW), "Oct 19");
  assert.equal(relativeTime("2026-10-03T08:00:00Z", NOW), "Oct 3");
});

test("rows are capped to maxRows and sorted newest first", () => {
  const repoList = [];
  const byRepo = {};
  for (let i = 0; i < 10; i++) {
    const name = `r${i}`;
    const at = `2026-12-0${(i % 9) + 1}T10:00:00Z`;
    repoList.push(pub(name, at));
    byRepo[name] = [mkCommit("work", at)];
  }
  const rows = buildRows(byRepo, repoList, config, NOW);
  assert.equal(rows.length, config.maxRows);
  const times = rows.map((r) => r.committedAt);
  assert.deepEqual(times, [...times].sort().reverse());
});

test("daily counts window at the UTC midnight edges", () => {
  const byRepo = {
    a: [
      mkCommit("x", "2026-12-13T23:59:59Z"),
      mkCommit("y", "2026-12-13T20:00:00Z"),
      mkCommit("z", "2026-12-14T00:00:00Z"),
      mkCommit("first day of window", "2026-09-22T00:00:00Z"),
      mkCommit("just outside", "2026-09-21T23:59:59Z"),
    ],
  };
  const c = dailyCounts(byRepo, [pub("a", "2026-12-14T00:00:00Z")], config, NOW);
  assert.equal(c.days.length, 84);
  assert.equal(c.days[0].date, "2026-09-22");
  assert.equal(c.days[83].date, "2026-12-14");
  assert.equal(c.days[83].count, 1);
  assert.equal(c.days[82].count, 2);
  assert.equal(c.days[0].count, 1);
  assert.equal(c.totalCommits, 4);
  assert.equal(c.repoCount, 1);
  assert.equal("totalPushes" in c, false);
});

test("fixture totals", () => {
  const rows = buildRows(commits, repos, config, NOW);
  assert.deepEqual(rows.map((r) => r.name), ["alpha", "epsilon", "zeta", "old-repo"]);
  const c = dailyCounts(commits, repos, config, NOW);
  assert.deepEqual([c.totalCommits, c.repoCount], [6, 4]);
});

const okStatus = { ok: true, fetched: true, checkedAt: "2026-12-14T06:00:00.000Z", missing: [] };

function block(rows = buildRows(commits, repos, config, NOW), status = okStatus) {
  const c = dailyCounts(commits, repos, config, NOW);
  return renderFeedBlock({
    rows,
    stats: { totalCommits: c.totalCommits, repoCount: c.repoCount },
    bench,
    status,
    now: NOW,
    config,
  });
}

test("markdown block has the exact structure", () => {
  const text = block();
  const v = "20261214";
  assert.ok(text.startsWith(`<div align="center">\n\n<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="assets/feed/heartbeat-dark.svg?v=${v}">`));
  assert.ok(text.includes(`<img src="assets/feed/heartbeat-light.svg?v=${v}" width="880" alt="Public commit activity over the last 12 weeks: 6 commits across 4 repos.">`));
  assert.ok(text.includes("<sub>Public commits only, last 12 weeks. Most of the interesting work lives in private repos, so this strip undercounts.</sub>"));
  assert.ok(text.includes("| Repo | Latest commit | Latest change |\n|:--|:--|:--|\n| [alpha](https://github.com/BrownJesus69/alpha) | today | Fix parser |\n| [epsilon](https://github.com/BrownJesus69/epsilon) | yesterday | Add feature |"));
  assert.ok(text.includes("| [old-repo](https://github.com/BrownJesus69/old-repo) | Oct 3 | Autumn change |"));
  assert.ok(text.includes(`srcset="assets/feed/bench-dark.svg?v=${v}"`));
  assert.ok(text.includes("batch 8 15.0k to 24.5k"));
  assert.ok(text.includes("<sub>Numbers re-checked against the upstream README on 2026-12-14.</sub>"));
  assert.ok(text.endsWith("<sub>Refreshed 2026-12-14 06:00 UTC by a scheduled workflow. Source for every number on this page: public GitHub data and the repos linked above.</sub>"));
  assert.ok(!text.includes("<script"));
});

test("markdown block: zero rows and bench status lines", () => {
  const empty = block([]);
  assert.ok(empty.includes("Nothing pushed publicly in this window."));
  assert.ok(!empty.includes("| Repo |"));
  assert.ok(block(undefined, { ok: false, fetched: true, checkedAt: "x", missing: ["a"] }).includes("Upstream README changed, so these numbers are unverified until I re-check them."));
  assert.ok(block(undefined, { ok: null, fetched: false, checkedAt: "x", missing: [] }).includes("Upstream README could not be reached today; showing the last verified numbers."));
});

function assertSafeSvg(svg) {
  assert.ok(!/<script/i.test(svg));
  assert.ok(!/foreignObject/i.test(svg));
  assert.ok(!/@import/.test(svg));
  assert.ok(!/url\(/.test(svg));
  assert.equal((svg.match(/http/g) || []).length, 1, "only the xmlns");
  assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'));
}

test("heartbeat SVG: empty and non-empty, deterministic and safe", () => {
  const c = dailyCounts(commits, repos, config, NOW);
  const meta = { weeks: 12, totalCommits: c.totalCommits, repoCount: c.repoCount };
  const svg = renderHeartbeatSvg(c.days, THEMES.light, meta);
  assert.equal(svg, renderHeartbeatSvg(c.days, THEMES.light, meta));
  assertSafeSvg(svg);
  assert.ok(svg.includes('viewBox="0 0 880 132"'));
  assert.ok(svg.includes("6 commits · 4 repos · last 12 weeks"));
  assert.ok(svg.includes("<title>"));
  assert.equal((svg.match(/<rect /g) || []).length, 1 + 84);
  assert.ok(svg.includes(THEMES.light.accent));
  assert.ok(svg.includes(">Oct<") && svg.includes(">Dec<"));
  const zero = c.days.map((d) => ({ ...d, count: 0 }));
  const empty = renderHeartbeatSvg(zero, THEMES.dark, { weeks: 12, totalCommits: 0, repoCount: 0 });
  assertSafeSvg(empty);
  assert.ok(!empty.includes(THEMES.dark.accent));
  assert.ok(empty.includes("0 commits · 0 repos"));
});

test("bench SVG renders every group, whisker, notes and status", () => {
  const svg = renderBenchSvg(bench, THEMES.light, { status: okStatus });
  assertSafeSvg(svg);
  assert.equal(svg, renderBenchSvg(bench, THEMES.light, { status: okStatus }));
  for (const g of bench.groups) assert.ok(svg.includes(`>${g.label}</text>`), g.label);
  for (const s of bench.series) assert.ok(svg.includes(s.label));
  assert.ok(svg.includes("VRAM cliff"));
  assert.ok(svg.includes("32–34k on"));
  assert.ok(svg.includes('stroke-width="1.5"'));
  assert.ok(svg.includes(">10k<") && svg.includes(">30k<"));
  assert.ok(svg.includes("· laptop-GPU noise about 5-10%"));
  assert.ok(svg.includes("Numbers re-checked against the upstream README on 2026-12-14."));
  assert.ok(svg.includes(bench.subtitle));
});

const fetchText = (text, ok = true, status = 200) => async () => ({ ok, status, text: async () => text });

test("verifyBench: match, one missing string, throwing fetch, HTTP error", async () => {
  const good = await verifyBench(bench, fetchText(upstream), NOW);
  assert.deepEqual(good, { ok: true, fetched: true, checkedAt: NOW.toISOString(), missing: [] });
  const bad = await verifyBench(bench, fetchText(upstream.replace("0.5-0.8x", "0.9x")), NOW);
  assert.equal(bad.ok, false);
  assert.equal(bad.fetched, true);
  assert.deepEqual(bad.missing, ["0.5-0.8x"]);
  const boom = await verifyBench(bench, async () => { throw new Error("offline"); }, NOW);
  assert.deepEqual(boom, { ok: null, fetched: false, checkedAt: NOW.toISOString(), missing: [] });
  const http = await verifyBench(bench, fetchText("", false, 404), NOW);
  assert.equal(http.ok, null);
  assert.equal(http.fetched, false);
});

async function sandbox() {
  const dir = await mkdtemp(path.join(tmpdir(), "feed-"));
  const readme = path.join(dir, "README.md");
  await writeFile(readme, "intro\n<!--FEED:START-->\nold\n<!--FEED:END-->\noutro\n");
  const assets = path.join(dir, "assets", "feed");
  return { dir, readme, assets };
}

const quiet = { log: () => {}, warn: () => {}, env: {} };
const fixtureArgs = (s, benchFile = `${FIX}/upstream-readme.txt`) => [
  "--readme", s.readme,
  "--assets", s.assets,
  "--commits-fixture", `${FIX}/commits.json`,
  "--repos-fixture", `${FIX}/repos.json`,
  "--bench-fixture", benchFile,
  "--now", "2026-12-14T06:00:00Z",
];

test("CLI end to end: README region replaced, assets written, exit 0", async () => {
  const s = await sandbox();
  const code = await run(fixtureArgs(s), quiet);
  assert.equal(code, 0);
  const readme = await readFile(s.readme, "utf8");
  assert.ok(readme.startsWith("intro\n<!--FEED:START-->\n<div align=\"center\">"));
  assert.ok(readme.endsWith("<!--FEED:END-->\noutro\n"));
  assert.ok(!readme.includes("\nold\n"));
  const files = (await readdir(s.assets)).sort();
  assert.deepEqual(files, ["bench-dark.svg", "bench-light.svg", "bench-status.json", "heartbeat-dark.svg", "heartbeat-light.svg"]);
  const status = JSON.parse(await readFile(path.join(s.assets, "bench-status.json"), "utf8"));
  assert.equal(status.ok, true);
  assertSafeSvg(await readFile(path.join(s.assets, "bench-light.svg"), "utf8"));
});

test("CLI exits 3 but still writes when upstream strings are missing", async () => {
  const s = await sandbox();
  const stale = path.join(s.dir, "stale.txt");
  await writeFile(stale, "nothing useful");
  const code = await run(fixtureArgs(s, stale), quiet);
  assert.equal(code, 3);
  assert.ok((await readFile(s.readme, "utf8")).includes("Upstream README changed"));
  const status = JSON.parse(await readFile(path.join(s.assets, "bench-status.json"), "utf8"));
  assert.equal(status.ok, false);
  assert.ok(status.missing.length > 0);
});

test("CLI: GitHub fetch failure (500 on any repo or network error) leaves files untouched and exits 0", async () => {
  const s = await sandbox();
  const before = await readFile(s.readme, "utf8");
  const warnings = [];
  const fetch500 = async (url) => {
    if (url.includes("/users/BrownJesus69/repos")) return { ok: true, status: 200, json: async () => repos };
    if (url.includes("/repos/BrownJesus69/epsilon/commits")) return { ok: false, status: 500, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => [] };
  };
  const code = await run(
    ["--readme", s.readme, "--assets", s.assets, "--now", "2026-12-14T06:00:00Z"],
    { log: () => {}, warn: (m) => warnings.push(m), env: { GH_TOKEN: "secret-token-value" }, fetchImpl: fetch500 },
  );
  assert.equal(code, 0);
  assert.equal(await readFile(s.readme, "utf8"), before);
  await assert.rejects(readdir(s.assets));
  assert.equal(warnings.length, 1);
  assert.ok(!warnings.join("").includes("secret-token-value"));

  const thrown = await run(
    ["--readme", s.readme, "--assets", s.assets],
    { ...quiet, fetchImpl: async () => { throw new Error("offline"); } },
  );
  assert.equal(thrown, 0);
  assert.equal(await readFile(s.readme, "utf8"), before);
});

test("CLI: live path skips non-candidate repos, handles 409, paginates and caps at 3 pages", async () => {
  const s = await sandbox();
  const calls = [];
  const out = [];
  const fullPage = Array.from({ length: 100 }, (_, i) => mkCommit(`c${i}`, "2026-12-14T05:00:00Z", { sha: `s${i}` }));
  const fetchImpl = async (url, opts) => {
    calls.push({ url, headers: opts.headers });
    if (url.includes("/users/BrownJesus69/repos")) {
      return { ok: true, status: 200, json: async () => repos };
    }
    if (url.includes("/repos/BrownJesus69/alpha/commits")) {
      // Always return 100 items to verify pagination caps at 3 pages.
      return { ok: true, status: 200, json: async () => fullPage };
    }
    if (url.includes("/repos/BrownJesus69/delta/commits")) {
      // 409 Conflict means empty repository -> zero commits, not a failure.
      return { ok: false, status: 409, json: async () => ({ message: "Git Repository is empty." }) };
    }
    if (url.includes("/repos/BrownJesus69/epsilon/commits")) {
      return { ok: true, status: 200, json: async () => commits.epsilon };
    }
    if (url.includes("/repos/BrownJesus69/zeta/commits")) {
      return { ok: true, status: 200, json: async () => commits.zeta };
    }
    if (url.includes("/repos/BrownJesus69/old-repo/commits")) {
      return { ok: true, status: 200, json: async () => commits["old-repo"] };
    }
    return { ok: true, status: 200, text: async () => upstream };
  };
  const code = await run(
    ["--readme", s.readme, "--assets", s.assets, "--now", "2026-12-14T06:00:00Z"],
    { log: (m) => out.push(m), warn: (m) => out.push(m), env: { GH_TOKEN: "tok123" }, fetchImpl },
  );
  assert.equal(code, 0);
  const gh = calls.filter((c) => c.url.startsWith("https://api.github.com/"));
  const commitUrls = gh.filter((c) => c.url.includes("/commits")).map((c) => c.url);
  for (const skipped of ["beta", "gamma", "ancient-repo", "BrownJesus69"]) {
    assert.ok(!commitUrls.some((u) => u.includes(`/${skipped}/commits`)), `must not fetch ${skipped}`);
  }
  assert.equal(commitUrls.filter((u) => u.includes("/alpha/commits")).length, 3, "caps at 3 pages");
  assert.equal(commitUrls.filter((u) => u.includes("/delta/commits")).length, 1, "409 stops immediately");
  assert.equal(commitUrls.filter((u) => u.includes("/epsilon/commits")).length, 1, "stops on short page");
  assert.ok(gh.every((c) => c.headers.Authorization === "Bearer tok123"));
  assert.ok(calls.every((c) => c.headers["User-Agent"] === "BrownJesus69-profile-feed"));
  assert.ok(!out.join("").includes("tok123"));
  assert.ok(!(await readFile(s.readme, "utf8")).includes("tok123"));
  assert.ok(calls.find((c) => c.url.includes("raw.githubusercontent.com")).headers.Authorization === undefined);
});

test("workflow lint", async () => {
  const yml = await readFile(".github/workflows/feed.yml", "utf8");
  assert.ok(yml.includes("schedule:"));
  assert.ok(yml.includes('cron: "17 5 * * *"'));
  assert.ok(yml.includes("readme-write"));
  assert.ok(yml.includes("cancel-in-progress: false"));
  assert.ok(yml.includes("contents: write"));
  assert.ok(yml.includes("workflow_dispatch"));
  assert.ok(yml.includes("set -euo pipefail"));
  // No ${{ github.event.* }} inside any run: block.
  const lines = yml.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(?:- )?run:\s*(.*)$/);
    if (!m) continue;
    const indent = m[1].length;
    const body = [m[2]];
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j];
      if (l.trim() !== "" && l.search(/\S/) <= indent) break;
      body.push(l);
    }
    assert.ok(!/\$\{\{\s*github\.event/.test(body.join("\n")), `run block at line ${i + 1}`);
  }
  assert.ok(!yml.includes("assets/feed/**"), "outputs must not be under a paths: trigger");
});
