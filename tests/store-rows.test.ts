// What a shopper can buy today and for how much (lib/store-rows.ts; DECISIONS.md, 2026-12-22 "The home and sale pages open with a
// price, a store and a day").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { backedOffer, firstBacked, lowestBuyable, storeRows } from "../src/lib/store-rows";
import type { Offer } from "../src/lib/types";

const o = (retailer: string, price: number, extra: Partial<Offer> = {}) => ({ retailer, price, inStock: true, kind: "outright", ...extra }) as Offer;
const option = (label: string, offers: Offer[]) => ({ id: label, label, storageGb: 0, offers, bestPrice: Math.min(...(offers.some((x) => x.inStock) ? offers.filter((x) => x.inStock) : offers).map((x) => x.price)) });

test("one row per store: in stock, bought outright, cheapest first", () => {
  const rows = storeRows([o("b", 900), o("a", 850), o("a", 800), o("c", 700, { inStock: false }), o("d", 20, { kind: "plan" })]);
  assert.deepEqual(rows.map((r) => [r.retailer, r.price]), [["a", 800], ["b", 900]]);
});

test("a price a page opens with has a second store within a fifth of it", () => {
  assert.equal(backedOffer([o("a", 1000), o("b", 1200)])?.price, 1000);
  assert.equal(backedOffer([o("a", 1000), o("b", 1201)]), undefined, "a lone low price may be a misread listing");
  assert.equal(backedOffer([o("a", 1000), o("a", 1010)]), undefined, "one store twice is one store");
  assert.equal(backedOffer([o("a", 900, { preorder: true }), o("b", 1000), o("c", 1100)])?.price, 1000, "a pre-order is not a price to buy at today");
});

test("the first product named is the first whose own lowest price is backed up", () => {
  const lone = { name: "lone", variants: [option("256GB", [o("a", 500)]), option("512GB", [o("a", 900), o("b", 950)])], bestPrice: 500 };
  const good = { name: "good", variants: [option("256GB", [o("a", 700), o("b", 710)])], bestPrice: 700 };
  const hit = firstBacked([lone, good]);
  assert.deepEqual([hit?.product.name, hit?.option, hit?.offer.price], ["good", "256GB", 700]);
  assert.equal(firstBacked([lone]), undefined);
});

test("a product's price is one a shopper can pay: a sold-out option never sets it while another is in stock", () => {
  const out = option("128GB", [o("a", 889.99, { inStock: false })]);
  const live = option("256GB", [o("b", 999)]);
  assert.equal(lowestBuyable([out, live]), 999);
  assert.equal(lowestBuyable([out]), 889.99, "all sold out: the last price, as before");
  assert.equal(lowestBuyable([live, option("512GB", [o("b", 30, { kind: "plan" })])]), 999, "a monthly plan is not a price");
  assert.match(readFileSync("scripts/build-catalog.ts", "utf8"), /bestPrice: lowestBuyable\(variants\),/);
});
