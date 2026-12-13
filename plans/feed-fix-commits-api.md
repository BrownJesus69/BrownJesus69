# Plan: feed-fix-commits-api — correction round 1 for plans/feed-telemetry.md

**Working directory:** the git worktree you were launched in. Read `AGENTS.md` first and obey it. This corrects work you (or a previous worker) already did under `plans/feed-telemetry.md`; read that plan too, and the existing code in `scripts/feed/`.

## Why this correction exists
Verified live against `https://api.github.com/users/BrownJesus69/events/public`: GitHub removed `payload.commits` and `payload.size` from `PushEvent`. A push event's payload now has only `before`, `head`, `push_id`, `ref`, `repository_id`. The current code takes headlines from `payload.commits` and counts from `payload.size`, so on real data it would skip every repo and count every push as 1 commit. Headlines and counts must come from the REST commits endpoint instead. The Events API is no longer used at all.

## Scope (edit only these)
- `scripts/feed/events.mjs` (rewrite the selection and counting logic; keep `escapeMarkdown`, `sanitizeHeadline`, `relativeTime` and their behaviour unchanged)
- `scripts/feed/feed.mjs`
- `scripts/feed/render.mjs` (only the wording changes in "Block text")
- `tests/feed.test.mjs`, `tests/fixtures/feed/*`
- regenerate `assets/feed/*` through the CLI against fixtures (same procedure as the original plan)
Do NOT edit `lib/*`, `data/*`, `package*.json`, root `README.md`, `.github/workflows/feed.yml` (it already passes `GH_TOKEN`), anything under `scripts/chess/`.

## New data flow
1. `GET https://api.github.com/users/<user>/repos?type=owner&per_page=100` (unchanged). Candidate repos: `private === false`, `fork === false`, name matches `^[A-Za-z0-9._-]{1,100}$`, not in `excludeRepos`, and `pushed_at` on or after the window start (start of the UTC day `weeks*7 - 1` days before `now`). Keep at most 30, newest `pushed_at` first.
2. For each candidate: `GET https://api.github.com/repos/<user>/<name>/commits?since=<windowStartISO>&per_page=100&page=N` for N = 1..3, stopping early when a page has fewer than 100 items. Use `encodeURIComponent` for every path/query value. Request sequentially (no more than 30 repos x 3 pages). Each commit's time = `commit.committer.date`, falling back to `commit.author.date`; skip commits with an invalid date. Message = `commit.message`.
3. Drop every commit whose message matches any `ignoreMessagePatterns` (for BOTH headlines and counts; this deliberately changes the earlier plan, automation noise should not count).
4. Rows: per repo with at least one kept commit, the newest kept commit gives `headline` (sanitised exactly as before), `relative`, and `committedAt` (replaces `pushedAt`). Sort newest first, cap at `maxRows`. A repo whose commits are all ignored, or that has none, is omitted.
5. Daily counts: each kept commit adds 1 to its UTC day within the window. Return `{ days, totalCommits, repoCount }` (`repoCount` = repos with at least one kept commit). Remove `totalPushes`.
6. Remove `selectPushes`, the Events API fetching, and the `--events-fixture` flag. Add `--commits-fixture <file>`: a JSON object `{ "<repoName>": [ <commit objects exactly as the API returns them> ] }`. Keep `--repos-fixture`; keep `--bench-fixture`. With fixtures present, no network is used for GitHub data.
7. Failure handling: any non-OK HTTP status (except 409, which GitHub returns for an empty repository and means "zero commits"), network error, timeout or malformed JSON during steps 1-2 means the whole GitHub fetch failed: warn (message only, never headers or tokens), leave all files untouched, exit 0 (existing behaviour). Never emit a half-updated result.

## Block text changes (`render.mjs`)
- Table header becomes `| Repo | Latest commit | Latest change |` (same separator row).
- The `<sub>` under the heartbeat becomes: `Public commits only, last <weeks> weeks. Most of the interesting work lives in private repos, so this strip undercounts.`
- Heartbeat `<img>` alt: `Public commit activity over the last <weeks> weeks: <totalCommits> commits across <repoCount> repos.`
- Nothing else in the block or the SVGs changes.

## Done when (run these yourself, report real output)
1. `npm test` passes. Tests that exercised the Events API are replaced by commit-based ones using realistic commit objects (`{ sha, commit: { message, author: { date }, committer: { date } } }`). Cover at least: fork/private/excluded/old-`pushed_at` repos never trigger a commits request (assert on the recorded URL list); ignored commits excluded from both headline and counts; repo with only ignored commits omitted; pagination stops on a short page and caps at 3 pages; 409 treated as zero commits; HTTP 500 on any repo leaves every file untouched and exits 0; headline sanitising and truncation; UTC window edges (first and last day); relative-time boundaries unchanged; workflow lint still passes; the existing `tests/region.test.mjs` untouched.
2. Regenerate `assets/feed/*` with the CLI using fixtures and `--now 2026-12-14T06:00:00Z` against a temp README copy; the root `README.md` stays byte-identical.
3. `grep -c "http" assets/feed/*.svg` shows exactly one match per file (`xmlns`).
4. `grep -rn "payload.commits\|payload.size\|events/public\|PushEvent" scripts/ tests/` returns no matches except comments explaining why the Events API is not used.
5. `git status` shows only files inside Scope. Report: files changed, test count, what you could not verify (live network).


## Post-review note (orchestrator)
The `author=<user>` filter was removed after a live run returned 0 commits: GitHub could not attribute rustral-network commits (old-style noreply email) or Resume commits authored by tooling to the account. These are the owner's own non-fork repos, so no author filter is applied.
