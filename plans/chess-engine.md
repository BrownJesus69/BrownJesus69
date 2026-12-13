# Plan: chess-engine — play chess against the README, via GitHub issues

**Working directory:** the git worktree you were launched in (a checkout of this repo). Read `AGENTS.md` first and obey it.

## Goal
Let any visitor of the profile README play White against Stockfish: each move is a pre-filled GitHub issue, a workflow validates and applies it, Stockfish replies as Black, and the README board, state and an issue comment are updated.

## Scope (create ONLY these)
- `scripts/chess/engine.mjs` — pure game logic, state load/save/validation, README block rendering
- `scripts/chess/board.mjs` — `renderBoardSvg(state, theme)` -> SVG string
- `scripts/chess/uci.mjs` — UCI client (`UciEngine`) and `FakeEngine`
- `scripts/chess/play-move.mjs` — CLI entry point
- `tests/chess.test.mjs`
- `.github/workflows/chess.yml`
- `assets/chess/board-light.svg`, `assets/chess/board-dark.svg` (generate by running the CLI in `--render-only` mode against the initial state; commit them)
Do NOT edit: `lib/*`, `package.json`, `package-lock.json`, `README.md` (the root file; tests use fixtures), `state/chess.json` (read it; the CLI rewrites it only when processing moves), anything under `scripts/feed/`, `data/`.

## Existing building blocks (import, do not copy)
- `chess.js` (v1.x, ESM): `import { Chess } from "chess.js"`. `new Chess(fen)`, `.moves({verbose:true})` (each has `from,to,san,piece,color,promotion,flags`), `.move({from,to,promotion})` (throws on illegal), `.fen()`, `.isGameOver()`, `.isCheckmate()`, `.isDraw()`, `.inCheck()`, `.turn()`, `.board()`.
- `lib/theme.mjs`: `THEMES.light`, `THEMES.dark` (colour tokens), `MONO`, `SANS`, `REPO`.
- `lib/pieces.mjs`: `pieceSvg(letter, color, x, y, size, theme)` returns an SVG `<g>`; letters `p n b r q k`, colors `"w"|"b"`.
- `lib/region.mjs`: `replaceRegion(text, "CHESS", content)`.

## State contract — `state/chess.json` (shape fixed; see the file in the repo)
`rev` (int, +1 per accepted visitor move; used as cache-buster), `gameNumber`, `status` (`"playing"`), `fen`, `moves` (UCI strings of the current game), `san` (SAN of the current game, same length), `lastMove` (`null` or `{from,to,by}` where `by` is a login or `"engine"`), `engine {name, skill 0-20, movetimeMs}`, `record {visitors, engine, draws}` (finished games), `players {login: {moves:int, lastMoveAt:ISO}}`, `history` (array of `{game, result:"visitors"|"engine"|"draw", plies, endedAt}`; keep only the last 20).
Visitors are always White; at the start of processing any issue it is White's turn. Validate the state file strictly on load (throw a clear error on any shape/FEN problem); never trust it blindly.

## Behaviour
### Move issues
- Issue title format, matched by this exact regex and nothing looser: `^chess\|move\|([a-h][1-8])([a-h][1-8])([qrbn])?$` (UCI; promotion piece only for promotions; if a pawn reaches the last rank with no promotion letter, default to queen).
- Author login must match `^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$` and must not end in `[bot]`; otherwise the move is still applied but credited to `"anonymous"` and not added to `players`.
- Process pending issues in ascending issue number, one at a time. For each:
  - not matching the regex -> reply "I couldn't read that title..." , `state_reason: "not_planned"`, no state change. Do not echo the raw title anywhere.
  - illegal move -> reply that it isn't legal in the current position (list nothing from the title), `not_planned`.
  - legal -> apply it, record `players[login]`, `lastMove`, `rev += 1`. If the game is over, finish it (below). Otherwise ask the engine for Black's reply and apply it. Reply `completed` with SAN of both moves.
- Finishing a game: update `record` (checkmate by White => `visitors`, by Black => `engine`, any draw => `draws`), push to `history`, then immediately start the next game (`gameNumber + 1`, start FEN, empty `moves`/`san`, `lastMove: null`). The reply says how the game ended.
- Engine failure or timeout (10 s hard cap) for any issue: throw, write nothing, exit non-zero. State must never be saved half-applied (compute everything in memory, write once at the end).

