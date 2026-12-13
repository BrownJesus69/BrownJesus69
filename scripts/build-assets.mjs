// Builds the hand-designed SVGs: hero banner, role switchboard tiles, case-file
// cards. Chess board and live telemetry are produced by Actions, not here.
// Usage: node scripts/build-assets.mjs        (needs fonts/JetBrainsMono-*.ttf)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { THEMES } from "../lib/theme.mjs";
import { replaceRegion } from "../lib/region.mjs";
import { loadFont, textPath, measure, wrap, esc } from "../lib/text.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fontDir = process.env.FONT_DIR || path.join(root, "fonts");
const FONT = {
  bold: loadFont(path.join(fontDir, "JetBrainsMono-Bold.ttf")),
  med: loadFont(path.join(fontDir, "JetBrainsMono-Medium.ttf")),
  reg: loadFont(path.join(fontDir, "JetBrainsMono-Regular.ttf")),
};
const profile = JSON.parse(fs.readFileSync(path.join(root, "data/profile.json"), "utf8"));

const write = (rel, text) => {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text.endsWith("\n") ? text : text + "\n");
};
const pct = (t, loop) => +(((t / loop) * 100).toFixed(3));

/* ───────────────────────── HERO ───────────────────────── */
function hero(th) {
  const W = 1200, H = 380, LOOP = 16;
  const panel = { x: 640, y: 44, w: 508, h: 296 };
  const lineX = panel.x + 24;
  const css = [];
  const body = [];

  // static sheet: grid, frame ticks
  body.push(`<rect width="${W}" height="${H}" fill="${th.paper}"/>`);
  body.push(`<rect width="${W}" height="${H}" fill="url(#gm)"/>`);
  body.push(`<rect width="${W}" height="${H}" fill="url(#gM)"/>`);

  // scan sweep
  body.push(`<g class="sweep"><rect x="-140" y="0" width="140" height="${H}" fill="url(#sw)"/><rect x="-2" y="0" width="2" height="${H}" fill="${th.accent}" opacity=".55"/></g>`);

  // registration marks
  const m = 22, L = 16;
  const mark = (x, y, dx, dy) => `<path d="M${x} ${y + dy * L}V${y}H${x + dx * L}" fill="none" stroke="${th.accent}" stroke-width="1.6"/>`;
  body.push(mark(m, m, 1, 1), mark(W - m, m, -1, 1), mark(m, H - m, 1, -1), mark(W - m, H - m, -1, -1));

  // left block
  const kicker = textPath(FONT.reg, "AB-001 · PROFILE SHEET · REV 2026.12", 56, 76, 13.5, { fill: th.ink3, track: 1.6 });
  body.push(kicker.markup);
  body.push(textPath(FONT.bold, "Aditya", 50, 186, 112, { fill: th.ink }).markup);
  body.push(textPath(FONT.bold, "Bidappa", 50, 290, 112, { fill: th.accent }).markup);
  body.push(textPath(FONT.bold, "M V", 50 + 7 * 67.2 + 16, 290, 44, { fill: th.ink2 }).markup);

  // role cycle (4 roles x 4s)
  const roles = ["cybersecurity researcher", "full-stack security builder", "zero-trust systems", "ML for defensive security"];
  const prompt = textPath(FONT.med, ">", 56, 342, 24, { fill: th.accent });
  body.push(prompt.markup);
  roles.forEach((r, i) => {
    body.push(`<g class="rl rl${i}">${textPath(FONT.med, r, 84, 342, 24, { fill: th.ink2 }).markup}</g>`);
    const s = i * 25, e = (i + 1) * 25;
    const fade = 0.9;
    const frames = i === 0
      ? `0%,${e - fade}%{opacity:1}${e}%,100%{opacity:0}`
      : i === roles.length - 1
        ? `0%,${s - fade}%{opacity:0}${s}%,${100 - fade}%{opacity:1}100%{opacity:0}`
        : `0%,${s - fade}%{opacity:0}${s}%,${e - fade}%{opacity:1}${e}%,100%{opacity:0}`;
    css.push(`@keyframes rl${i}{${frames}}.rl${i}{animation:rl${i} ${LOOP}s linear infinite}`);
  });

  // terminal panel
  body.push(`<rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" rx="6" fill="${th.paper2}" stroke="${th.rule2}" stroke-width="1.2"/>`);
  body.push(`<path d="M${panel.x} ${panel.y + 32}H${panel.x + panel.w}" stroke="${th.rule2}" stroke-width="1"/>`);
  body.push(textPath(FONT.reg, "bidappa@dsu:~", panel.x + 20, panel.y + 21, 12.5, { fill: th.ink3, track: 0.4 }).markup);
  body.push(`<circle cx="${panel.x + panel.w - 24}" cy="${panel.y + 16}" r="4" fill="${th.green}"/>`);

  const T = [
    { cmd: "whoami", t: 0.7, cps: 14 },
    { out: "aditya bidappa · cybersecurity, third year", t: 1.7, cps: 48 },
    { cmd: "cat now.txt", t: 3.1, cps: 14 },
    { out: "ai-factory intern @ DSU · club president", t: 4.4, cps: 48 },
    { cmd: "./work --honest", t: 5.8, cps: 14 },
    { out: "numbers first. caveats attached.", t: 7.5, cps: 48 },
    { cmd: "", t: 8.9, cps: 14 },
  ];
  const size = 17, adv = 0.6 * size, step = 35, y0 = panel.y + 74;
  const term = [];
  T.forEach((ln, i) => {
    const y = y0 + i * step;
    const isCmd = "cmd" in ln;
    const px = lineX;
    const text = isCmd ? ln.cmd : ln.out;
    const textX = isCmd ? px + 2 * adv : px;
    if (isCmd) term.push(textPath(FONT.med, "$", px, y, size, { fill: th.green }).markup);
    if (!text) return;
    const w = text.length * adv;
    term.push(`<g>${textPath(FONT.med, text, textX, y, size, { fill: isCmd ? th.ink : th.ink2 }).markup}</g>`);
    const dur = text.length / ln.cps;
    const p0 = pct(ln.t, LOOP), p1 = pct(ln.t + dur, LOOP);
    term.push(`<rect class="cv cv${i}" x="${textX - 1}" y="${y - 21}" width="${w + 6}" height="28" fill="${th.paper2}"/>`);
    css.push(`@keyframes ty${i}{0%{transform:translateX(0)}${p0}%{transform:translateX(0);animation-timing-function:steps(${text.length},end)}${p1}%{transform:translateX(${(w + 6).toFixed(1)}px)}99.4%{transform:translateX(${(w + 6).toFixed(1)}px)}100%{transform:translateX(0)}}.cv${i}{animation:ty${i} ${LOOP}s linear infinite}`);
  });
  // blinking cursor on the last prompt line
  const cy = y0 + (T.length - 1) * step;
  term.push(`<g class="cshow"><rect class="blink" x="${lineX + 2 * adv}" y="${cy - 17}" width="${adv}" height="21" fill="${th.accent}"/></g>`);
  css.push(`@keyframes cshow{0%,${pct(T[6].t, LOOP)}%{opacity:0}${pct(T[6].t + 0.1, LOOP)}%,100%{opacity:1}}.cshow{animation:cshow ${LOOP}s linear infinite}`);
  css.push(`@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}.blink{animation:blink 1s steps(1,end) infinite}`);
  css.push(`@keyframes grp{0%{opacity:0}2%{opacity:1}95%{opacity:1}98%{opacity:0}100%{opacity:0}}.grp{animation:grp ${LOOP}s linear infinite}`);
  body.push(`<g clip-path="url(#term)"><g class="grp">${term.join("")}</g></g>`);

  // coordinates / sheet note
  body.push(textPath(FONT.reg, "12.97°N 77.59°E · BENGALURU", 1148, 364, 12, { fill: th.ink3, track: 1, anchor: "end" }).markup);

  const style = `
.sweep{transform:translateX(-200px);animation:sweep 9s linear infinite}
@keyframes sweep{0%{transform:translateX(-200px)}100%{transform:translateX(1400px)}}
.cv{transform:translateX(900px)}
.rl{opacity:0}.rl0{opacity:1}
${css.join("\n")}
@media (prefers-reduced-motion: reduce){
  .sweep{display:none}
  .grp,.cshow,.blink,.rl,.cv{animation:none!important}
  .cv{transform:translateX(900px)!important}
  .rl{opacity:0!important}.rl0{opacity:1!important}
}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Aditya Bidappa M V, cybersecurity researcher</title>
<desc id="d">Animated drafting-sheet banner. A terminal types: whoami, cat now.txt, ./work --honest. Role cycles through cybersecurity researcher, full-stack security builder, zero-trust systems, ML for defensive security.</desc>
<defs>
<pattern id="gm" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="${th.rule}" stroke-width=".6" opacity=".6"/></pattern>
<pattern id="gM" width="120" height="120" patternUnits="userSpaceOnUse"><path d="M120 0H0V120" fill="none" stroke="${th.rule2}" stroke-width=".9" opacity=".45"/></pattern>
<linearGradient id="sw" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${th.accent}" stop-opacity="0"/><stop offset="1" stop-color="${th.accent}" stop-opacity=".22"/></linearGradient>
<clipPath id="frame"><rect width="${W}" height="${H}" rx="10"/></clipPath>
<clipPath id="term"><rect x="${panel.x + 2}" y="${panel.y + 34}" width="${panel.w - 4}" height="${panel.h - 36}"/></clipPath>
<style>${style}</style>
</defs>
<g clip-path="url(#frame)">
${body.join("\n")}
</g>
<rect x=".6" y=".6" width="${W - 1.2}" height="${H - 1.2}" rx="10" fill="none" stroke="${th.rule2}" stroke-width="1.2"/>
</svg>`;
}

