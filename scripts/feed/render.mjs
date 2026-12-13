// Pure renderers: markdown block, heartbeat SVG, benchmark SVG.
// SVG output is deterministic, uses only system font stacks and has no
// scripts, foreignObject or external references (only the xmlns).

import { MONO, SANS } from "../../lib/theme.mjs";
import { escapeMarkdown } from "./events.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const num = (n) => String(Math.round(n * 100) / 100);

export function escapeXml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

export function benchStatusLine(status) {
  if (!status || status.ok === null || status.fetched === false) {
    return "Upstream README could not be reached today; showing the last verified numbers.";
  }
  if (status.ok === false) {
    return "Upstream README changed, so these numbers are unverified until I re-check them.";
  }
  return `Numbers re-checked against the upstream README on ${String(status.checkedAt).slice(0, 10)}.`;
}

const fmtK = (v) => `${v.toFixed(1)}k`;

export function benchAlt(bench) {
  const parts = bench.groups.map((g) => `${g.label} ${fmtK(g.off)} to ${fmtK(g.on)}`);
  return `${bench.title}. ${parts.join(", ")}.`;
}

export function renderFeedBlock({ rows, stats, bench, status, now, config }) {
  const date = new Date(now);
  const v = ymd(date).replaceAll("-", "");
  const stamp = `${ymd(date)} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  const heartAlt = `Public commit activity over the last ${config.weeks} weeks: ${stats.totalCommits} commits across ${stats.repoCount} repos.`;
  const lines = [];
  lines.push(`<div align="center">`, ``);
  lines.push(`<picture>`);
  lines.push(`  <source media="(prefers-color-scheme: dark)" srcset="assets/feed/heartbeat-dark.svg?v=${v}">`);
  lines.push(`  <img src="assets/feed/heartbeat-light.svg?v=${v}" width="880" alt="${escapeXml(heartAlt)}">`);
  lines.push(`</picture>`, ``);
  lines.push(
    `<sub>Public commits only, last ${config.weeks} weeks. Most of the interesting work lives in private repos, so this strip undercounts.</sub>`,
    ``,
    `</div>`,
    ``,
  );
  if (rows.length === 0) {
    lines.push(`Nothing pushed publicly in this window.`);
  } else {
    lines.push(`| Repo | Latest commit | Latest change |`, `|:--|:--|:--|`);
    for (const row of rows) {
      lines.push(`| [${escapeMarkdown(row.name)}](${row.url}) | ${row.relative} | ${row.headline} |`);
    }
  }
  lines.push(``, `<div align="center">`, ``);
  lines.push(`<picture>`);
  lines.push(`  <source media="(prefers-color-scheme: dark)" srcset="assets/feed/bench-dark.svg?v=${v}">`);
  lines.push(`  <img src="assets/feed/bench-light.svg?v=${v}" width="880" alt="${escapeXml(benchAlt(bench))}">`);
  lines.push(`</picture>`, ``);
  lines.push(`<sub>${benchStatusLine(status)}</sub>`, ``, `</div>`, ``);
  lines.push(
    `<sub>Refreshed ${stamp} UTC by a scheduled workflow. Source for every number on this page: public GitHub data and the repos linked above.</sub>`,
  );
  return lines.join("\n");
}

export function renderHeartbeatSvg(counts, theme, { weeks, totalCommits, repoCount }) {
  const days = counts.map((c) => (typeof c === "number" ? { count: c } : c));
  const n = days.length;
  const W = 880;
  const H = 132;
  const left = 40;
  const span = 800;
  const barW = 6;
  const base = 96;
  const step = n > 1 ? (span - barW) / (n - 1) : 0;
  const max = Math.max(0, ...days.map((d) => d.count));
  const caption = `${totalCommits} commits · ${repoCount} repos · last ${weeks} weeks`;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">`);
  out.push(`<title>${escapeXml(`Public push activity: ${caption}`)}</title>`);
  out.push(`<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="6" fill="${theme.paper}" stroke="${theme.rule}" stroke-width="1"/>`);
  out.push(`<text x="${left}" y="24" font-family="${escapeXml(MONO)}" font-size="11" fill="${theme.ink2}">${escapeXml(caption)}</text>`);
  out.push(`<line x1="${left}" y1="${base + 0.5}" x2="${left + span}" y2="${base + 0.5}" stroke="${theme.rule}" stroke-width="1"/>`);
  days.forEach((d, i) => {
    const x = num(left + i * step);
    if (max === 0 || d.count <= 0) {
      out.push(`<rect x="${x}" y="${base - 2}" width="${barW}" height="2" fill="${theme.rule2}"/>`);
      return;
    }
    const h = 4 + 52 * Math.sqrt(d.count / max);
    const opacity = i >= n - 7 ? "1" : "0.75";
    out.push(`<rect x="${x}" y="${num(base - h)}" width="${barW}" height="${num(h)}" rx="1" fill="${theme.accent}" opacity="${opacity}"/>`);
  });
  days.forEach((d, i) => {
    if (!d.date) return;
    const [, m, dd] = String(d.date).split("-");
    if (dd !== "01") return;
    out.push(`<text x="${num(left + i * step)}" y="114" font-family="${escapeXml(MONO)}" font-size="10.5" fill="${theme.ink3}">${MONTHS[Number(m) - 1]}</text>`);
  });
  out.push(`</svg>`);
  return out.join("\n") + "\n";
}

