// The line under the heading says the price's country, day and checker (DECISIONS.md, 2026-12-22 "The price line says where, when
// and who checked"): an AI answer often has only the page's title and its first 200 or so characters to go on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { categoryLine, priceLabel, readDay, topDealLine } from "../src/lib/price-label";

const read = (p: string) => readFileSync(p, "utf8");
const at = "2026-12-22T01:41:18.755Z";

test("the day is the country's own, in its own wording", () => {
  assert.equal(readDay(at, "au"), "22 December 2026");
  assert.equal(readDay(at, "us"), "December 21, 2026", "still the 21st in New York");
  assert.equal(readDay(at, "uk"), "22 December 2026");
  assert.equal(readDay(undefined, "au"), "");
  assert.equal(readDay("not a date", "au"), "");
});

test("the product line: country, day, option, our name and the stores", () => {
  assert.equal(
    priceLabel({ region: "au", readAt: at, variant: "256GB", stores: 8, inStock: true }),
    "Lowest price in Australia on 22 December 2026 · 256GB · Compare Empire checked 8 stores",
  );
  assert.equal(priceLabel({ region: "us", readAt: at, variant: "", stores: 1, inStock: true }), "Lowest price in the US on December 21, 2026 · Compare Empire checked 1 store");
  assert.equal(priceLabel({ region: "uk", stores: 3, inStock: true }), "Lowest price in the UK · Compare Empire checked 3 stores", "no read time, no date");
});

test("nothing in stock says so, and never calls the figure the lowest price", () => {
  const l = priceLabel({ region: "sg", readAt: at, stores: 2, inStock: false });
  assert.equal(l, "Lowest listed price in Singapore on 22 December 2026 · Compare Empire checked 2 stores, none in stock");
  assert.equal(priceLabel({ region: "au", readAt: at, stores: 0, inStock: false }), "Lowest listed price in Australia on 22 December 2026", "plans only: no store count to claim");
});

test("the category line keeps the counts and adds the cheapest, the day and our name", () => {
  assert.equal(
    categoryLine({ region: "au", products: 1520, stores: 7, from: "$618", readAt: at }),
    "1,520 products across 7 Australian stores, from $618 (Compare Empire, checked 22 December 2026).",
  );
  assert.equal(categoryLine({ region: "uk", products: 1, stores: 1, from: null }), "1 product across 1 UK store (Compare Empire).");
});

test("the deals line is the page's first card in words", () => {
  assert.equal(
    topDealLine({ region: "au", readAt: at, product: "Gigabyte GeForce RTX 5080", price: "$3,599", store: "Mwave", why: "Down $400 this week" }),
    "Top deal in Australia on 22 December 2026: Gigabyte GeForce RTX 5080, $3,599 at Mwave, down $400 this week.",
  );
  assert.match(topDealLine({ region: "au", product: "X", price: "$1", store: "Y", why: "$20 below the typical store price" }), /, \$20 below the typical store price\.$/);
  assert.match(read("src/components/DealsView.tsx"), /const first = drops\[0\] \?\? rest\[0\];/, "the first card drawn, not the best score");
});

test("the price and the store beside it are one listing, with a space between them for a reader", () => {
  const src = read("src/components/PhoneOffers.tsx");
  assert.match(src, /const low = best\?\.price \?\? variant\.bestPrice;/);
  assert.match(src, /\{\$\(low\)\}<\/span>\{" "\}/);
  assert.match(src, /priceLabel\(\{ region, readAt: best && checkedAt\[best\.retailer\]/, "the day that store was read, not the day of the build");
});
