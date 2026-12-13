import { test } from "node:test";
import assert from "node:assert/strict";
import { replaceRegion, extractRegion } from "../lib/region.mjs";

const doc = "intro\n<!--X:START-->\nold\n<!--X:END-->\noutro\n";

test("replaceRegion swaps only the region body", () => {
  const out = replaceRegion(doc, "X", "new\nlines\n");
  assert.equal(out, "intro\n<!--X:START-->\nnew\nlines\n<!--X:END-->\noutro\n");
  assert.equal(extractRegion(out, "X"), "new\nlines");
});

test("replaceRegion is idempotent", () => {
  const once = replaceRegion(doc, "X", "same");
  assert.equal(replaceRegion(once, "X", "same"), once);
});

test("missing, duplicated or reversed markers throw", () => {
  assert.throws(() => replaceRegion("nothing", "X", "a"), /marker missing/);
  assert.throws(() => replaceRegion(doc + doc, "X", "a"), /duplicated/);
  assert.throws(() => replaceRegion("<!--X:END-->\n<!--X:START-->", "X", "a"), /END before START|marker/);
});

test("other regions are untouched", () => {
  const two = "<!--A:START-->\n1\n<!--A:END-->\n<!--B:START-->\n2\n<!--B:END-->";
  const out = replaceRegion(two, "A", "9");
  assert.equal(extractRegion(out, "B"), "2");
});
