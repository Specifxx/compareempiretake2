// The gutter ad cards (owner, 2026-12-06): fixed beside the page from 1600px, Amazon left and eBay right (no Amazon price), every
// link sponsored, a tiny "Ad" line, never in the phone dock.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p: string) => fs.readFileSync(p, "utf8");

test("side rails: fixed in the gutters from 1600px, sponsored, no Amazon price", () => {
  const src = read("src/components/SideRails.tsx");
  assert.match(src, /^"use client";/);
  assert.match(src, /min-\[1600px\]:block/);
  assert.match(src, /fixed top-32/);
  assert.match(src, /rel="sponsored nofollow noopener"/);
  assert.match(src, /Ad · /);
  assert.match(src, /side-\$\{kind\}/, "click tag reads side-");
  assert.doesNotMatch(src.replace(/^\/\/.*$/gm, ""), /Sponsored/);
  assert.match(read("src/app/layout.tsx"), /<SideRails \/>/);
  assert.doesNotMatch(read("src/components/PhoneDock.tsx"), /SideRails/);
});
