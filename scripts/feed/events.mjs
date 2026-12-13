// Pure functions: GitHub REST repos + commits JSON -> table rows and daily counts.
// We use the commits endpoint rather than the Events API because GitHub removed
// commit messages and counts from PushEvent payloads.
// Everything here is attacker-influenced input (commit messages, repo names),
// so strings are validated or escaped before they can reach Markdown.

const DAY_MS = 86400000;
const NAME_RE = /^[A-Za-z0-9._-]{1,100}$/;
const MAX_CANDIDATE_REPOS = 30;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const utcDayIndex = (date) => Math.floor(date.getTime() / DAY_MS);
const toDate = (value) => (value instanceof Date ? value : new Date(value));

export function escapeMarkdown(text) {
  return String(text).replace(/[\\`*_\[\]()<>|#~&]/g, (ch) => {
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    if (ch === "&") return "&amp;";
    return `\\${ch}`;
  });
}

export function sanitizeHeadline(message, maxChars) {
  const firstLine = String(message ?? "").split(/\r\n|\r|\n/)[0];
  let text = firstLine
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const chars = Array.from(text);
  if (chars.length > maxChars) text = chars.slice(0, Math.max(0, maxChars - 1)).join("").trimEnd() + "…";
  return escapeMarkdown(text);
}

export function relativeTime(pushedAt, now) {
  const then = toDate(pushedAt);
  const days = utcDayIndex(toDate(now)) - utcDayIndex(then);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days <= 13) return `${days} days ago`;
  if (days <= 55) return `${Math.floor(days / 7)} weeks ago`;
  return `${MONTHS[then.getUTCMonth()]} ${then.getUTCDate()}`;
}

export function windowBounds(config, now) {
  const end = utcDayIndex(toDate(now));
  const total = config.weeks * 7;
  const start = end - (total - 1);
  return { start, end, startMs: start * DAY_MS, startISO: new Date(start * DAY_MS).toISOString() };
}

function compileIgnore(patterns) {
  return (patterns ?? []).map((source) => new RegExp(source));
}

// Keeps public, non-fork, non-excluded repos pushed within the window, newest first, capped at 30.
export function selectCandidateRepos(repos, config, now) {
  const exclude = new Set(config.excludeRepos ?? []);
  const { startMs } = windowBounds(config, now);
  const out = [];
  for (const repo of Array.isArray(repos) ? repos : []) {
    if (!repo || repo.fork !== false || repo.private !== false) continue;
    if (typeof repo.name !== "string" || !NAME_RE.test(repo.name) || exclude.has(repo.name)) continue;
    if (!repo.pushed_at) continue;
    const pushedAt = new Date(repo.pushed_at);
    if (Number.isNaN(pushedAt.getTime()) || pushedAt.getTime() < startMs) continue;
    out.push({ repo, pushedAtMs: pushedAt.getTime() });
  }
  out.sort((a, b) => b.pushedAtMs - a.pushedAtMs);
  return out.slice(0, MAX_CANDIDATE_REPOS).map((entry) => entry.repo);
}

function parseCommitDate(item) {
  const raw = item?.commit?.committer?.date;
  if (raw) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const fallback = item?.commit?.author?.date;
  if (fallback) {
    const d = new Date(fallback);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function keptCommitsByRepo(commitsByRepo, repos, config, now) {
  const ignore = compileIgnore(config.ignoreMessagePatterns);
  const { start, end } = windowBounds(config, now);
  const candidates = selectCandidateRepos(repos, config, now);
  const byRepo = new Map();
  for (const repo of candidates) {
    const raw = commitsByRepo?.[repo.name];
    if (!Array.isArray(raw)) continue;
    const kept = [];
    for (const item of raw) {
      const message = item?.commit?.message;
      if (typeof message !== "string") continue;
      if (ignore.some((re) => re.test(message))) continue;
      const at = parseCommitDate(item);
      if (!at) continue;
      const dayIndex = utcDayIndex(at);
      if (dayIndex < start || dayIndex > end) continue;
      kept.push({ at, dayIndex, message });
    }
    if (kept.length > 0) {
      kept.sort((a, b) => b.at.getTime() - a.at.getTime());
      byRepo.set(repo.name, kept);
    }
  }
  return byRepo;
}

export function buildRows(commitsByRepo, repos, config, now) {
  const byRepo = keptCommitsByRepo(commitsByRepo, repos, config, now);
  const rows = [];
  for (const [name, list] of byRepo) {
    const newest = list[0];
    // html_url is attacker-influenced in principle; rebuild it from the validated name.
    rows.push({
      name,
      url: `https://github.com/${config.user}/${name}`,
      committedAt: newest.at.toISOString(),
      relative: relativeTime(newest.at, now),
      headline: sanitizeHeadline(newest.message, config.headlineMaxChars),
    });
  }
  rows.sort((a, b) => (a.committedAt < b.committedAt ? 1 : a.committedAt > b.committedAt ? -1 : 0));
  return rows.slice(0, config.maxRows);
}

export function dailyCounts(commitsByRepo, repos, config, now) {
  const { start, end } = windowBounds(config, now);
  const days = [];
  for (let i = start; i <= end; i++) {
    days.push({ date: new Date(i * DAY_MS).toISOString().slice(0, 10), count: 0 });
  }
  const byRepo = keptCommitsByRepo(commitsByRepo, repos, config, now);
  let totalCommits = 0;
  for (const list of byRepo.values()) {
    for (const c of list) {
      days[c.dayIndex - start].count += 1;
      totalCommits += 1;
    }
  }
  return { days, totalCommits, repoCount: byRepo.size };
}
