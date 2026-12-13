# Plan: feed-telemetry — public-only activity feed, heartbeat strip, benchmark chart

**Working directory:** the git worktree you were launched in (a checkout of this repo). Read `AGENTS.md` first and obey it.

## Goal
A scheduled GitHub Action that regenerates, from PUBLIC data only: (1) a "recently pushed" table, (2) a 12-week "heartbeat" activity strip SVG, (3) a Rustral Network benchmark bar-chart SVG, and verifies that the benchmark numbers still appear in the upstream README.

## Scope (create ONLY these)
- `scripts/feed/events.mjs` — pure functions: GitHub public-events JSON -> rows and daily counts
- `scripts/feed/render.mjs` — pure functions: markdown block, heartbeat SVG, benchmark SVG
- `scripts/feed/bench.mjs` — upstream drift check
- `scripts/feed/feed.mjs` — CLI entry point
- `tests/feed.test.mjs`
- `.github/workflows/feed.yml`
- Generated and committed once by you through the CLI against a recorded fixture: `assets/feed/heartbeat-light.svg`, `heartbeat-dark.svg`, `bench-light.svg`, `bench-dark.svg`, `bench-status.json`
Do NOT edit: `lib/*`, `package.json`, `package-lock.json`, root `README.md` (tests use fixtures), `data/*` (read only), anything under `scripts/chess/`.

## Inputs (already in the repo)
- `data/feed-config.json`: `user`, `excludeRepos`, `maxRows`, `weeks`, `ignoreMessagePatterns` (regex strings, case-sensitive), `headlineMaxChars`.
- `data/bench.json`: chart data and the `expect` substrings that must appear in the upstream README (`source.raw`). Read it; do not hard-code numbers.
- `lib/theme.mjs` (`THEMES.light|dark`, `MONO`, `SANS`), `lib/region.mjs` (`replaceRegion(text, "FEED", content)`).
- Data sources, all unauthenticated-safe GitHub REST (a token in `GH_TOKEN` is optional and only raises rate limits; send it as `Authorization: Bearer`, never log it):
  - `GET https://api.github.com/users/<user>/events/public?per_page=100&page=1..3`
  - `GET https://api.github.com/users/<user>/repos?type=owner&per_page=100` (gives `fork`, `private`, `html_url`, `name`)
  - the `source.raw` URL from `data/bench.json`
  Use global `fetch` with an injectable `fetchImpl` parameter and a 15 s `AbortSignal.timeout`. Send header `User-Agent: BrownJesus69-profile-feed`.

## Behaviour
### Rows (`events.mjs`)
- Use `PushEvent`s only, where `repo.name` is `<user>/<name>`, the repo appears in the repos list with `fork === false` and `private === false`, and `name` is not in `excludeRepos`.
- Per repo, keep the most recent push. Headline = first line of the newest commit message in `payload.commits` that does NOT match any `ignoreMessagePatterns`; if every commit in that repo's events is ignored, skip the repo. Sanitise: strip control characters, collapse whitespace, truncate to `headlineMaxChars` with a single `…`, then escape Markdown/HTML specials (`\ ` * _ [ ] ( ) < > | # ~ &`). The result must be safe to put in a table cell.
- Sort by push time descending, cap to `maxRows`.
- Relative time (given `now`): same UTC day -> `today`; previous day -> `yesterday`; 2-13 days -> `N days ago`; 14-55 days -> `N weeks ago`; older -> `Mon D` (e.g. `Oct 3`).
- Daily counts for the heartbeat: for the last `weeks*7` UTC days ending at `now`'s day, sum `payload.size` (number of commits; fall back to 1 if absent) of the same filtered push events. Also return `totalPushes` (number of events), `totalCommits`, `repoCount` (distinct repos).

### Markdown block (`render.mjs: renderFeedBlock(...)`) placed in `<!--FEED:START-->`..`<!--FEED:END-->`, exactly this structure:
```
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/feed/heartbeat-dark.svg?v=<YYYYMMDD>">
  <img src="assets/feed/heartbeat-light.svg?v=<YYYYMMDD>" width="880" alt="Public push activity over the last <weeks> weeks: <totalCommits> commits across <repoCount> repos.">
</picture>

<sub>Public pushes only, last <weeks> weeks. Most of the interesting work lives in private repos, so this strip undercounts.</sub>

</div>

| Repo | Last push | Latest change |
|:--|:--|:--|
| [<name>](<html_url>) | <relative> | <headline> |
...

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/feed/bench-dark.svg?v=<YYYYMMDD>">
  <img src="assets/feed/bench-light.svg?v=<YYYYMMDD>" width="880" alt="<bench title>. <one sentence listing the four batch results as 'off to on' numbers>.">
</picture>

<sub><bench status line></sub>

</div>

<sub>Refreshed <YYYY-MM-DD HH:mm> UTC by a scheduled workflow. Source for every number on this page: public GitHub data and the repos linked above.</sub>
```
`<bench status line>` is: `Numbers re-checked against the upstream README on <YYYY-MM-DD>.` when verified; `Upstream README changed, so these numbers are unverified until I re-check them.` when the check found missing strings; `Upstream README could not be reached today; showing the last verified numbers.` when the fetch failed. If there are zero rows, replace the table with the single line `Nothing pushed publicly in this window.`

### Heartbeat SVG
`renderHeartbeatSvg(counts, theme, {weeks, totalCommits, repoCount})`. viewBox `0 0 880 132`. Rounded 6px background `theme.paper`, 1px `theme.rule` border. One vertical bar per day (84 bars at 12 weeks): width 6px, gap derived from the available 800px, baseline at y=96, height = `4 + 52 * sqrt(n / max)` for n>0, a 2px stub (`theme.rule2`) for n=0. Bars with n>0 use `theme.accent`; bars for the final 7 days get full opacity, older ones 0.75. A thin `theme.rule` baseline. Month labels (`Oct`, `Nov`, ...) in `MONO` 10.5px `theme.ink3` under the baseline at the first day of each month. Right-aligned caption in `MONO` 11px `theme.ink2` at top-left: `<totalCommits> commits · <repoCount> repos · last <weeks> weeks`. `<title>` for accessibility. If `max` is 0, draw the stubs and the caption only.

