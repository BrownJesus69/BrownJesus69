import { spawn } from "node:child_process";
import { Chess } from "chess.js";
import { legalMove, moveUci } from "./engine.mjs";

export class UciEngine {
  constructor(child, { movetimeMs, timeoutMs = 10000 }) {
    this.child = child;
    this.movetimeMs = movetimeMs;
    this.timeoutMs = Math.min(timeoutMs, 10000);
    this.buffer = "";
    this.waiter = null;
    this.failure = null;
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => this.receive(chunk));
    child.stderr.resume();
    child.on("error", () => this.fail(new Error("Engine process failed to start")));
    child.on("exit", () => this.fail(new Error("Engine process exited")));
    child.stdin.on("error", () => this.fail(new Error("Engine input closed")));
  }

  static async start(path, { skill, movetimeMs, timeoutMs = 10000, spawnEngine = spawn }) {
    if (typeof path !== "string" || !path || !Number.isInteger(skill) || skill < 0 || skill > 20 || !Number.isInteger(movetimeMs) || movetimeMs < 1 || movetimeMs > 10000) throw new Error("Invalid engine configuration");
    const engine = new UciEngine(spawnEngine(path, [], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true }), { movetimeMs, timeoutMs });
    const deadline = Date.now() + engine.timeoutMs;
    try {
      await engine.command("uci", (line) => line === "uciok", deadline - Date.now());
      engine.send(`setoption name Skill Level value ${skill}`);
      await engine.command("isready", (line) => line === "readyok", deadline - Date.now());
      return engine;
    } catch (error) {
      engine.quit();
      throw error;
    }
  }

  fail(error) {
    this.failure ??= error;
    if (this.waiter) {
      const { reject, timer } = this.waiter;
      this.waiter = null;
      clearTimeout(timer);
      reject(error);
    }
  }

  receive(chunk) {
    this.buffer += chunk;
    // Engines may emit unlimited analysis; retain only a bounded unfinished line.
    if (this.buffer.length > 1024 * 1024) {
      this.fail(new Error("Engine output exceeded limit"));
      this.quit();
      return;
    }
    let end;
    while ((end = this.buffer.indexOf("\n")) !== -1) {
      const line = this.buffer.slice(0, end).replace(/\r$/, "");
      this.buffer = this.buffer.slice(end + 1);
      if (this.waiter?.predicate(line)) {
        const { resolve, timer } = this.waiter;
        this.waiter = null;
        clearTimeout(timer);
        resolve(line);
      }
    }
  }

  send(command) {
    if (this.failure) throw this.failure;
    this.child.stdin.write(command + "\n");
  }

  command(command, predicate, timeoutMs = this.timeoutMs) {
    if (this.failure) return Promise.reject(this.failure);
    if (this.waiter) return Promise.reject(new Error("Concurrent UCI command"));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.fail(new Error("Engine timeout"));
        this.quit();
      }, Math.max(1, timeoutMs));
      this.waiter = { predicate, resolve, reject, timer };
      try { this.send(command); } catch (error) { this.fail(error); }
    });
  }

  async bestMove(fen) {
    const chess = new Chess(fen);
    if (chess.isGameOver()) throw new Error("No engine move available");
    this.send(`position fen ${chess.fen()}`);
    try {
      const line = await this.command(`go movetime ${this.movetimeMs}`, (s) => /^bestmove(?:\s|$)/.test(s));
      const match = /^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)(?: ponder [a-h][1-8][a-h][1-8][qrbn]?)?$/.exec(line);
      if (!match || !legalMove(chess, match[1])) throw new Error("Engine returned an illegal move");
      return match[1];
    } catch (error) {
      this.quit();
      throw error;
    }
  }

  quit() {
    if (this.closed) return;
    this.closed = true;
    if (!this.child.stdin.destroyed && !this.failure) this.child.stdin.end("quit\n");
    this.fail(new Error("Engine closed"));
    this.child.kill();
  }
}

export class FakeEngine {
  async bestMove(fen) {
    const moves = new Chess(fen).moves({ verbose: true }).map(moveUci).sort();
    if (!moves.length) throw new Error("No engine move available");
    return moves[0];
  }

  quit() {}
}
