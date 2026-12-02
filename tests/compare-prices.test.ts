import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

// /compare-prices hub page (2026-12-02): the directory links to planned compare URLs only, the phone and
// laptop sections are sections of this page (not separate pages), and every figure is computed from the
// site's own data at render time, never hardcoded. Files are read as text: src/lib/catalog.ts imports
// "server-only", which throws outside Next.
const ROOT = path.join(__dirname, "..");
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");

const PAGE = "src/app/compare-prices/page.tsx";
const DIR = "src/lib/compare-hub.ts";

// Every host a directory link may point at: the plan's verified live domains (empire-seo-landing-pages
// plan section 1) plus this repo's own registry value for CamCompare. Nothing else may be linked.
const ALLOWED_HOSTS = new Set([
  "dexcompare.io",
  "riftcompare.com",
  "mtgcompare.app",
  "opcompare.app",
  "ygocompare.com",
  "lorcanacompare.com",
  "gundamcompare.com",
  "bandaicompare.com",
  "cyberpunkcompare.com",
  "sportscardcompare.com",
  "tcgprices.app",
  "wargamecompare.com",
  "figurecompare.com",
  "scentcompare.app",
  "kaeyoung.com",
  "www.camcompare.app",
  "motorcompare.app",
]);

test("hub compare page exists with a short title, description and canonical", () => {
  const s = read(PAGE);
  const title = s.match(/title: "([^"]+)"/)?.[1] ?? "";
  assert.ok(title.length > 0 && title.length <= 60, `title is ${title.length} chars: ${title}`);
  const desc = s.match(/description:\s*"([^"]+)"/)?.[1] ?? "";
  assert.ok(desc.length > 0 && desc.length <= 160, `description is ${desc.length} chars`);
  assert.match(s, /canonical: "\/compare-prices"/);
  assert.match(s, /export const dynamic = "force-dynamic"/, "counts are today's, so the page renders on request");
});

test("directory links are planned URLs only, on allowed hosts", () => {
  const s = read(DIR);
  const urls = [...s.matchAll(/compareUrl: "(https:\/\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(urls.length >= 15, `expected at least 15 compare links, got ${urls.length}`);
  for (const u of urls) {
    const host = new URL(u).hostname;
    assert.ok(ALLOWED_HOSTS.has(host), `${u}: host ${host} is not a verified plan domain`);
    assert.match(u, /\/compare-[a-z0-9-]+$/, `${u}: not a compare landing page URL`);
  }
  // No invented BrickCompare URL: the plan confirms no domain for it yet.
  assert.match(s, /BrickCompare[\s\S]*?compareUrl: null/, "BrickCompare must have no link until its domain is confirmed");
  assert.doesNotMatch(s, /brickcompare\.(app|com)/, "brickcompare.app/.com are a separate live competitor, never linked");
});

test("phone and laptop are sections of this page, not separate pages", () => {
  const s = read(PAGE);
  assert.match(s, /id="compare-phone-prices"/);
  assert.match(s, /id="compare-laptop-prices"/);
  assert.match(s, /Compare phone prices/);
  assert.match(s, /Compare laptop prices/);
});

test("counts and cheapest prices are computed from data, never hardcoded", () => {
  const s = read(PAGE);
  assert.match(s, /getProducts\("phones", "au"\)/);
  assert.match(s, /getProducts\("laptops", "au"\)/);
  assert.doesNotMatch(s, /110 phones|158 laptops/, "counts must come from getProducts at render time");
  assert.doesNotMatch(s, /from \$127|from \$899/, "cheapest prices must come from bestPrice at render time");
});

test("page has FAQ + FAQPage, BreadcrumbList and ItemList JSON-LD, and no ads", () => {
  const s = read(PAGE);
  assert.match(s, /"@type": "FAQPage"/);
  assert.match(s, /"@type": "BreadcrumbList"/);
  assert.match(s, /"@type": "ItemList"/);
  // Strip // comments first: the header comment names the ad networks it excludes.
  const code = s.replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /Mediavine|AdSense|InlineAds|adsbygoogle/, "no display ads on this page");
});

test("sitemap lists /compare-prices and the footer links it", () => {
  assert.match(read("src/lib/seo.ts"), /"\/compare-prices"/, "sitemap pages section must list /compare-prices");
  assert.match(read("src/components/FooterBody.tsx"), /"\/compare-prices"/, "footer must link /compare-prices (rendered via <Link href={h}> from the links array)");
});
