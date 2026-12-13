import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { THEMES } from "../../lib/theme.mjs";
import { loadState, processIssues, renderReadme } from "./engine.mjs";
import { renderBoardSvg } from "./board.mjs";
import { FakeEngine, UciEngine } from "./uci.mjs";

class UsageError extends Error {}

export function parseArgs(args) {
  const options = { state: "state/chess.json", readme: "README.md", assets: "assets/chess", repo: "BrownJesus69/BrownJesus69" };
  const known = new Set(["pending", "out", "state", "readme", "assets", "repo", "now"]);
  const seen = new Set();
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i].slice(2);
    if (!args[i].startsWith("--") || seen.has(key)) throw new UsageError("Invalid or duplicate option");
    seen.add(key);
    if (key === "render-only") { options.renderOnly = true; continue; }
    if (!known.has(key) || !args[i + 1] || args[i + 1].startsWith("--")) throw new UsageError("Expected --option value");
    options[key] = args[++i];
  }
  if (options.renderOnly ? options.pending || options.out : !options.pending || !options.out) throw new UsageError("Use --pending <file> --out <dir>, or --render-only");
  if (options.now && (!Number.isFinite(Date.parse(options.now)) || new Date(options.now).toISOString() !== options.now)) throw new UsageError("--now must be an ISO timestamp");
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(options.repo) || /[\r\n]/.test(options.repo)) throw new UsageError("Invalid --repo");
  return options;
}

export async function runCli(args, { env = process.env, engine: injectedEngine } = {}) {
  const options = parseArgs(args);
  const initial = loadState(options.state);
  const readme = readFileSync(options.readme, "utf8");
  let result = { state: initial, replies: [] };
  if (!options.renderOnly) {
    const pending = JSON.parse(readFileSync(options.pending, "utf8"));
    const engine = injectedEngine ?? (env.CHESS_ENGINE === "fake" ? new FakeEngine() : await UciEngine.start(env.CHESS_ENGINE || "/usr/games/stockfish", initial.engine));
    result = await processIssues(initial, pending, { engine, now: options.now });
  }
  // Compute every output before opening any destination, including README markers.
  const outputs = [
    [options.readme, renderReadme(readme, result.state, { repo: options.repo })],
    [join(options.assets, "board-light.svg"), renderBoardSvg(result.state, THEMES.light)],
    [join(options.assets, "board-dark.svg"), renderBoardSvg(result.state, THEMES.dark)],
  ];
  if (!options.renderOnly) {
    if (result.state.rev !== initial.rev) outputs.push([options.state, JSON.stringify(result.state, null, 2) + "\n"]);
    for (const reply of result.replies) outputs.push([join(options.out, `${reply.number}.md`), reply.body]);
    outputs.push([join(options.out, "replies.json"), JSON.stringify(result.replies.map(({ number, state_reason }) => ({ number, state_reason })), null, 2) + "\n"]);
  }
  const paths = outputs.map(([path]) => resolve(path));
  if (new Set(paths).size !== paths.length) throw new Error("Output paths must be distinct");
  mkdirSync(options.assets, { recursive: true });
  if (!options.renderOnly) mkdirSync(options.out, { recursive: true });
  for (const [path, content] of outputs) writeFileSync(path, content);
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await runCli(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof UsageError ? `Usage error: ${error.message}` : "Chess processing failed; no moves published.");
    process.exitCode = error instanceof UsageError ? 2 : 1;
  }
}
