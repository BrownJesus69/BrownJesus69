import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { Chess } from "chess.js";
import { THEMES } from "../lib/theme.mjs";
import { extractRegion } from "../lib/region.mjs";
import { MOVE_TITLE, loadState, validateState, processIssues, renderReadmeBlock, renderReadme, moveUci } from "../scripts/chess/engine.mjs";
import { FakeEngine, UciEngine } from "../scripts/chess/uci.mjs";
import { renderBoardSvg } from "../scripts/chess/board.mjs";
import { runCli } from "../scripts/chess/play-move.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = path.join(root, "scripts/chess/play-move.mjs");
const now = "2026-01-02T03:04:05.000Z";
const initial = () => loadState(path.join(root, "state/chess.json"));
const issue = (title, login = "octocat", number = 1) => ({ number, title, author: { login } });
const options = (engine = new FakeEngine()) => ({ engine, now });
const position = (fen) => ({ ...initial(), fen });

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "readme-chess-"));
  t.after(() => {
    assert.equal(path.dirname(dir), path.resolve(os.tmpdir()));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const state = path.join(dir, "state.json");
  const readme = path.join(dir, "README.md");
  const pending = path.join(dir, "pending.json");
  const assets = path.join(dir, "assets");
  const out = path.join(dir, "out");
  fs.writeFileSync(state, JSON.stringify(initial()));
  fs.writeFileSync(readme, "prefix\r\n<!--CHESS:START-->\nold\n<!--CHESS:END-->\r\nsuffix\n");
  return { dir, state, readme, pending, assets, out };
}

const argsFor = (f) => ["--pending", f.pending, "--out", f.out, "--state", f.state, "--readme", f.readme, "--assets", f.assets, "--now", now];

test("title matching is exact, including whitespace and newline rejection", async () => {
  assert.ok(MOVE_TITLE.test("chess|move|e2e4"));
  assert.ok(MOVE_TITLE.test("chess|move|e2e4q"));
  for (const title of ["chess|move|E2E4", "chess|move|e2e4 ", "chess|move|e2e4\nx", "chess|move|e2e4\n", "chess|move|e2e4\r", "chess|move|a9a1", "chess|reset", "chess|<script>"]) {
    const state = initial();
    const result = await processIssues(state, [issue(title)], options());
    assert.equal(result.replies[0].state_reason, "not_planned", title);
    assert.deepEqual(result.state, state);
    assert.ok(!result.replies[0].body.includes(title));
  }
  const result = await processIssues(initial(), [issue("unrelated"), issue("other|move|e2e4", "x", 2)], options());
  assert.deepEqual(result.replies, []);
});

test("legal White move gets deterministic Black reply and records credit", async () => {
  const state = initial();
  const untouched = JSON.stringify(state);
  const result = await processIssues(state, [issue("chess|move|e2e4")], options());
  assert.equal(JSON.stringify(state), untouched);
  assert.deepEqual(result.state.moves, ["e2e4", "a7a5"]);
  assert.deepEqual(result.state.san, ["e4", "a5"]);
  assert.equal(result.state.rev, 1);
  assert.deepEqual(result.state.players.octocat, { moves: 1, lastMoveAt: now });
  assert.deepEqual(result.state.lastMove, { from: "a7", to: "a5", by: "engine" });
  assert.equal(new Chess(result.state.fen).turn(), "w");
  assert.match(result.replies[0].body, /\*\*e4\*\*.*\*\*a5\*\*/);
  assert.equal(result.replies[0].state_reason, "completed");
});

test("illegal moves and a promotion letter on a regular move leave state byte-identical", async () => {
  const state = initial();
  const before = JSON.stringify(state);
  for (const title of ["chess|move|e2e5", "chess|move|e2e4q", "chess|move|a7a5"]) {
    const result = await processIssues(state, [issue(title)], options());
    assert.equal(JSON.stringify(result.state), before);
    assert.equal(result.replies[0].state_reason, "not_planned");
    assert.match(result.replies[0].body, /isn't legal/);
  }
});

test("issues are processed by number and unrelated entries are entirely ignored", async () => {
  const result = await processIssues(initial(), [issue("chess|move|g1f3", "second", 22), { title: "other" }, issue("chess|move|e2e4", "first", 4)], options());
  assert.deepEqual(result.replies.map((r) => r.number), [4, 22]);
  assert.deepEqual(result.state.moves.slice(0, 3), ["e2e4", "a7a5", "g1f3"]);
  assert.equal(result.state.rev, 2);
  for (const bad of ["../1", -1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(processIssues(initial(), [issue("chess|move|e2e4", "x", bad)], options()), /issue number/);
  }
  await assert.rejects(processIssues(initial(), [issue("chess|bad"), issue("chess|bad")], options()), /duplicate/);
});

test("invalid and bot logins play anonymously without player entries", async () => {
  for (const login of ["evil|<script>", "octocat[bot]", "x\n", "a".repeat(40), "-abc", null]) {
    const result = await processIssues(initial(), [issue("chess|move|e2e4", login)], options());
    assert.deepEqual(result.state.players, {});
    assert.equal(result.state.rev, 1);
    if (typeof login === "string") assert.ok(!result.replies[0].body.includes(login));
  }
  const state = position("7k/5Q2/6K1/8/8/8/8/8 w - - 0 1");
  const result = await processIssues(state, [issue("chess|move|f7e8", "evil|<script>")], options());
  assert.deepEqual(result.state.players, {});
});

test("valid special object keys are credited safely", async () => {
  const result = await processIssues(initial(), [issue("chess|move|e2e4", "constructor")], options());
  assert.equal(result.state.players.constructor.moves, 1);
  assert.match(renderReadmeBlock(result.state), /@constructor/);
});

test("promotion defaults to queen; explicit underpromotion is respected", async () => {
  for (const [suffix, san] of [["", "a8=Q+"], ["n", "a8=N"]]) {
    const state = position("7k/P7/8/8/8/8/8/7K w - - 0 1");
    const result = await processIssues(state, [issue(`chess|move|a7a8${suffix}`)], options());
    if (suffix === "n") {
      assert.equal(result.state.record.draws, 1);
      assert.match(result.replies[0].body, /a8=N/);
    } else assert.equal(result.state.san[0], san);
  }
});

test("White checkmate records a visitor win and immediately resets the game", async () => {
  const state = position("7k/5Q2/6K1/8/8/8/8/8 w - - 0 1");
  const result = await processIssues(state, [issue("chess|move|f7e8")], options({ bestMove() { throw new Error("must not call engine"); }, quit() {} }));
  assert.equal(result.state.record.visitors, 1);
  assert.equal(result.state.gameNumber, 2);
  assert.equal(result.state.fen, initial().fen);
  assert.deepEqual(result.state.moves, []);
  assert.deepEqual(result.state.san, []);
  assert.equal(result.state.lastMove, null);
  assert.deepEqual(result.state.history, [{ game: 1, result: "visitors", plies: 1, endedAt: now }]);
  assert.match(result.replies[0].body, /Checkmate: visitors won/);
});

test("Fool's mate engine reply records Black win and archives all plies", async () => {
  const chess = new Chess();
  chess.move("f3");
  chess.move("e5");
  const state = { ...initial(), fen: chess.fen(), moves: ["f2f3", "e7e5"], san: ["f3", "e5"] };
  const engine = { bestMove: async () => "d8h4", quit() {} };
  const result = await processIssues(state, [issue("chess|move|g2g4")], options(engine));
  assert.equal(result.state.record.engine, 1);
  assert.equal(result.state.gameNumber, 2);
  assert.equal(result.state.history[0].plies, 4);
  assert.equal(result.state.history[0].result, "engine");
  assert.match(result.replies[0].body, /Qh4#.*Checkmate: Stockfish won/);
});

test("stalemate is a draw and history retains only the last 20 games", async () => {
  const state = position("7k/5Q2/6K1/8/8/8/8/8 w - - 0 1");
  state.gameNumber = 21;
  state.history = Array.from({ length: 20 }, (_, i) => ({ game: i + 1, result: "draw", plies: 30, endedAt: now }));
  const result = await processIssues(state, [issue("chess|move|f7e6")], options());
  assert.equal(result.state.record.draws, 1);
  assert.equal(result.state.gameNumber, 22);
  assert.equal(result.state.history.length, 20);
  assert.equal(result.state.history[0].game, 2);
  assert.deepEqual(result.state.history.at(-1), { game: 21, result: "draw", plies: 1, endedAt: now });
  assert.match(result.replies[0].body, /draw/);
});

test("state loading rejects malformed FEN and every invalid contract field", () => {
  const mutations = [
    (s) => { s.fen = "nonsense"; },
    (s) => { s.fen = s.fen.replace("0 1", "0 1<script>"); },
    (s) => { s.fen = s.fen.replace(" w ", " b "); },
    (s) => { s.rev = -1; },
    (s) => { s.gameNumber = 0; },
    (s) => { s.status = "finished"; },
    (s) => { s.extra = true; },
    (s) => { s.moves = ["<script>"]; },
    (s) => { s.san = ["e4"]; },
    (s) => { s.moves = ["e2e4"]; s.san = ["<script>"]; },
    (s) => { s.lastMove = { from: "a9", to: "a1", by: "engine" }; },
    (s) => { s.engine.skill = 21; },
    (s) => { s.engine.movetimeMs = 0; },
    (s) => { s.engine.name = "<script>"; },
    (s) => { s.record.draws = 0.5; },
    (s) => { s.players = { "bad[bot]": { moves: 1, lastMoveAt: now } }; },
    (s) => { s.players = { safe: { moves: 1, lastMoveAt: "yesterday" } }; },
    (s) => { s.history = [{ game: 1, result: "bad", plies: 3, endedAt: now }]; },
  ];
  for (const mutate of mutations) {
    const state = initial();
    mutate(state);
    assert.throws(() => validateState(state), /Invalid chess state/);
  }
});

test("README links include every legal move with encoded titles and promotion variants", () => {
  for (const state of [initial(), position("7k/P7/8/8/8/8/8/7K w - - 0 1")]) {
    const block = renderReadmeBlock(state);
    const moves = new Chess(state.fen).moves({ verbose: true });
    assert.equal((block.match(/issues\/new\?title=/g) ?? []).length, moves.length);
    for (const move of moves) assert.ok(block.includes(`title=${encodeURIComponent(`chess|move|${moveUci(move)}`)}&body=`));
    assert.match(block, /chess%7Cmove%7C/);
    assert.match(block, new RegExp(`All ${moves.length} legal moves`));
    assert.ok(!block.includes("**Regulars**"));
  }
  assert.throws(() => renderReadmeBlock(initial(), { repo: "evil/../<script>" }), /repository/);
});

test("README preserves outside markers, numbers SAN tails, sorts regulars and describes last game", () => {
  const state = initial();
  state.gameNumber = 2;
  state.history = [{ game: 1, result: "engine", plies: 4, endedAt: now }];
  state.moves = Array(26).fill("g1f3");
  state.san = Array(26).fill("Nf3");
  state.players = Object.fromEntries(["z", "b", "a", "d", "e", "c"].map((login) => [login, { moves: 2, lastMoveAt: now }]));
  const before = "intro\r\n<!--CHESS:START-->\nold\n<!--CHESS:END-->\r\noutro";
  const rendered = renderReadme(before, state);
  assert.ok(rendered.startsWith("intro\r\n<!--CHESS:START-->\n"));
  assert.ok(rendered.endsWith("\n<!--CHESS:END-->\r\noutro"));
  const block = extractRegion(rendered, "CHESS");
  assert.match(block, /last game: won by Stockfish in 4 half-moves/);
  assert.match(block, /Game so far\*\* — … 2\. Nf3 Nf3/);
  assert.match(block, /13\. Nf3 Nf3/);
  assert.ok(!block.includes("@z"));
  assert.ok(block.indexOf("@a") < block.indexOf("@b"));
});

test("SVG rendering is deterministic, safe, correctly sized and theme dependent", () => {
  const state = initial();
  const svg = renderBoardSvg(state, THEMES.light);
  assert.equal(svg, renderBoardSvg(state, THEMES.light));
  assert.notEqual(svg, renderBoardSvg(state, THEMES.dark));
  assert.match(svg, /viewBox="0 0 480 480" role="img"/);
  assert.match(svg, /<title>Chess game 1, move 1\. White to move\.<\/title>/);
  assert.equal((svg.match(/http/g) ?? []).length, 1);
  assert.ok(!/<script|foreignObject|(?:xlink:)?href|@import/i.test(svg));
  assert.equal((svg.match(/width="52" height="52"/g) ?? []).length, 64);
  assert.match(svg, /x="32" y="396" width="52" height="52" fill="#c3d1df"/);
  assert.equal((svg.match(/<g transform=/g) ?? []).length, 32);
});

test("SVG highlights last move and the checked king", () => {
  const state = position("4k3/8/8/8/8/8/4r3/4K3 w - - 0 1");
  state.lastMove = { from: "a2", to: "e2", by: "engine" };
  const svg = renderBoardSvg(state, THEMES.light);
  assert.equal(svg.split(`fill="${THEMES.light.lastMove}"`).length - 1, 2);
  assert.match(svg, /x="241" y="397" width="50" height="50" fill="none" stroke="#b23c08" stroke-width="2"/);
});

test("engine errors, invalid replies and timeouts reject atomically and always quit", async () => {
  for (const mode of ["throw", "illegal", "timeout"]) {
    let quit = false;
    const engine = {
      bestMove() {
        if (mode === "throw") throw new Error("offline failure");
        if (mode === "illegal") return "a1a8";
        return new Promise(() => {});
      },
      quit() { quit = true; },
    };
    const state = initial();
    const before = JSON.stringify(state);
    await assert.rejects(processIssues(state, [issue("chess|move|e2e4")], { ...options(engine), timeoutMs: 15 }), /failure|illegal|timeout/);
    assert.equal(JSON.stringify(state), before);
    assert.equal(quit, true);
  }
});

test("CLI engine failure after an earlier successful issue writes no files", async (t) => {
  const f = scratch(t);
  fs.writeFileSync(f.pending, JSON.stringify([issue("chess|move|e2e4"), issue("chess|move|g1f3", "x", 2)]));
  const before = new Map([f.state, f.readme, f.pending].map((p) => [p, fs.readFileSync(p)]));
  let calls = 0;
  const engine = { bestMove(fen) { if (++calls === 2) throw new Error("engine failed"); return new FakeEngine().bestMove(fen); }, quit() {} };
  await assert.rejects(runCli(argsFor(f), { engine }), /engine failed/);
  for (const [p, contents] of before) assert.deepEqual(fs.readFileSync(p), contents);
  assert.equal(fs.existsSync(f.out), false);
  assert.equal(fs.existsSync(f.assets), false);
});

test("CLI validates README markers before writing any output", async (t) => {
  const f = scratch(t);
  fs.writeFileSync(f.readme, "no markers");
  fs.writeFileSync(f.pending, JSON.stringify([issue("chess|move|e2e4")]));
  const before = fs.readFileSync(f.state);
  await assert.rejects(runCli(argsFor(f), { env: { CHESS_ENGINE: "fake" } }), /marker missing/);
  assert.deepEqual(fs.readFileSync(f.state), before);
  assert.equal(fs.existsSync(f.out), false);
  assert.equal(fs.existsSync(f.assets), false);
});

test("CLI rejected moves preserve the original state bytes", async (t) => {
  const f = scratch(t);
  fs.writeFileSync(f.pending, JSON.stringify([issue("chess|move|e2e5")]));
  const before = fs.readFileSync(f.state);
  await runCli(argsFor(f), { env: { CHESS_ENGINE: "fake" } });
  assert.deepEqual(fs.readFileSync(f.state), before);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.out, "replies.json"))), [{ number: 1, state_reason: "not_planned" }]);
});