/* ─────────────────── ROLE SWITCHBOARD TILES ─────────────────── */
function roleTile(th, role) {
  const W = 288, H = 156, pad = 18;
  const lines = wrap(role.blurb, 31);
  if (lines.length > 3) throw new Error(`role ${role.id}: blurb needs ${lines.length} lines (max 3)`);
  if (measure(FONT.bold, role.title, 18) > W - 2 * pad) throw new Error(`role ${role.id}: title too wide`);
  const out = [];
  out.push(`<rect x=".6" y=".6" width="${W - 1.2}" height="${H - 1.2}" rx="6" fill="${th.paper}" stroke="${th.rule2}" stroke-width="1.2"/>`);
  out.push(textPath(FONT.reg, `?role=${role.id}`, pad, 28, 11, { fill: th.ink3 }).markup);
  out.push(textPath(FONT.med, "open →", W - pad, H - 16, 12, { fill: th.accent, anchor: "end" }).markup);
  out.push(textPath(FONT.bold, role.title, pad, 62, 18, { fill: th.ink }).markup);
  lines.forEach((l, i) => out.push(textPath(FONT.reg, l, pad, 88 + i * 18, 12.5, { fill: th.ink2 }).markup));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(role.title)}: ${esc(role.blurb)}">
<title>${esc(role.title)}</title>
${out.join("\n")}
</svg>`;
}

/* ───────────────────── CASE-FILE CARDS ───────────────────── */
function caseCard(th, c) {
  const W = 436, H = 236, pad = 20;
  const tag = lines => lines;
  const taglines = wrap(c.tagline, 54);
  if (taglines.length > 2) throw new Error(`case ${c.id}: tagline needs ${taglines.length} lines`);
  const cav = wrap(c.caveat, 56);
  if (cav.length > 2) throw new Error(`case ${c.id}: caveat needs ${cav.length} lines`);
  for (const [, label] of c.stats) if (label.length > 17) throw new Error(`case ${c.id}: stat label "${label}" > 17 chars`);

  const chipText = { public: "public", opening: "opening soon", private: "private" }[c.visibility];
  const chipColor = { public: th.green, opening: th.accent, private: th.ink3 }[c.visibility];
  const chipW = measure(FONT.med, chipText, 11) + 18;

  const out = [];
  out.push(`<rect x=".6" y=".6" width="${W - 1.2}" height="${H - 1.2}" rx="6" fill="${th.paper}" stroke="${th.rule2}" stroke-width="1.2"/>`);
  out.push(`<path d="M0.6 40H${W - 0.6}" stroke="${th.rule}" stroke-width="1"/>`);
  out.push(textPath(FONT.reg, c.repo, pad, 26, 11.5, { fill: th.ink3 }).markup);
  out.push(`<rect x="${W - pad - chipW}" y="12" width="${chipW}" height="20" rx="10" fill="none" stroke="${chipColor}" stroke-width="1.2"/>`);
  out.push(textPath(FONT.med, chipText, W - pad - chipW / 2, 26, 11, { fill: chipColor, anchor: "middle" }).markup);
  out.push(textPath(FONT.bold, c.title, pad, 72, 23, { fill: th.ink }).markup);
  taglines.forEach((l, i) => out.push(textPath(FONT.reg, l, pad, 96 + i * 17, 12.5, { fill: th.ink2 }).markup));

  const gap = 8, bw = (W - 2 * pad - 2 * gap) / 3, by = 130, bh = 56;
  c.stats.forEach(([num, label], i) => {
    const bx = pad + i * (bw + gap);
    out.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="${th.paper2}"/>`);
    out.push(textPath(FONT.bold, num, bx + 10, by + 27, 21, { fill: th.ink }).markup);
    out.push(textPath(FONT.reg, label, bx + 10, by + 45, 10.5, { fill: th.ink3 }).markup);
  });

  const cy = 206;
  out.push(textPath(FONT.bold, "!", pad, cy, 11.5, { fill: th.accent }).markup);
  cav.forEach((l, i) => out.push(textPath(FONT.reg, l, pad + 14, cy + i * 15, 11, { fill: th.ink2 }).markup));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(c.title)}: ${esc(c.tagline)} ${c.stats.map(([n, l]) => n + " " + l).join(", ")}. Caveat: ${esc(c.caveat)}">
