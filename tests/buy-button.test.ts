// No card, page or bar sends a shopper to one store as the cheapest (owner, 2026-12-30; it replaced the "Buy at <store>" buttons of
// 2026-12-07). A deal card is one listing of one store, so it keeps its own link.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");

test("cards: the buy button is its own tracked link, never nested in the card's link", () => {
  for (const f of ["components/DealCard.tsx"]) {
    const s = read(f);
    assert.match(s, /<article className="card/, f);
    assert.match(s, /after:absolute after:inset-0/, `${f}: the product link is stretched over the card`);
    assert.match(s, /data-buy-kind="deal-card"/, f);
    assert.match(s, /storeLink\(/, `${f}: an Awin store keeps its tracked link`);
  }
  const card = read("components/PhoneCard.tsx");
  assert.doesNotMatch(card, /data-buy=|storeLink\(|>Buy/, "a product tile opens the product, never one store");
  assert.match(card, /See all prices/);
});

test("product page: eBay first, and a phone price bar that names no store", () => {
  const s = read("components/PhoneOffers.tsx");
  assert.match(s, /<EbayQuickTile page /, "eBay leads the right column (owner, 2026-12-30); the store button went with the best-price box");
  assert.match(s, /<BuyBarReveal className="buybar[^"]*lg:hidden/, "the buy bar is for phones and tablets, and waits until the store list has scrolled away (owner, 2026-12-22)");
  assert.match(s, /data-price-table=""/, "the store list is what the bar waits for");
  assert.match(s, /const topBuy = best\?\.inStock \? best : undefined/, "no bar when nothing is in stock");
  assert.match(s, /<a href="#prices"[^>]*>See all prices<\/a>/);
  assert.doesNotMatch(s, /"buybar"\)/);
});