### Engine (`uci.mjs`)
- `UciEngine.start(path, {skill, movetimeMs})`: `spawn(path, [])` (no shell), speak UCI over stdin/stdout: `uci` -> wait `uciok`; `setoption name Skill Level value <skill>`; `isready` -> `readyok`; per move: `position fen <fen>`, `go movetime <ms>`, parse `bestmove <uci>`. Validate the returned move against chess.js legal moves; reject anything else. `quit()` always runs (finally). Kill the process on timeout.
- `FakeEngine`: deterministic; returns the lexicographically smallest legal UCI move. Selected when env `CHESS_ENGINE=fake`. Otherwise the engine path is `process.env.CHESS_ENGINE` or `/usr/games/stockfish`.
- The engine must be injectable into the processing function for tests.

### CLI (`play-move.mjs`)
`node scripts/chess/play-move.mjs --pending <file> --out <dir> [--state state/chess.json] [--readme README.md] [--assets assets/chess] [--repo BrownJesus69/BrownJesus69] [--now <ISO>]`
- `--pending`: JSON array as produced by `gh issue list --json number,title,author`: `[{"number":12,"title":"chess|move|e2e4","author":{"login":"octocat"}}, ...]`. Entries whose title does not start with `chess|` are ignored entirely (no reply).
- Writes: updated state file, both board SVGs, the `CHESS` region of the README, `<out>/<number>.md` (comment body per issue) and `<out>/replies.json` = `[{"number":12,"state_reason":"completed"|"not_planned"}]`.
- `--render-only`: no `--pending`; just regenerates the SVGs and README region from the current state. Used for the initial commit.
- Exit codes: 0 ok, 1 processing failure (nothing written), 2 usage error.

### Board SVG (`board.mjs`)
`renderBoardSvg(state, theme)` -> string. viewBox `0 0 480 480`; rounded 6px background `theme.paper`; 8x8 board of 52px squares inside a 32px margin, White at the bottom; light squares `theme.paper2`, dark squares `theme.paper3` (a1 is dark); 1px `theme.rule` square borders and a 1.5px `theme.rule2` board outline; file letters a-h and ranks 1-8 in `MONO` 11px `theme.ink3` in the margin; last-move squares overlaid with `theme.lastMove`; pieces via `pieceSvg(..., 44px centred in the square)`; if the side to move is in check, outline that king's square with a 2px `theme.accent` rectangle. Add `role="img"` and a `<title>` like `Chess game 3, move 12. White to move.`. Output must be deterministic (same state -> byte-identical string), contain no `<script`, `foreignObject`, `href`/`xlink` to anything external, no `@import`, no `http` except the `xmlns` attribute.

### README region content (`engine.mjs: renderReadmeBlock(state, {repo})`)
Inside `<!--CHESS:START-->`/`<!--CHESS:END-->` produce exactly this structure (text in <> is computed; keep the wording):
```
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/chess/board-dark.svg?v=<rev>">
  <img src="assets/chess/board-light.svg?v=<rev>" width="420" alt="Chess board. <Move N>. <side> to move.">
</picture>

<sub>Game <n> · <ply count> half-moves played · you play White, Stockfish (skill <skill>/20) plays Black</sub>

</div>

**Your move.** Click one; GitHub opens a pre-filled issue; press *Create*. A workflow plays it and Stockfish answers, usually inside a minute.

<details>
<summary>All <count> legal moves</summary>

| Piece | Moves |
|:--|:--|
| ♙ Pawn | [e3](<url>) · [e4](<url>) ... |
| ♘ Knight | ... |
(one row per piece type that has moves, order: pawn, knight, bishop, rook, queen, king)

</details>

**Record** — visitors <v> · Stockfish <e> · draws <d><last game line, see below>

**Game so far** — 1. e4 e5 2. Nf3 ...   (SAN, numbered; if longer than 12 full moves show only the last 12 prefixed with "… ")

**Regulars** — [@login](https://github.com/login) <n> moves · ...   (top 5 by moves; omit the line if `players` is empty)
```
- Move URL: `https://github.com/<repo>/issues/new?title=<encodeURIComponent("chess|move|e2e4")>&body=<encodeURIComponent("Just press Create. The bot reads the title, not this text.")>` (so `|` becomes `%7C`). Link text is the SAN. Pawn promotion: one link per promotion piece (text like `e8=Q`).
- "last game line": if `history` is non-empty, append ` · last game: <won by visitors|won by Stockfish|drawn> in <plies> half-moves`.
- Never put any user-provided string into this block except logins that passed the regex (and those are only used in a URL path and link text).
- `replaceRegion` only; never edit outside the CHESS markers.

