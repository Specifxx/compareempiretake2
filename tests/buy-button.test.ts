// The redesign the owner picked on 2026-12-07: a "Buy at <store>" button on every card, a verdict with one store button on
// the product page, and a phone buy bar (DECISIONS.md, 2026-12-07).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buyTarget, GRID_FORMAT, packGrid, toGridItem, unpackGrid } from "../src/lib/browse";

const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
const o = (retailer: string, price: number, extra: Record<string, unknown> = {}) => ({ retailer, price, inStock: true, kind: "outright", url: `https://${retailer}.example/p`, ...extra });
const phone = (bestPrice: number, offers: ReturnType<typeof o>[]) => ({ bestPrice, variants: [{ offers }] }) as never;

test("buy target: the cheapest in-stock outright listing, only at the card's own price", () => {
  assert.deepEqual(buyTarget(phone(348, [o("us-apple", 369), o("jbhifi", 348)])), { r: "jbhifi", u: "https://jbhifi.example/p" });
  assert.equal(buyTarget(phone(300, [o("jbhifi", 300, { inStock: false }), o("us-apple", 348)])), undefined, "the card's price is out of stock: no button");
  assert.equal(buyTarget(phone(20, [o("jbhifi", 20, { kind: "plan" })])), undefined, "a plan is never a buy button");
  assert.equal(buyTarget(phone(348, [o("no-such-store", 348)])), undefined, "an unknown store has no button");
});

test("the grid file carries the buy target, in a new format", () => {
  const item = toGridItem({ href: "/us/phones/x", category: "phones", name: "A B", brand: "A", model: "B", subtitle: "", bestPrice: 1, retailerCount: 1, saving: 0, generation: 1, storages: [], facets: {}, buy: { r: "jbhifi", u: "https://x.example/p" } } as never, "phones");
  assert.deepEqual(unpackGrid(packGrid([item]))[0].buy, { r: "jbhifi", u: "https://x.example/p" });
  assert.ok(GRID_FORMAT >= 2);
});

test("cards: the buy button is its own tracked link, never nested in the card's link", () => {
  for (const f of ["components/PhoneCard.tsx", "components/DealCard.tsx"]) {
    const s = read(f);
    assert.match(s, /<article className="card/, f);
    assert.match(s, /after:absolute after:inset-0/, `${f}: the product link is stretched over the card`);
    assert.match(s, /data-buy-kind="(card|deal-card)"/, f);
    assert.match(s, /storeLink\(/, `${f}: an Awin store keeps its tracked link`);
  }
});

test("product page: one store button in the verdict, the eBay button kept, and a phone buy bar", () => {
  const s = read("components/PhoneOffers.tsx");
  assert.match(s, /data-buy-kind="top-store"/);
  assert.match(s, /data-buy-kind="ebay-top"/, "the paid eBay button stays");
  assert.match(s, /<BuyBarReveal className="buybar[^"]*lg:hidden/, "the buy bar is for phones and tablets, and waits until the store list has scrolled away (owner, 2026-12-22)");
  assert.match(s, /data-price-table=""/, "the store list is what the bar waits for");
  assert.match(s, /const topBuy = best\?\.inStock \? best : undefined/, "never a button to a store without stock");
});
