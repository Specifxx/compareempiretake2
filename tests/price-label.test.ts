// The line under the heading says the price's country, day and checker (DECISIONS.md, 2026-12-22 "The price line says where, when
// and who checked"): an AI answer often has only the page's title and its first 200 or so characters to go on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { categoryLine, homeLine, priceLabel, readDay, topDealsLine } from "../src/lib/price-label";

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

test("the home line: the product, its option, the stores' country, the day, the price and the store", () => {
  const iphone = { product: "Apple iPhone 17 Pro", option: "256GB", price: "$1,139.99", store: "Swiftronics" };
  assert.equal(homeLine({ region: "us", readAt: at, ...iphone }), "Cheapest Apple iPhone 17 Pro (256GB) in US stores on December 21, 2026: $1,139.99 at Swiftronics.");
  assert.equal(
    homeLine({ region: "ca", readAt: at, product: "Lelit Bianca Espresso Machine V3", option: "Standard", price: "$4,594.99", store: "Consiglio's Kitchenware" }),
    "Cheapest Lelit Bianca Espresso Machine V3 in Canadian stores on December 21, 2026: $4,594.99 at Consiglio's Kitchenware.",
    "\"Standard\" is not an option a shopper picks",
  );
  assert.doesNotMatch(homeLine({ region: "au", product: "Galaxy S26 256GB", option: "256GB", price: "$1", store: "Y" }), /\(256GB\)/, "never said twice");
});

test("the deals line names up to two deals, each with its price, store and reason", () => {
  const s26 = { product: "Samsung Galaxy S26", option: "256GB", price: "$1,098", store: "The Good Guys", why: "$476 below the typical store price" };
  const tv = { product: "Hisense 100\" Q7SAU 4K Hi-QLED Smart TV", option: "Standard", price: "$2,445", store: "JB Hi-Fi", why: "Down $1,532 this week" };
  assert.equal(
    topDealsLine({ region: "au", readAt: at, deals: [s26, tv] }),
    "Top deals in Australia on 22 December 2026: Samsung Galaxy S26 (256GB), $1,098 at The Good Guys, $476 below the typical store price; Hisense 100\" Q7SAU 4K Hi-QLED Smart TV, $2,445 at JB Hi-Fi, down $1,532 this week.",
  );
  assert.equal(topDealsLine({ region: "au", readAt: at, deals: [tv] }), "Top deal in Australia on 22 December 2026: Hisense 100\" Q7SAU 4K Hi-QLED Smart TV, $2,445 at JB Hi-Fi, down $1,532 this week.");
});

test("the home, deals and sale pages open with a price another store backs up", () => {
  assert.match(read("src/views/HomeView.tsx"), /const named = firstBacked\(\[\.\.\.popular/);
  const deals = read("src/components/DealsView.tsx");
  assert.match(deals, /backedOffer\(d\.variant\.offers\)\?\.price === d\.offer\.price/);
  assert.ok(deals.indexOf("topDealsLine({") < deals.indexOf("{saleWhen(sale,"), "the prices come first, then the day");
  assert.ok(deals.indexOf("Sales and store gaps") < deals.indexOf("<SaleAbout slug"), "what the sale is stands under its deals");
});

test("the price and the store beside it are one listing, with a space between them for a reader", () => {
  const src = read("src/components/PhoneOffers.tsx");
  assert.match(src, /const low = best\?\.price \?\? variant\.bestPrice;/);
  assert.match(src, /\{\$\(low\)\}<\/span>\{" "\}/);
  assert.match(src, /priceLabel\(\{ region, readAt: best && checkedAt\[best\.retailer\]/, "the day that store was read, not the day of the build");
});
