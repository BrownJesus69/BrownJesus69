// Shared design tokens for every generated SVG. Mirrors the résumé site's
// "blueprint" palette (ink-blue paper, rust accent) with a dark counterpart.
// One source of truth: hero, cards, chart and chess board all import this.

export const THEMES = {
  light: {
    name: "light",
    paper: "#e9eff5",      // panel fill
    paper2: "#dbe4ee",     // light chess squares, inset panels
    paper3: "#c3d1df",     // dark chess squares
    ink: "#0c1a2b",        // primary text / strokes
    ink2: "#2f4459",
    ink3: "#587089",       // tertiary text (>= 4.5:1 on paper)
    rule: "#b6c6d7",       // hairlines
    rule2: "#91a7be",
    accent: "#b23c08",     // rust, tuned for >= 4.5:1 on paper
    accentSoft: "#f3d9cb",
    green: "#1c6b3e",
    pieceWhiteFill: "#ffffff",
    pieceWhiteStroke: "#0c1a2b",
    pieceBlackFill: "#0c1a2b",
    pieceBlackStroke: "#0c1a2b",
    lastMove: "rgba(178,60,8,0.28)",
  },
  dark: {
    name: "dark",
    paper: "#0e1d30",
    paper2: "#17304a",
    paper3: "#10243a",
    ink: "#e6eef7",
    ink2: "#b7c7d9",
    ink3: "#8aa2bb",
    rule: "#24405c",
    rule2: "#38597a",
    accent: "#ff8a4c",
    accentSoft: "#3a2a22",
    green: "#5fd08f",
    pieceWhiteFill: "#e6eef7",
    pieceWhiteStroke: "#0e1d30",
    pieceBlackFill: "#06101c",
    pieceBlackStroke: "#9fb6cd",
    lastMove: "rgba(255,138,76,0.30)",
  },
};

// SVG-as-<img> cannot load web fonts, so text must use system fonts, or be
// converted to outlines at build time (the hero does that). This stack is for
// small live text such as chart labels.
export const MONO = "ui-monospace, SFMono-Regular, 'Cascadia Mono', Menlo, Consolas, 'Liberation Mono', monospace";
export const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export const REPO = { owner: "BrownJesus69", name: "BrownJesus69" };
