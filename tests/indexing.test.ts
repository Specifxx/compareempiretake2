// Thin pages out of the index (DECISIONS.md, 2026-11-05): which product pages are indexed and listed in the
// sitemap, each page's real lastmod, and the clean slug an entity-mangled URL redirects to.
import { test } from "node:test";
import assert from "node:assert/strict";
import { brandIndexable, cleanedSlug, indexNowGroups, latest, productDescription, productIndexable, productInIndexNow, productInSitemap, productLastmod, productRobots, productTitle, searchOffer, SITEMAP_MIN_STORES } from "../src/lib/indexing";
import { cleanTitle } from "../scripts/lib/http";
import type { Phone } from "../src/lib/types";

const offer = (retailer: string, price: number, inStock = true, kind: "outright" | "plan" = "outright") => ({ retailer, price, inStock, kind }) as Phone["variants"][number]["offers"][number];
const product = (offers: ReturnType<typeof offer>[]): Phone =>
  ({ slug: "x", category: "tvs", brand: "LG", model: "C5", name: "LG C5", firstSeen: "2026-10-20", retailerCount: new Set(offers.map((o) => o.retailer)).size, offerCount: offers.length, bestPrice: Math.min(...offers.map((o) => o.price)), variants: [{ id: "v", label: "", storageGb: 0, bestPrice: 1, offers }], images: [], colours: [], specs: {}, generation: 0 }) as unknown as Phone;

test("a product page asks to be indexed with three stores, one in stock; two stores only when search finds it (2026-11-19)", () => {
  assert.equal(productIndexable(product([offer("a", 10)])), false, "one store");
  assert.equal(productIndexable(product([offer("a", 10, false), offer("b", 11, false)])), false, "all sold out");
  assert.equal(productIndexable(product([offer("a", 10, false), offer("b", 11, true, "plan")])), false, "a plan is not a price");
  assert.equal(productIndexable(product([offer("a", 10), offer("b", 11)])), false, "two stores, not found");
  assert.equal(productIndexable(product([offer("a", 10), offer("b", 11)]), true), true, "two stores, found in search");
  assert.equal(productIndexable(product([offer("a", 10), offer("b", 11), offer("c", 12)])), true);
});

test("Australia's sitemap lists the strongest tier only: five or more stores, in stock", () => {
  assert.equal(SITEMAP_MIN_STORES, 3);
  assert.equal(productInSitemap(product([offer("a", 10), offer("b", 11)])), false);
  assert.equal(productInSitemap(product([..."abcde"].map((s, i) => offer(s, 10 + i)))), true);
  assert.equal(productInSitemap(product([offer("a", 10, false), offer("b", 11, false), offer("c", 12, false)])), false);
});

test("Canada and Singapore index (and list) no two-store page", () => {
  for (const region of ["ca", "sg"] as const) {
    const at = (p: Phone) => ({ ...p, region });
    assert.equal(productIndexable(at(product([offer("a", 10), offer("b", 11)]))), false, `${region}: two stores is noindex`);
    assert.equal(productInSitemap(at(product([offer("a", 10), offer("b", 11)]))), false, `${region}: …and out of the sitemap`);
    assert.equal(productIndexable(at(product([offer("a", 10), offer("b", 11), offer("c", 12)]))), true, `${region}: three`);
    assert.equal(productInSitemap(at(product([..."abcde"].map((s, i) => offer(s, 10 + i))))), true, `${region}: five listed`);
  }
});

test("the product page's hreflang lists only regions where its copy is indexable, and a noindex page lists none", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/views/ProductView.tsx", import.meta.url), "utf8");
  assert.match(src, /if \(!productForGoogle\(p, productFound\(p\)\)\) return \{ canonical: productHref\(p\) \};/);
  assert.match(src, /return !!q && productForGoogle\(q, productFound\(q\)\);/);
});

test("the US and UK sitemaps list every product that asks to be indexed: five stores, or two that search finds (2026-12-25)", () => {
  for (const region of ["us", "uk"] as const) {
    const at = (p: Phone) => ({ ...p, region });
    assert.equal(productInSitemap(at(product([offer("a", 10)]))), false, `${region}: one store stays out`);
    assert.equal(productInSitemap(at(product([offer("a", 10), offer("b", 11)]))), false, `${region}: two stores, not found`);
    assert.equal(productInSitemap(at(product([offer("a", 10), offer("b", 11)])), true), true, `${region}: two stores, found`);
    assert.equal(productInSitemap(at(product([..."abcde"].map((s, i) => offer(s, 10 + i))))), true, `${region}: five stores`);
    assert.equal(productInSitemap(at(product([offer("a", 10, false), offer("b", 11, false)]))), false, `${region}: sold out`);
  }
  assert.equal(productInSitemap({ ...product([offer("a", 10), offer("b", 11)]), region: "au" }), false, "Australia keeps three");
});

