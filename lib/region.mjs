// README region helpers. Generated sections live between marker comments:
//   <!--NAME:START--> ... <!--NAME:END-->
// Everything outside the markers is hand-written and must never be touched.

const marker = (name, edge) => `<!--${name}:${edge}-->`;

export function replaceRegion(text, name, content) {
  const start = marker(name, "START");
  const end = marker(name, "END");
  const first = text.indexOf(start);
  const last = text.indexOf(end);
  if (first === -1 || last === -1) throw new Error(`region ${name}: marker missing`);
  if (text.indexOf(start, first + 1) !== -1 || text.indexOf(end, last + 1) !== -1) {
    throw new Error(`region ${name}: marker duplicated`);
  }
  if (last < first) throw new Error(`region ${name}: END before START`);
  const body = String(content).replace(/^\n+|\n+$/g, "");
  return text.slice(0, first + start.length) + "\n" + body + "\n" + text.slice(last);
}

export function extractRegion(text, name) {
  const start = marker(name, "START");
  const end = marker(name, "END");
  const first = text.indexOf(start);
  const last = text.indexOf(end);
  if (first === -1 || last === -1 || last < first) throw new Error(`region ${name}: marker missing`);
  return text.slice(first + start.length, last).replace(/^\n+|\n+$/g, "");
}
