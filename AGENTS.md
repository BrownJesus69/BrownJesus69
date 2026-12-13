# AGENTS.md — BrownJesus69 profile repo

This repository is the GitHub profile README for `BrownJesus69` plus the scripts that generate and update it.
Everything visitors see is either hand-written Markdown or an SVG/Markdown block produced by a script in this repo.

## Commands
- Install: `npm ci` (Node >= 20, ES modules, `"type": "module"`).
- Test: `npm test` (runs `node --test`, which discovers `tests/*.test.mjs`). Tests must be offline, deterministic, and pass on Windows and Linux.
- Build the static assets (maintainer only): `npm run build`.

## Rules (non-negotiable)
- Dependencies: only `chess.js` and `opentype.js` exist. Do **not** edit `package.json` or `package-lock.json`. Use Node built-ins for everything else (`node:fs`, `node:path`, `node:child_process`, global `fetch`).
- Imports: ES modules only. Shared code lives in `lib/` (`theme.mjs`, `region.mjs`, `pieces.mjs`); import it, never copy it, and do not edit it unless your plan says so.
- Generated README sections sit between `<!--NAME:START-->` and `<!--NAME:END-->`. Use `lib/region.mjs`. Never touch text outside your region.
- Untrusted input: GitHub issue titles, bodies, user logins and API responses are attacker-controlled. Validate with strict allow-list regexes; never interpolate them into a shell command, a workflow `run:` block (`${{ github.event.* }}` is forbidden there; pass via `env:`), a file path, or Markdown/HTML unescaped.
- Child processes: `spawn`/`execFile` with an argument array, never a shell string.
- SVG is rendered through `<img>` on GitHub: no scripts, no external requests, no web fonts (system font stacks only), no `foreignObject`.
- Tests never touch the network; inject `fetch` / engines / clocks.
- Do not push, tag, or create GitHub resources. Do not read or print tokens or `.env` files.
- Commit messages: plain, imperative, **no AI attribution or co-author lines of any kind**.
- Style: 2-space indent, double quotes, semicolons, small pure functions, early returns, comments only for the non-obvious "why".
- Stay inside the file scope of your plan file. If something outside it needs to change, say so in your report instead of changing it.
