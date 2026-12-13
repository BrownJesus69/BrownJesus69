import { Chess } from "chess.js";
import { MONO } from "../../lib/theme.mjs";
import { pieceSvg } from "../../lib/pieces.mjs";

export function renderBoardSvg(state, theme) {
  const chess = new Chess(state.fen);
  const side = chess.turn() === "w" ? "White" : "Black";
  const title = `Chess game ${state.gameNumber}, move ${state.fen.split(" ")[5]}. ${side} to move.`;
  const parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" role="img">',
    `  <title>${title}</title>`,
    `  <rect width="480" height="480" rx="6" fill="${theme.paper}"/>`,
  ];
  const board = chess.board();
  for (let row = 0; row < 8; row += 1) {
    for (let file = 0; file < 8; file += 1) {
      const x = 32 + file * 52;
      const y = 32 + row * 52;
      const square = String.fromCharCode(97 + file) + (8 - row);
      parts.push(`  <rect x="${x}" y="${y}" width="52" height="52" fill="${(row + file) % 2 ? theme.paper3 : theme.paper2}" stroke="${theme.rule}" stroke-width="1"/>`);
      if (state.lastMove && [state.lastMove.from, state.lastMove.to].includes(square)) parts.push(`  <rect x="${x}" y="${y}" width="52" height="52" fill="${theme.lastMove}"/>`);
      const piece = board[row][file];
      if (piece) {
        parts.push(`  ${pieceSvg(piece.type, piece.color, x + 4, y + 4, 44, theme)}`);
        if (piece.type === "k" && piece.color === chess.turn() && chess.inCheck()) parts.push(`  <rect x="${x + 1}" y="${y + 1}" width="50" height="50" fill="none" stroke="${theme.accent}" stroke-width="2"/>`);
      }
    }
  }
  parts.push(`  <rect x="32" y="32" width="416" height="416" fill="none" stroke="${theme.rule2}" stroke-width="1.5"/>`);
  for (let i = 0; i < 8; i += 1) {
    const centre = 58 + 52 * i;
    for (const y of [20, 466]) parts.push(`  <text x="${centre}" y="${y}" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${theme.ink3}">${String.fromCharCode(97 + i)}</text>`);
    for (const x of [16, 464]) parts.push(`  <text x="${x}" y="${centre + 4}" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${theme.ink3}">${8 - i}</text>`);
  }
  parts.push("</svg>");
  return parts.join("\n") + "\n";
}