<title>${esc(c.title)}</title>
${out.join("\n")}
</svg>`;
}

/* ───────────────────── README REGIONS ───────────────────── */
const SITE = "https://adityabidappa.netlify.app/";
const OWNER = "BrownJesus69";

const picture = (rel, name, width, alt) =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${rel}/${name}-dark.svg"><img src="assets/${rel}/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;

function renderSwitch() {
  const tiles = profile.roles.map((r) =>
    `<a href="${SITE}?role=${r.id}">${picture("roles", r.id, 280, `${r.title}. ${r.blurb} Opens the résumé tailored for this role.`)}</a>`);
  return `<p align="center">\n${tiles.join("\n")}\n</p>`;
}

function renderCases() {
  const cards = profile.cases.map((c) => {
    const img = picture("cases", c.id, 424, `${c.title}: ${c.tagline} ${c.stats.map(([n, l]) => `${n} ${l}`).join(", ")}. Caveat: ${c.caveat}`);
    return c.visibility === "public" ? `<a href="https://github.com/${OWNER}/${c.repo}">${img}</a>` : img;
  });
  return `<p align="center">\n${cards.join("\n")}\n</p>`;
}

/* ───────────────────────── RUN ───────────────────────── */
for (const th of Object.values(THEMES)) {
  write(`assets/hero-${th.name}.svg`, hero(th));
  for (const r of profile.roles) write(`assets/roles/${r.id}-${th.name}.svg`, roleTile(th, r));
  for (const c of profile.cases) write(`assets/cases/${c.id}-${th.name}.svg`, caseCard(th, c));
}
const readmePath = path.join(root, "README.md");
let readme = fs.readFileSync(readmePath, "utf8");
readme = replaceRegion(readme, "SWITCH", renderSwitch());
readme = replaceRegion(readme, "CASES", renderCases());
fs.writeFileSync(readmePath, readme);
console.log("built hero, %d role tiles, %d case cards x 2 themes; README regions SWITCH + CASES updated", profile.roles.length, profile.cases.length);
