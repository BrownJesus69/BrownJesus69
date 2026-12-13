// Original, hand-drawn geometric chess pieces (no third-party artwork, no
// licence to carry). Each piece is a list of SVG shapes inside a 100x100 box.
// Drawn as technical outlines to match the blueprint look.

const BASE = "M24 86 H76 V78 H24 Z";

const SHAPES = {
  p: [
    ["circle", { cx: 50, cy: 28, r: 11 }],
    ["path", { d: "M41 40 H59 L57 48 Q70 56 72 74 H78 V84 H22 V74 H28 Q30 56 43 48 Z" }],
  ],
  r: [
    ["path", { d: "M26 84 V74 H32 V46 H27 V28 H38 V35 H44 V28 H56 V35 H62 V28 H73 V46 H68 V74 H74 V84 Z" }],
  ],
  n: [
    ["path", { d: "M28 84 V76 C28 60 36 50 44 42 C38 42 33 46 28 52 L22 46 C28 34 38 24 50 21 L54 13 L60 21 C74 25 78 46 72 62 L70 76 V84 Z" }],
    ["circle", { cx: 58, cy: 33, r: 2.4, solid: true }],
  ],
  b: [
    ["circle", { cx: 50, cy: 13, r: 5 }],
    ["path", { d: "M50 21 C67 33 69 50 60 61 H66 V69 H60 L62 77 H72 V84 H28 V77 H38 L40 69 H34 V61 H40 C31 50 33 33 50 21 Z" }],
    ["path", { d: "M50 33 V49 M43 41 H57", line: true }],
  ],
  q: [
    ["path", { d: "M24 70 L16 36 L33 52 L38 28 L50 48 L62 28 L67 52 L84 36 L76 70 Z" }],
    ["path", { d: "M24 70 H76 V78 H24 Z" }],
    ["path", { d: "M20 78 H80 V86 H20 Z" }],
    ["circle", { cx: 16, cy: 32, r: 4 }],
    ["circle", { cx: 38, cy: 24, r: 4 }],
    ["circle", { cx: 62, cy: 24, r: 4 }],
    ["circle", { cx: 84, cy: 32, r: 4 }],
  ],
  k: [
    ["path", { d: "M46 8 H54 V14 H60 V21 H54 V27 H46 V21 H40 V14 H46 Z" }],
    ["path", { d: "M50 29 C70 31 75 51 66 62 L72 72 H28 L34 62 C25 51 30 31 50 29 Z" }],
    ["path", { d: "M22 72 H78 V84 H22 Z" }],
  ],
};

export const PIECE_LETTERS = Object.keys(SHAPES);

const attr = (o) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(" ");

/** SVG <g> for one piece. letter: p n b r q k. color: 'w' | 'b'. (x,y) top-left, size in px. */
export function pieceSvg(letter, color, x, y, size, theme) {
  const shapes = SHAPES[letter];
  if (!shapes) throw new Error(`unknown piece ${letter}`);
  const fill = color === "w" ? theme.pieceWhiteFill : theme.pieceBlackFill;
  const stroke = color === "w" ? theme.pieceWhiteStroke : theme.pieceBlackStroke;
  const k = size / 100;
  const parts = shapes.map(([tag, a]) => {
    const { solid, line, ...rest } = a;
    if (line) return `<${tag} ${attr(rest)} fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>`;
    if (solid) return `<${tag} ${attr(rest)} fill="${stroke}"/>`;
    return `<${tag} ${attr(rest)} fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
  });
  return `<g transform="translate(${x} ${y}) scale(${k})">${parts.join("")}</g>`;
}
