// The quick view's order (owner, 2026-12-28): eBay's listing, the price history, then the price rows; the cheapest price beside the name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");

test("the quick view: eBay first, then the price history, then the rows", () => {
  const s = read("components/QuickView.tsx");
  const at = ["<EbayQuickTile", "<PriceChart", "<PinnedMarketplaces"].map((x) => s.indexOf(x));
  assert.ok(at.every((n) => n > 0) && at[0] < at[1] && at[1] < at[2], at.join());
  assert.ok(s.indexOf("<CheapestLine") > 0 && s.indexOf("<CheapestLine") < s.indexOf("<Prices"));
});

test("the eBay block is a labelled, sponsored link, and claims a price only from a listing", () => {
  const s = read("components/EbayListingRow.tsx");
  const tile = s.slice(s.indexOf("export function EbayQuickTile"));
  assert.match(tile, /Ad · live listing/);
  assert.equal((tile.match(/rel=\{SPONSORED_REL\}/g) ?? []).length, 2);
  assert.match(tile, /\{listing \? \(\s+<>[\s\S]*money\(listing\.price\)/);
  assert.doesNotMatch(tile, /amazon/i);
});
