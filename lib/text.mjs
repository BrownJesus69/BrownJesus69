// Text -> SVG outlines. SVG loaded through <img> cannot fetch web fonts, so
// every headline is converted to vector paths at build time with opentype.js.
// The look is then identical on every device, and the files need no font.

import fs from "node:fs";
import * as opentypeNs from "opentype.js";

const opentype = opentypeNs.default ?? opentypeNs;

export function loadFont(file) {
  const b = fs.readFileSync(file);
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

export function measure(font, str, size, track = 0) {
  let w = 0;
  for (const ch of str) w += font.getAdvanceWidth(ch, size) + track;
  return w - (str.length ? track : 0);
}

/** Returns { markup, width }. anchor: start | middle | end. */
export function textPath(font, str, x, y, size, { fill, track = 0, anchor = "start", opacity } = {}) {
  const width = measure(font, str, size, track);
  const sx = anchor === "middle" ? x - width / 2 : anchor === "end" ? x - width : x;
  let d = "";
  if (!track) {
    d = font.getPath(str, sx, y, size).toPathData(1);
  } else {
    let cx = sx;
    for (const ch of str) {
      d += font.getPath(ch, cx, y, size).toPathData(1);
      cx += font.getAdvanceWidth(ch, size) + track;
    }
  }
  const op = opacity == null ? "" : ` opacity="${opacity}"`;
  return { markup: `<path d="${d}" fill="${fill}"${op}/>`, width };
}

/** Greedy word wrap by character count (monospace friendly). */
export function wrap(str, max) {
  const words = str.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= max) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