test("IndexNow keeps the three-store tier in every region (Vercel cost)", () => {
  assert.equal(productInIndexNow({ ...product([offer("a", 10), offer("b", 11)]), region: "us" }), false);
  assert.equal(productInIndexNow({ ...product([offer("a", 10), offer("b", 11), offer("c", 12)]), region: "us" }), true);
});

test("a brand page is indexed when one of its products is", () => {
  assert.equal(brandIndexable([product([offer("a", 10)]), product([offer("b", 10)])]), false);
  assert.equal(brandIndexable([product([offer("a", 10)]), product([offer("a", 10), offer("b", 12)])]), false, "two stores no longer asks (2026-11-19)");
  assert.equal(brandIndexable([product([offer("a", 10)]), product([offer("a", 10), offer("b", 12), offer("c", 13)])]), false, "three stores is not offered to Google (2026-12-25)");
  assert.equal(brandIndexable([product([offer("a", 10)]), product([..."abcde"].map((s, i) => offer(s, 10 + i)))]), true);
});

test("lastmod is the last day a price moved, else the day the product was first seen; never the build time", () => {
  const p = product([offer("a", 10)]);
  const series = { v: [["2026-10-20", 999], ["2026-10-21", 999], ["2026-10-25", 949], ["2026-10-30", 949]] as [string, number][], w: [["2026-10-28", 1200]] as [string, number][] };
  assert.equal(productLastmod(p, series), "2026-10-25");
  assert.equal(productLastmod(p, { v: [["2026-10-20", 999], ["2026-10-21", 999]] }), "2026-10-20", "a flat series: first seen");
  assert.equal(productLastmod(p, {}), "2026-10-20");
  assert.equal(productLastmod({ firstSeen: "" }, {}), undefined, "nothing recorded: no lastmod at all");
  assert.equal(latest(["2026-10-25", undefined, "2026-11-01", "2026-10-30"]), "2026-11-01");
  assert.equal(latest([undefined]), undefined);
});

test("an entity-mangled slug maps to the clean slug the decoded title gives", () => {
  assert.equal(cleanedSlug("bowers-amp-wilkins-cwm7-3-reference-in-wall-speaker"), "bowers-wilkins-cwm7-3-reference-in-wall-speaker");
  assert.equal(cleanedSlug("weber-174-genesis-174-e-430-gas-grill"), "weber-genesis-e-430-gas-grill");
  assert.equal(cleanedSlug("jamo-s809-floor-standing-speaker-with-wiim-amp-ultra"), "jamo-s809-floor-standing-speaker-with-wiim-ultra", "a real 'amp' only redirects when the clean slug exists (the page checks)");
  assert.equal(cleanedSlug("apple-ipad-air-11-m4"), undefined);
  assert.equal(cleanedSlug("samsung-galaxy-tab-s9-ultra"), undefined);
});

test("store titles are decoded before they name a brand or mint a slug", () => {
  assert.equal(cleanTitle("Bowers &amp; Wilkins CWM7.3 Reference In Wall Speaker"), "Bowers & Wilkins CWM7.3 Reference In Wall Speaker");
  assert.equal(cleanTitle("Weber&#174 Genesis&#174 E-430 Gas Grill Stealth&#174 Edition [v::tx]"), "Weber Genesis E-430 Gas Grill Stealth Edition");
  assert.equal(cleanTitle("Breville&#8482; the Barista Express&#174; BES870"), "Breville the Barista Express BES870");
  assert.equal(cleanTitle("Sony WH-1000XM6 — Black"), "Sony WH-1000XM6 — Black", "a plain title is untouched");
});

