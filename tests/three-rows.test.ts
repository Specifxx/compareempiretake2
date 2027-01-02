import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buyButtonClass, checkButtonLabel, DEAL_LABEL } from "../src/lib/buy-button";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Owner, 2 January 2027: "ALL OTHER VIEW DEALS SHOULD BE GREY - BUT THE EBAY AND TCG PLAYER AND AMAZON ONES ARE GREEN ... EVEN IF THERE ISNT A PRICE
// - THE TOP THREE ROWS SHOULD BE 1. TCGPLAYER, 2. EBAY, 3. AMAZON - AND IF THERE IS NO PRICE JUST MAKE THE BUTTON SAY "CHECK ON XXX"".
// This site has no TCGplayer, so eBay and then Amazon open the rows.
test("two green buttons, every other store grey, and the no-price words", () => {
  for (const s of ["ebay", "amazon"]) assert.equal(buyButtonClass(s), "btn-deal");
  assert.equal(buyButtonClass("some-store"), "btn-store");
  assert.equal(DEAL_LABEL, "View deal");
  assert.deepEqual(["ebay", "amazon"].map(checkButtonLabel), ["Check on eBay", "Check on Amazon"]);
  const css = read("src/app/globals.css");
  assert.match(css, /\.btn-deal[^{]*\{[^}]*#15803d/);
  assert.match(css, /\.btn-store[^{]*\{/);
});

test("eBay's row, then Amazon's, open the price list and the quick view, priced or not", () => {
  const src = read("src/components/PhoneOffers.tsx");
  assert.match(src, /const paidRows = \[ebayNode, amazonNode\]/);
  assert.match(src, /\) : \(\s+<EbaySearchRow /);
  assert.match(src, /unpricedHref \? \(\s+<AmazonRow /);
  assert.equal(src.match(/<RowButton source=\{o\.retailer\}/g)?.length, 4, "stores and plans, on a phone and wider");
  const all = ["PhoneOffers", "EbayListingRow", "AmazonLink"].map((f) => read(`src/components/${f}.tsx`)).join("");
  assert.doesNotMatch(all, /Buy on eBay|Buy at store|Go to store|View on Amazon|Check Amazon/);
  assert.match(read("src/components/QuickView.tsx"), /<PinnedMarketplaces [^>]*compact part="rows"/);
});
