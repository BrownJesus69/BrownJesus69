import { readFileSync, writeFileSync } from "node:fs";
import { Chess } from "chess.js";
import { REPO } from "../../lib/theme.mjs";
import { replaceRegion } from "../../lib/region.mjs";

export const MOVE_TITLE = /^chess\|move\|([a-h][1-8])([a-h][1-8])([qrbn])?$/;
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const SQUARE = /^[a-h][1-8]$/;
const START_FEN = new Chess().fen();
const integer = (n) => Number.isSafeInteger(n) && n >= 0;
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const matches = (re, s) => typeof s === "string" && re.test(s) && !s.includes("\n") && !s.includes("\r");
export const validLogin = (s) => matches(LOGIN, s);
const iso = (s) => typeof s === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;

function shape(value, keys) {
  return object(value) && Object.keys(value).sort().join(",") === keys.split(" ").sort().join(",");
}

export function validateState(state) {
  const fail = (field) => { throw new Error(`Invalid chess state: ${field}`); };
  if (!shape(state, "rev gameNumber status fen moves san lastMove engine record players history")) fail("shape");
  if (!integer(state.rev) || !integer(state.gameNumber) || state.gameNumber < 1 || state.status !== "playing") fail("counters/status");
  let chess;
  try {
    if (!matches(/^[prnbqkPRNBQK1-8/]+ [wb] (?:-|K?Q?k?q?) (?:-|[a-h][36]) \d+ [1-9]\d*$/, state.fen)) fail("FEN");
    if (!state.fen.split(" ").slice(4).every((n) => integer(Number(n)))) fail("FEN counters");
    chess = new Chess(state.fen);
  } catch { fail("FEN"); }
  if (chess.turn() !== "w" || chess.isGameOver()) fail("expected an active White turn");
  if (!Array.isArray(state.moves) || !state.moves.every((m) => matches(UCI, m))) fail("moves");
  if (!Array.isArray(state.san) || state.san.length !== state.moves.length || !state.san.every((s) => matches(/^[a-hKQRBNO1-8x=+#-]{1,12}$/, s))) fail("SAN");
  if (state.lastMove !== null && (!shape(state.lastMove, "from to by") || !matches(SQUARE, state.lastMove.from) || !matches(SQUARE, state.lastMove.to) || !validLogin(state.lastMove.by))) fail("lastMove");
  if (!shape(state.engine, "name skill movetimeMs") || !matches(/^[A-Za-z0-9 ._-]{1,80}$/, state.engine.name) || !integer(state.engine.skill) || state.engine.skill > 20 || !integer(state.engine.movetimeMs) || state.engine.movetimeMs < 1 || state.engine.movetimeMs > 10000) fail("engine");
  if (!shape(state.record, "visitors engine draws") || !Object.values(state.record).every(integer)) fail("record");
  if (!object(state.players)) fail("players");
  for (const [login, player] of Object.entries(state.players)) {
    if (!validLogin(login) || !shape(player, "moves lastMoveAt") || !integer(player.moves) || !iso(player.lastMoveAt)) fail("players");
  }
  if (!Array.isArray(state.history) || state.history.length > 20) fail("history");
  for (const game of state.history) {
    if (!shape(game, "game result plies endedAt") || !integer(game.game) || game.game < 1 || game.game >= state.gameNumber || !["visitors", "engine", "draw"].includes(game.result) || !integer(game.plies) || !iso(game.endedAt)) fail("history entry");
  }
  return state;
}

export function loadState(path) {
  return validateState(JSON.parse(readFileSync(path, "utf8")));
}

export function saveState(path, state) {
  writeFileSync(path, JSON.stringify(validateState(state), null, 2) + "\n");
}

export const moveUci = (move) => move.from + move.to + (move.promotion ?? "");

function chessFromState(state) {
  const replay = new Chess();
  try {
    for (const uci of state.moves) {
      const move = legalMove(replay, uci);
      if (!move) return new Chess(state.fen);
      replay.move(move);
    }
    // FEN-only fixtures may start from a custom position. Normal games retain
    // their complete move history so repetition is detected across issue runs.
    if (replay.fen() === state.fen) return replay;
  } catch { return new Chess(state.fen); }
  return new Chess(state.fen);
}

export function legalMove(chess, uci) {
  if (!matches(UCI, uci)) return undefined;
  return chess.moves({ verbose: true }).find((move) => moveUci(move) === uci);
}

function apply(chess, state, move, by) {
  const played = chess.move(move);
  state.moves.push(moveUci(played));
  state.san.push(played.san);
  state.fen = chess.fen();
  state.lastMove = { from: played.from, to: played.to, by };
  return played.san;
}

function finish(chess, state, now) {
  if (!chess.isGameOver()) return "";
  const result = chess.isCheckmate() ? (chess.turn() === "b" ? "visitors" : "engine") : "draw";
  state.record[result === "draw" ? "draws" : result] += 1;
  state.history.push({ game: state.gameNumber, result, plies: state.moves.length, endedAt: now });
  state.history = state.history.slice(-20);
  state.gameNumber += 1;
  state.fen = START_FEN;
  state.moves = [];
  state.san = [];
  state.lastMove = null;
  return result === "draw" ? " The game ended in a draw." : ` Checkmate: ${result === "visitors" ? "visitors" : "Stockfish"} won.`;
}

async function withTimeout(action, ms) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(action),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Engine timeout")), ms); }),
    ]);
  } finally { clearTimeout(timer); }
}