### Workflow `.github/workflows/chess.yml`
- Triggers: `issues: types: [opened]` and `workflow_dispatch`.
- Job `if:` `vars.CHESS_ENABLED != 'false' && (github.event_name == 'workflow_dispatch' || startsWith(github.event.issue.title, 'chess|'))`.
- `permissions: { contents: write, issues: write }` (job level, nothing broader). `concurrency: { group: readme-write, cancel-in-progress: false }` (GitHub keeps only one *pending* run per group, so the run must process ALL open `chess|` issues, not just the triggering one).
- Steps: `actions/checkout@v4`; `actions/setup-node@v4` (node 20); `npm ci`; `sudo apt-get update -qq && sudo apt-get install -y -qq stockfish`; list pending: `gh issue list --state open --limit 30 --json number,title,author > "$RUNNER_TEMP/pending.json"` with `GH_TOKEN: ${{ github.token }}`; run `node scripts/chess/play-move.mjs --pending "$RUNNER_TEMP/pending.json" --out "$RUNNER_TEMP/replies"` with `env: CHESS_ENGINE: /usr/games/stockfish`; commit `state/chess.json assets/chess README.md` as `github-actions[bot]` only if changed; push with up to 3 attempts of `git pull --rebase origin main && git push`; THEN, for each entry in `replies.json` (read with `jq`), validate the number `^[0-9]+$`, `gh issue comment "$n" --body-file "$RUNNER_TEMP/replies/$n.md"` and `gh issue close "$n" --reason "completed"|"not planned"`. If push fails, fail the job before commenting.
- Scripts use `set -euo pipefail`. **Never** put `${{ github.event.* }}` inside a `run:` block; the only allowed uses are in `if:` expressions and `env:` values. Do not use `pull_request_target`. Pin nothing exotic: official `actions/*` at major tags only.

## Tests (`tests/chess.test.mjs`, `node:test`, offline)
At minimum: title regex accepts/rejects (`chess|move|e2e4`, `chess|move|e2e4q` on a non-promotion is an illegal move, `chess|move|E2E4`, `chess|move|e2e4 `, `chess|move|e2e4\nx`, other prefixes); legal move applies and FakeEngine replies; illegal move leaves state byte-identical; login sanitising (`evil|<script>` and `octocat[bot]` -> not in `players`); promotion default-to-queen; checkmate (Fool's-mate-style sequence set up through state FEN) increments the right record counter, archives history, starts game 2; draw by stalemate; `history` capped at 20; state validation rejects a bad FEN; atomic failure (engine throws -> no files written); README region contains a link for every legal move with `%7C` encoding and promotion variants; board SVG deterministic and passes the safety assertions above; light and dark SVGs differ; workflow file lint (read the YAML as text): contains `issues:`, `concurrency:`, `readme-write`, `contents: write`, `issues: write`, and every line containing `${{ github.event` is either an `if:` line or a `NAME: ${{ ...}}` env assignment; CLI end-to-end against temp copies of the fixture files with `CHESS_ENGINE=fake` (processes a two-issue pending file, writes replies.json and bodies). Use `fs.mkdtempSync(os.tmpdir())` for scratch files; no network; inject `now`.

## Done when (run these yourself and report the real output)
1. `npm test` passes, with the existing `tests/region.test.mjs` untouched and still passing.
2. Generate the two initial board SVGs by running `CHESS_ENGINE=fake node scripts/chess/play-move.mjs --render-only --readme <a temp copy of README.md> --state state/chess.json --assets assets/chess`. The root `README.md` must stay byte-identical (check with `git diff --stat README.md`: empty), and `state/chess.json` must stay unchanged in `--render-only` mode. `git status` must show only files inside Scope.
3. `grep -c "http" assets/chess/board-light.svg` shows only the single `xmlns` occurrence.
4. In your final report list: files created, test count, anything you could not verify (for example real Stockfish: you cannot run it locally unless it is on PATH; say so).