test("threefold repetition survives state serialization between issues", async () => {
  let state = initial();
  const replies = ["g8f6", "f6g8", "g8f6", "f6g8"];
  const engine = { bestMove: async () => replies.shift(), quit() {} };
  for (const title of ["g1f3", "f3g1", "g1f3", "f3g1"]) {
    const result = await processIssues(JSON.parse(JSON.stringify(state)), [issue(`chess|move|${title}`)], options(engine));
    state = result.state;
  }
  assert.equal(state.record.draws, 1);
  assert.equal(state.gameNumber, 2);
  assert.equal(state.history[0].plies, 8);
});

test("CLI end-to-end handles two issues and writes state, SVGs, README and replies", (t) => {
  const f = scratch(t);
  fs.writeFileSync(f.pending, JSON.stringify([issue("chess|move|g1f3", "second", 8), issue("chess|move|e2e4", "first", 3)]));
  const child = spawnSync(process.execPath, [cli, ...argsFor(f)], { cwd: root, env: { ...process.env, CHESS_ENGINE: "fake" }, encoding: "utf8" });
  assert.equal(child.status, 0, child.stderr);
  const state = loadState(f.state);
  assert.equal(state.rev, 2);
  assert.equal(state.moves.length, 4);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.out, "replies.json"))), [{ number: 3, state_reason: "completed" }, { number: 8, state_reason: "completed" }]);
  assert.match(fs.readFileSync(path.join(f.out, "3.md"), "utf8"), /White played \*\*e4/);
  assert.match(fs.readFileSync(path.join(f.out, "8.md"), "utf8"), /White played \*\*Nf3/);
  assert.equal(fs.readFileSync(path.join(f.assets, "board-light.svg"), "utf8"), renderBoardSvg(state, THEMES.light));
  assert.equal(fs.readFileSync(path.join(f.assets, "board-dark.svg"), "utf8"), renderBoardSvg(state, THEMES.dark));
  const readme = fs.readFileSync(f.readme, "utf8");
  assert.match(readme, /board-light\.svg\?v=2/);
  assert.ok(readme.startsWith("prefix\r\n"));
  assert.ok(readme.endsWith("\r\nsuffix\n"));
});

