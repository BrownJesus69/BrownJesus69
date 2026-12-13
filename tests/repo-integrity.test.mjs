import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const svgs = walk(path.join(root, "assets")).filter((f) => f.endsWith(".svg"));

test("there are SVG assets to check", () => {
  assert.ok(svgs.length >= 20, `only ${svgs.length} svgs found`);
});

test("every SVG is safe to serve through GitHub's image proxy", () => {
  for (const file of svgs) {
    const text = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file);
    assert.match(text, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${rel}: must start with the svg element`);
    assert.ok(!/<script/i.test(text), `${rel}: script`);
    assert.ok(!/foreignObject/i.test(text), `${rel}: foreignObject`);
    assert.ok(!/@import/i.test(text), `${rel}: @import`);
    assert.ok(!/\son[a-z]+\s*=/i.test(text), `${rel}: inline event handler`);
    assert.ok(!/(href|src)\s*=\s*["'](?!#)/i.test(text), `${rel}: external reference`);
    const urls = text.match(/https?:\/\/[^\s"')]+/g) ?? [];
    assert.deepEqual(urls, ["http://www.w3.org/2000/svg"], `${rel}: unexpected URLs ${urls}`);
    assert.ok(/<title[ >]/.test(text), `${rel}: missing <title>`);
    assert.ok(Buffer.byteLength(text) < 400_000, `${rel}: larger than 400 KB`);
  }
});

test("every relative image the README references exists", () => {
  const refs = [...readme.matchAll(/(?:src|srcset)="(?!https?:)([^"]+)"/g)].map((m) => m[1].split("?")[0]);
  assert.ok(refs.length > 10, "README should reference many images");
  for (const ref of refs) assert.ok(fs.existsSync(path.join(root, ref)), `missing image: ${ref}`);
});

test("each generated README region appears exactly once", () => {
  for (const name of ["SWITCH", "CASES", "CHESS", "FEED"]) {
    for (const edge of ["START", "END"]) {
      const marker = `<!--${name}:${edge}-->`;
      assert.equal(readme.split(marker).length - 1, 1, `${marker} should appear exactly once`);
    }
  }
});

test("README links never point at repos that are not public", () => {
  const profile = JSON.parse(fs.readFileSync(path.join(root, "data/profile.json"), "utf8"));
  for (const c of profile.cases.filter((x) => x.visibility !== "public")) {
    assert.ok(!readme.includes(`github.com/BrownJesus69/${c.repo}`), `README links to non-public repo ${c.repo}`);
  }
});

test("hero respects reduced motion", () => {
  const hero = fs.readFileSync(path.join(root, "assets/hero-light.svg"), "utf8");
  assert.match(hero, /prefers-reduced-motion: reduce/);
});