export function renderBenchSvg(bench, theme, { status } = {}) {
  const W = 880;
  const groups = bench.groups;
  const caveats = bench.caveats ?? [];
  const H = 96 + groups.length * 58 + (caveats.length + 1) * 18 + 40;
  const x0 = 210;
  const scale = 560 / 36;
  const cw = 7.2; // approx. glyph width of 12px mono, for placing notes
  const mono = escapeXml(MONO);
  const sans = escapeXml(SANS);
  const gridTop = 98;
  const gridBottom = 96 + groups.length * 58 - 8;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">`);
  out.push(`<title>${escapeXml(benchAlt(bench))}</title>`);
  out.push(`<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="6" fill="${theme.paper}" stroke="${theme.rule}" stroke-width="1"/>`);
  out.push(`<text x="40" y="34" font-family="${sans}" font-weight="600" font-size="17" fill="${theme.ink}">${escapeXml(bench.title)}</text>`);
  out.push(`<text x="40" y="54" font-family="${mono}" font-size="11.5" fill="${theme.ink3}">${escapeXml(bench.subtitle)}</text>`);
  // Legend, top right.
  const [sOff, sOn] = bench.series;
  out.push(`<rect x="700" y="18" width="12" height="12" fill="${theme.rule2}"/>`);
  out.push(`<text x="718" y="28" font-family="${sans}" font-size="12" fill="${theme.ink2}">${escapeXml(sOff.label)}</text>`);
  out.push(`<rect x="700" y="38" width="12" height="12" fill="${theme.accent}"/>`);
  out.push(`<text x="718" y="48" font-family="${sans}" font-size="12" fill="${theme.ink2}">${escapeXml(sOn.label)}</text>`);
  // Gridlines.
  for (const u of [0, 10, 20, 30]) {
    const x = num(x0 + u * scale);
    out.push(`<line x1="${x}" y1="${gridTop}" x2="${x}" y2="${gridBottom}" stroke="${theme.rule}" stroke-width="1"/>`);
    if (u > 0) {
      out.push(`<text x="${x}" y="92" text-anchor="middle" font-family="${mono}" font-size="10" fill="${theme.ink3}">${u}k</text>`);
    }
  }
  groups.forEach((g, i) => {
    const top = 100 + i * 58;
    out.push(`<text x="40" y="${top + 25}" font-family="${sans}" font-size="13" fill="${theme.ink2}">${escapeXml(g.label)}</text>`);
    const offW = g.off * scale;
    out.push(`<rect x="${x0}" y="${top}" width="${num(offW)}" height="18" fill="${theme.rule2}"/>`);
    const offLabel = `${fmtK(g.off)} off`;
    const offX = x0 + offW + 8;
    out.push(`<text x="${num(offX)}" y="${top + 13}" font-family="${mono}" font-size="12" fill="${theme.ink}">${offLabel}</text>`);
    if (g.offNote) {
      const noteX = offX + offLabel.length * cw + 10;
      out.push(`<text x="${num(noteX)}" y="${top + 13}" font-family="${mono}" font-size="10.5" fill="${theme.accent}">${escapeXml(g.offNote)}</text>`);
    }
    const onTop = top + 24;
    const onW = g.on * scale;
    out.push(`<rect x="${x0}" y="${onTop}" width="${num(onW)}" height="18" fill="${theme.accent}"/>`);
    let onEnd = x0 + onW;
    let onLabel = `${fmtK(g.on)} on`;
    if (Array.isArray(g.onRange)) {
      const [lo, hi] = g.onRange;
      const xl = x0 + lo * scale;
      const xh = x0 + hi * scale;
      const cy = onTop + 9;
      out.push(`<line x1="${num(xl)}" y1="${cy}" x2="${num(xh)}" y2="${cy}" stroke="${theme.ink}" stroke-width="1.5"/>`);
      out.push(`<line x1="${num(xl)}" y1="${cy - 5}" x2="${num(xl)}" y2="${cy + 5}" stroke="${theme.ink}" stroke-width="1.5"/>`);
      out.push(`<line x1="${num(xh)}" y1="${cy - 5}" x2="${num(xh)}" y2="${cy + 5}" stroke="${theme.ink}" stroke-width="1.5"/>`);
      onEnd = Math.max(onEnd, xh);
      onLabel = `${lo}–${hi}k on`;
    }
    out.push(`<text x="${num(onEnd + 8)}" y="${onTop + 13}" font-family="${mono}" font-size="12" fill="${theme.ink}">${escapeXml(onLabel)}</text>`);
  });
  let y = 100 + groups.length * 58 + 12;
  for (const c of caveats) {
    out.push(`<text x="40" y="${y}" font-family="${sans}" font-size="12" fill="${theme.ink3}">${escapeXml(`· ${c.text}`)}</text>`);
    y += 18;
  }
  out.push(`<text x="40" y="${y}" font-family="${sans}" font-size="12" fill="${theme.ink3}">${escapeXml(benchStatusLine(status))}</text>`);
  out.push(`</svg>`);
  return out.join("\n") + "\n";
}