test("render-only never changes state or creates replies", async (t) => {
  const f = scratch(t);
  const before = fs.readFileSync(f.state);
  await runCli(["--render-only", "--state", f.state, "--readme", f.readme, "--assets", f.assets]);
  assert.deepEqual(fs.readFileSync(f.state), before);
  assert.equal(fs.existsSync(f.out), false);
  assert.equal(fs.readFileSync(path.join(f.assets, "board-light.svg"), "utf8"), renderBoardSvg(initial(), THEMES.light));
});

test("CLI exit codes distinguish usage errors and processing errors", (t) => {
  const f = scratch(t);
  fs.writeFileSync(f.pending, "not json");
  const invoke = (args) => spawnSync(process.execPath, [cli, ...args], { cwd: root, env: { ...process.env, CHESS_ENGINE: "fake" }, encoding: "utf8" });
  assert.equal(invoke([]).status, 2);
  assert.equal(invoke(["--render-only", "--pending", f.pending]).status, 2);
  assert.equal(invoke(["--unknown", "x"]).status, 2);
  assert.equal(invoke(argsFor(f)).status, 1);
});

function mockProcess(responder) {
  const child = new EventEmitter();
  child.stdin = new PassThrough();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.killed = false;
  child.commands = [];
  child.stdin.on("data", (data) => {
    for (const command of data.toString().trim().split("\n")) {
      child.commands.push(command);
      responder(command, child);
    }
  });
  child.kill = () => { child.killed = true; child.emit("exit", 0); };
  return child;
}