test("product titles say the price, the store and the stores compared, within 70 characters", () => {
  const t = productTitle({ name: 'Apple iPad Air 11" (M4)', place: "Australia", price: "$987", store: "Harvey Norman", stores: 10 });
  assert.equal(t, 'Apple iPad Air 11" (M4) price in Australia: $987, 10 stores compared');
  assert.ok(t.length <= 70, t);
  assert.equal(productTitle({ name: "Google Pixel 11", place: "Australia", price: "$1,099", store: "JB Hi-Fi", stores: 6 }), "Google Pixel 11 price in Australia: $1,099, 6 stores compared", "the store form is 74 characters, so the next rung");
  assert.match(t, /\$987/);
  assert.match(t, /10 stores/);
  const one = productTitle({ name: "Google Pixel 11", place: "the UK", price: "£699", store: "Currys", stores: 1 });
  assert.equal(one, "Google Pixel 11 price in the UK: £699 at Currys");
  const long = productTitle({ name: "Samsung Galaxy Tab S9 Ultra 14.6 inch Wi-Fi Tablet 12GB 256GB Graphite", place: "the UK", price: "£899", store: "Argos", stores: 4 });
  assert.ok(long.length <= 70 || long.endsWith("price in the UK"), long);
});

test("a product's search snippet names the cheapest store and the next ones by price, within 160 characters", () => {
  const d = productDescription({ name: "Apple iPhone 16e", price: "$899", store: "JB Hi-Fi", others: ["The Good Guys", "Harvey Norman", "Officeworks", "Bing Lee"], stores: 9, adjective: "Australian", variants: ["128GB", "256GB", "512GB"] });
  assert.ok(d.length <= 160, `${d.length}: ${d}`);
  assert.match(d, /^Apple iPhone 16e from \$899 at JB Hi-Fi\. Also at The Good Guys/);
  assert.match(d, /compare 9 Australian stores/);
  assert.doesNotMatch(d, /Bing Lee/, "the fourth store does not fit");
  const solo = productDescription({ name: "Google Pixel 11", price: "£699", store: "Currys", others: [], stores: 1, adjective: "UK", variants: [] });
  assert.equal(solo, "Google Pixel 11 from £699 at Currys. Compare 1 UK store. Price history and whether today's price is a good one.");
  const long = productDescription({ name: "Samsung Galaxy Tab S9 Ultra 14.6 inch Wi-Fi Tablet 12GB 256GB Graphite Edition Bundle", price: "£899", store: "Argos", others: ["Currys", "John Lewis", "Very"], stores: 4, adjective: "UK", variants: ["256GB", "512GB"] });
  assert.ok(long.length <= 160, long);
});

test("the quoted price belongs to the available outright variant only", () => {
  const variants = [
    { label: "128GB", offers: [{ price: 20, kind: "plan", inStock: true }, { price: 499, inStock: false }] },
    { label: "256GB · Wi-Fi", offers: [{ price: 1400, inStock: true }, { price: 1289.99, inStock: true }] },
  ] as unknown as Phone["variants"];
  const pick = searchOffer({ variants });
  assert.equal(pick?.label, "256GB · Wi-Fi");
  assert.equal(pick?.offer.price, 1289.99);
  assert.equal(searchOffer({ variants: variants.slice(0, 1) }), null);
  const title = productTitle({ name: 'Apple iPad Pro 11" (M5)', variant: pick?.label, place: "the UK", price: "£1,289.99", store: "Direct Computers", stores: 2 });
  assert.ok(title.length <= 70 && title.includes("256GB · Wi-Fi") && title.includes("£1,289.99"));
});

test("indexNowGroups streams small groups and bounds the run", () => {
  const urls = Array.from({ length: 120 }, (_, i) => `u${i}`);
  assert.deepEqual(indexNowGroups(urls, 50, 10).map((g) => g.length), [50, 50, 20]);
  assert.deepEqual(indexNowGroups(urls, 50, 2).map((g) => g.length), [50, 70]);
  assert.deepEqual(indexNowGroups([], 50, 2), []);
});

test("Google is offered five-store pages and the ones search finds; three and four stores stay open to every other engine (2026-12-25)", () => {
  const stores = (n: number) => product([..."abcdefg"].slice(0, n).map((s, i) => offer(s, 10 + i)));
  assert.equal(productRobots(stores(5)), undefined, "offered to everyone");
  assert.equal(productRobots(stores(3), true), undefined, "found in search");
  assert.deepEqual(productRobots(stores(4)), { index: true, follow: true, googleBot: { index: false, follow: true } }, "Google only is asked to leave it out");
  assert.deepEqual(productRobots(stores(1)), { index: false, follow: true });
  assert.equal(productInSitemap(stores(4)), false);
  assert.equal(productInIndexNow(stores(4)), true, "Bing still hears of it");
});