export async function processIssues(initial, pending, { engine, now = new Date().toISOString(), timeoutMs = 10000 } = {}) {
  try {
    validateState(initial);
    if (!iso(now)) throw new Error("Invalid clock: expected ISO timestamp");
    if (!Array.isArray(pending)) throw new Error("Pending issues must be an array");
    const issues = pending.filter((issue) => object(issue) && typeof issue.title === "string" && issue.title.startsWith("chess|"));
    const numbers = new Set();
    for (const issue of issues) {
      if (!Number.isSafeInteger(issue.number) || issue.number < 1 || numbers.has(issue.number)) throw new Error("Invalid or duplicate issue number");
      numbers.add(issue.number);
    }
    issues.sort((a, b) => a.number - b.number);
    const state = structuredClone(initial);
    const replies = [];
    for (const issue of issues) {
      const parsed = MOVE_TITLE.exec(issue.title);
      if (!parsed || parsed[0] !== issue.title) {
        replies.push({ number: issue.number, state_reason: "not_planned", body: "I couldn't read that title. Please choose a move from the README.\n" });
        continue;
      }
      const chess = chessFromState(state);
      const [, from, to, promotion] = parsed;
      const piece = chess.get(from);
      const promote = piece?.type === "p" && /[18]$/.test(to);
      const move = legalMove(chess, from + to + (promotion ?? (promote ? "q" : "")));
      if (!move) {
        replies.push({ number: issue.number, state_reason: "not_planned", body: "That move isn't legal in the current position. Please choose a move from the README.\n" });
        continue;
      }
      const login = issue.author?.login;
      const credited = validLogin(login);
      const white = apply(chess, state, move, credited ? login : "anonymous");
      state.rev += 1;
      if (credited) {
        const previous = Object.hasOwn(state.players, login) ? state.players[login].moves : 0;
        Object.defineProperty(state.players, login, { value: { moves: previous + 1, lastMoveAt: now }, writable: true, enumerable: true, configurable: true });
      }
      let ending = finish(chess, state, now);
      let black = "";
      if (!ending) {
        const reply = await withTimeout(() => engine.bestMove(chess.fen()), Math.min(timeoutMs, 10000));
        const response = legalMove(chess, reply);
        if (!response) throw new Error("Engine returned an illegal move");
        black = apply(chess, state, response, "engine");
        ending = finish(chess, state, now);
      }
      replies.push({ number: issue.number, state_reason: "completed", body: `White played **${white}**.${black ? ` Stockfish replied **${black}**.` : ""}${ending}\n` });
    }
    return { state: validateState(state), replies };
  } finally { await engine?.quit(); }
}

export function renderReadmeBlock(state, { repo = `${REPO.owner}/${REPO.name}` } = {}) {
  validateState(state);
  if (!matches(/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/, repo)) throw new Error("Invalid repository");
  const chess = new Chess(state.fen);
  const moves = chess.moves({ verbose: true });
  const side = chess.turn() === "w" ? "White" : "Black";
  const moveNumber = Number(state.fen.split(" ")[5]);
  const rows = [["p", "♙ Pawn"], ["n", "♘ Knight"], ["b", "♗ Bishop"], ["r", "♖ Rook"], ["q", "♕ Queen"], ["k", "♔ King"]].flatMap(([piece, name]) => {
    const links = moves.filter((m) => m.piece === piece).map((m) => {
      const title = encodeURIComponent(`chess|move|${moveUci(m)}`);
      const body = encodeURIComponent("Just press Create. The bot reads the title, not this text.");
      return `[${m.san}](https://github.com/${repo}/issues/new?title=${title}&body=${body})`;
    });
    return links.length ? [`| ${name} | ${links.join(" · ")} |`] : [];
  });
  const start = Math.max(0, Math.ceil(state.san.length / 2) - 12) * 2;
  const gameMoves = [];
  for (let i = start; i < state.san.length; i += 2) gameMoves.push(`${i / 2 + 1}. ${state.san.slice(i, i + 2).join(" ")}`);
  const last = state.history.at(-1);
  const lastLine = last ? ` · last game: ${{ visitors: "won by visitors", engine: "won by Stockfish", draw: "drawn" }[last.result]} in ${last.plies} half-moves` : "";
  const regulars = Object.entries(state.players).sort(([a, x], [b, y]) => y.moves - x.moves || (a < b ? -1 : a > b ? 1 : 0)).slice(0, 5).map(([login, player]) => `[@${login}](https://github.com/${login}) ${player.moves} moves`);
  return `<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/chess/board-dark.svg?v=${state.rev}">
  <img src="assets/chess/board-light.svg?v=${state.rev}" width="420" alt="Chess board. Move ${moveNumber}. ${side} to move.">
</picture>

<sub>Game ${state.gameNumber} · ${state.moves.length} half-moves played · you play White, Stockfish (skill ${state.engine.skill}/20) plays Black</sub>

</div>

**Your move.** Click one; GitHub opens a pre-filled issue; press *Create*. A workflow plays it and Stockfish answers, usually inside a minute.

<details>
<summary>All ${moves.length} legal moves</summary>

| Piece | Moves |
|:--|:--|
${rows.join("\n")}

</details>

**Record** — visitors ${state.record.visitors} · Stockfish ${state.record.engine} · draws ${state.record.draws}${lastLine}

**Game so far** — ${gameMoves.length ? `${start ? "… " : ""}${gameMoves.join(" ")}` : "no moves yet, so the opening is yours"}${regulars.length ? `\n\n**Regulars** — ${regulars.join(" · ")}` : ""}`;
}

export function renderReadme(text, state, options) {
  return replaceRegion(text, "CHESS", renderReadmeBlock(state, options));
}