function uciResponder(command, child) {
  if (command === "uci") { child.stdout.write("id name Mock\nuci"); child.stdout.write("ok\r\n"); }
  if (command === "isready") child.stdout.write("readyok\n");
  if (command.startsWith("go ")) child.stdout.write("info depth 1\nbestmove a7a5 ponder e2e4\n");
}

test("UCI handshake, options, position and legal bestmove use argument-array spawn", async () => {
  let child;
  const engine = await UciEngine.start("stockfish", { skill: 4, movetimeMs: 300, spawnEngine: (executable, args, opts) => {
    assert.equal(executable, "stockfish");
    assert.deepEqual(args, []);
    assert.ok(!opts.shell);
    child = mockProcess(uciResponder);
    return child;
  } });
  const chess = new Chess();
  chess.move("e4");
  try {
    assert.equal(await engine.bestMove(chess.fen()), "a7a5");
    assert.deepEqual(child.commands.slice(0, 3), ["uci", "setoption name Skill Level value 4", "isready"]);
    assert.equal(child.commands[3], `position fen ${chess.fen()}`);
    assert.equal(child.commands[4], "go movetime 300");
  } finally { engine.quit(); }
  assert.equal(child.commands.at(-1), "quit");
  assert.equal(child.killed, true);
});

test("UCI rejects illegal bestmoves and kills on handshake and move timeout", async () => {
  for (const mode of ["handshake", "move", "illegal"]) {
    const child = mockProcess((command, process) => {
      if (mode === "handshake") return;
      if (!command.startsWith("go ")) uciResponder(command, process);
      else if (mode === "illegal") process.stdout.write("bestmove a1a8\n");
    });
    const start = () => UciEngine.start("mock", { skill: 4, movetimeMs: 1, timeoutMs: 20, spawnEngine: () => child });
    if (mode === "handshake") await assert.rejects(start(), /timeout/);
    else {
      const engine = await start();
      const chess = new Chess();
      chess.move("e4");
      await assert.rejects(engine.bestMove(chess.fen()), /timeout|illegal/);
      engine.quit();
    }
    assert.equal(child.killed, true);
  }
});

