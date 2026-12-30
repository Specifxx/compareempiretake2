// The product page in the quick view's order (owner, 2026-12-30: "I want that structure for our item pages as well. Right now we
// have the best price on the item page. I don't like that").
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync("src/components/PhoneOffers.tsx", "utf8");

test("left: photo, name, options, alert; right: eBay, price history, then the price rows", () => {
  let at = page.indexOf("data-item-page");
  assert.ok(at > 0);
  for (const k of ["head", "options", "alert", "ebay", "history", "rows"]) {
    const i = page.indexOf(`data-item="${k}"`, at);
    assert.ok(i > at, `${k} in its place`);
    at = i;
  }
  ["head", "ebay", "options", "history", "alert", "rows"].forEach((k, i) => assert.match(page, new RegExp(`data-item="${k}" className="order-${i + 1} [^"]*lg:order-none"`), `a phone reads ${k} as block ${i + 1}`));
});

test("no best-price box: the price is one line under the name", () => {
  assert.ok(!existsSync("src/components/PriceCheckCard.tsx"));
  assert.doesNotMatch(page, /top-store|ebay-top|pp-buy/);
  assert.match(page, /\{priceLabel\(\{ region,/);
});