### Benchmark SVG (`renderBenchSvg(bench, theme, {status, verifiedOn})`)
viewBox width 880, height computed (~ 96 + groups*58 + caveat lines*18 + 40). Title (`SANS` 600 17px `theme.ink`) = `bench.title`; subtitle (`MONO` 11.5px `theme.ink3`) = `bench.subtitle`. Legend top-right: two swatches with text (series labels), off = `theme.rule2` fill, on = `theme.accent` fill; do not rely on colour alone, every bar also carries its direct label. For each group: label (`SANS` 13px `theme.ink2`) left in a 190px column; two horizontal bars, 18px high, 6px apart, scale 0..36 on 560px (so 1 unit = 15.55px); value label right of each bar end in `MONO` 12px `theme.ink` formatted `15.0k` plus the series word (`off` / `on`); bars start at x=210. If a group has `onRange`, draw a thin 1.5px whisker line with end caps across the range on the `on` bar and print `32–34k`; if a group has `offNote`, print it in `theme.accent` `MONO` 10.5px next to the off value (e.g. `VRAM cliff`). Light vertical gridlines every 10 units labelled `10k 20k 30k` in `MONO` 10px `theme.ink3`. Footer: each `bench.caveats[].text` on its own line prefixed with `· ` in `SANS` 12px `theme.ink3`; last footer line is the status sentence (verified date / changed / unreachable). Text is live text in system font stacks (SVG-in-`<img>` cannot load web fonts). Deterministic output, no `<script`, `foreignObject`, external URLs, `@import`; only `xmlns`.

### Drift check (`bench.mjs`)
`verifyBench(bench, fetchImpl, now)` -> `{ ok: true|false|null, fetched: boolean, checkedAt: ISO, missing: [expectStrings] }`. Collect every `expect` from `groups[]` and `caveats[]`; fetch `source.raw`; `ok = missing.length === 0`; network/HTTP error -> `{ ok: null, fetched: false }`. Writes `assets/feed/bench-status.json` (`{ok, fetched, checkedAt, missing}`) from the CLI.

### CLI (`feed.mjs`)
`node scripts/feed/feed.mjs [--readme README.md] [--assets assets/feed] [--bench data/bench.json] [--config data/feed-config.json] [--events-fixture <file>] [--repos-fixture <file>] [--bench-fixture <file>] [--now <ISO>]`
- The `--*-fixture` flags make the CLI read local JSON/text instead of the network (for tests and for the one-time asset generation).
- Writes the FEED region, the four SVGs, and `bench-status.json`. If a GitHub fetch fails (network, 4xx/5xx), keep the existing README region and SVGs untouched, print a warning, exit 0. If the drift check fetched OK but found missing strings, still write everything (with the "changed" status line) and exit with code 3 so the workflow shows red.
- Never write a token to stdout or files.

### Workflow `.github/workflows/feed.yml`
Triggers: `schedule: cron "17 5 * * *"`, `workflow_dispatch`, and `push` on `main` with `paths: [scripts/feed/**, data/**, lib/**, .github/workflows/feed.yml]`. Job `permissions: { contents: write }`. `concurrency: { group: readme-write, cancel-in-progress: false }` (shared with the chess workflow). Steps: `actions/checkout@v4`, `actions/setup-node@v4` (node 20), `npm ci`, `node scripts/feed/feed.mjs` with `env: GH_TOKEN: ${{ github.token }}` (continue so the commit still happens if exit code is 3: capture the code, commit, then `exit` with it), commit `README.md assets/feed` as `github-actions[bot]` only if changed, push with up to 3 attempts of `git pull --rebase origin main && git push`. Output files must NOT live under any `paths:` trigger above (no commit loops). `set -euo pipefail` in scripts; no `${{ github.event.* }}` inside `run:`.

## Tests (`tests/feed.test.mjs`, offline)
Cover: fork/private/excluded-repo filtering; ignored commit messages (pick the next commit, skip when none); headline sanitising and truncation (a message with `|`, `<script>`, backticks, newlines, 200 chars); relative-time boundaries (today/yesterday/13 days/14 days/55 days/56 days); daily-count windowing at the UTC midnight edge; markdown block exact structure and zero-row case; heartbeat SVG with empty and non-empty data, deterministic and safe (no script/foreignObject/external URLs); bench SVG renders every group, the whisker and the `VRAM cliff` note; `verifyBench` with fetch returning matching text, text missing one string, and a throwing fetch; CLI end-to-end against temp copies with fixtures (README region replaced, SVGs written, exit codes 0 and 3); fetch failure leaves files untouched; workflow lint (as text): `schedule:`, `readme-write`, `contents: write`, no `${{ github.event` inside a `run:` block. Provide small fixture JSON inline in the test file or under `tests/fixtures/feed/` (allowed: you may add that folder).

## Done when (run these yourself and report real output)
1. `npm test` passes (existing `tests/region.test.mjs` untouched and passing).
2. Generate the five committed assets once with the CLI using fixtures you wrote (temp README copy via `--readme`; do NOT modify the real root `README.md`), using `--now 2026-12-14T06:00:00Z`.
3. `grep -c "http" assets/feed/*.svg` shows only `xmlns` occurrences (one per file).
4. `git status` shows only files inside Scope. Final report: files created, test count, what you could not verify (real network fetch).