test("UCI startup errors reject without unhandled child process errors", async () => {
  const child = mockProcess(() => {});
  const promise = UciEngine.start("missing", { skill: 4, movetimeMs: 1, spawnEngine: () => child });
  child.emit("error", new Error("ENOENT"));
  await assert.rejects(promise, /failed to start/);
  assert.equal(child.killed, true);
});

test("workflow has required permissions, serialization, safe event use and publish-before-reply", () => {
  const yaml = fs.readFileSync(path.join(root, ".github/workflows/chess.yml"), "utf8");
  for (const required of ["issues:", "types: [opened]", "workflow_dispatch:", "concurrency:", "readme-write", "cancel-in-progress: false", "contents: write", "issues: write", "--limit 30", "git pull --rebase origin main && git push"]) assert.ok(yaml.includes(required), required);
  for (const line of yaml.split("\n")) {
    if (line.includes("${{ github.event")) assert.match(line, /^\s*(?:if:|[A-Za-z_][A-Za-z0-9_]*:\s*\$\{\{.*\}\}\s*$)/);
  }
  assert.ok(!yaml.includes("pull_request_target"));
  assert.ok(yaml.indexOf("git push") < yaml.indexOf("gh issue comment"));
  assert.equal((yaml.match(/run: \|/g) ?? []).length, (yaml.match(/set -euo pipefail/g) ?? []).length);
});
