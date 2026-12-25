import type { RegionId } from "./region";
import type { Phone } from "./types";

/**
 * Which product pages search engines are asked to index, and when each last changed (DECISIONS.md,
 * 2026-11-05 "Thin pages out of the index"). Pure functions: the sitemap (lib/seo.ts), the product page's
 * robots tag (views/ProductView.tsx) and the brand page read them; tests/indexing.test.ts pins them.
 */

/** An outright offer a buyer can act on today. */
const live = (p: Phone) => p.variants.some((v) => v.offers.some((o) => o.inStock && o.kind !== "plan"));

/**
 * Stores a product needs in a region before its page there is indexable. Two in Australia, the US and the UK, where a
 * two-store page is a real comparison among dozens of stores. Three in Canada and Singapore (SEO audit, 2026-11-07):
 * with few stores there, most products have one or two, and those copies of a product Google already sees in the
 * bigger regions read as thin. DECISIONS.md, 2026-11-07 "Small regions index three-store pages only".
 */
export const MIN_INDEX_STORES: Record<RegionId, number> = { au: 2, us: 2, uk: 2, ca: 3, sg: 3 };
const indexFloor = (region: RegionId) => MIN_INDEX_STORES[region] ?? 2;

/**
 * A product page is indexable when it compares something: MIN_INDEX_STORES stores, at least one of them with it in
 * stock. A thinner page or an all-sold-out page stays live and linked (follow) but asks not to be indexed, and is left
 * out of the sitemap and of every other page's hreflang.
 */
export const productIndexable = (p: Phone, found = false) => p.retailerCount >= (found ? indexFloor(p.region ?? "au") : ASK_INDEX_MIN_STORES) && live(p);

/**
 * Core-update quality pass (2026-11-19, DECISIONS.md): a product page asks to be indexed with ASK_INDEX_MIN_STORES (3)
 * stores in every region. A two-store page in Australia, the US or the UK asks only when Search Console shows people
 * finding it (`found`: a click or 10+ impressions in 56 days, data/focus/demand.json, lib/search-found.ts). About 3,200
 * product pages asked before, for a few thousand impressions; about 1,400 ask now, plus the ones search finds.
 */
export const ASK_INDEX_MIN_STORES = 3;

/**
 * Google's own, higher bar (2026-12-25, DECISIONS.md). Of about 1,450 product pages offered to it, Google had kept 2 of a
 * sample of 90 and shown almost none in 90 days, so it is offered the few hundred strongest: GOOGLE_MIN_STORES stores, or a
 * page search already finds. A three or four store page stays live, linked, and open to Bing and every other engine
 * (IndexNow still sends it); only Google is asked to leave it out (views/ProductView.tsx, a googlebot tag).
 */
export const GOOGLE_MIN_STORES = 5;
export const productForGoogle = (p: Phone, found = false) => productIndexable(p, found) && (found || p.retailerCount >= GOOGLE_MIN_STORES);

/** The product page's robots tag: none when Google is offered it, Google only at three or four stores, everyone below that. */
export function productRobots(p: Phone, found = false) {
  if (productForGoogle(p, found)) return undefined;
  if (productIndexable(p, found)) return { index: true, follow: true, googleBot: { index: false, follow: true } };
  return { index: false, follow: true };
}

/**
 * Which indexable product pages the sitemap lists: since 2026-12-25 the ones offered to Google (productForGoogle). Before that: Australia lists only the strongest tier (three or more stores, in
 * stock; `SITEMAP_MIN_STORES` in Vercel can widen it to 2). The US, UK, Canada and Singapore list every indexable page,
 * two or more stores (owner, 2026-11-06: the US sitemap held 245 of ~970 comparable US products, so Google could not
 * find most of them; DECISIONS.md "Every comparable US and UK product in the sitemap"). One-store pages stay out
 * everywhere: they are noindex (`productIndexable`).
 */
export const SITEMAP_MIN_STORES = Math.max(2, Number(process.env.SITEMAP_MIN_STORES || 3));
const sitemapFloor = (region: RegionId) => Math.max(indexFloor(region), region === "au" ? SITEMAP_MIN_STORES : 2);
export const productInSitemap = (p: Phone, found = false) => productForGoogle(p, found) && p.retailerCount >= (found ? 2 : sitemapFloor(p.region ?? "au"));

/**
 * IndexNow (scripts/indexnow.ts) keeps the three-store tier in every region: each URL it sends is fetched by four
 * engines minutes after a deploy, when the CDN is empty (DECISIONS.md, 2026-11-06 Vercel cost). The sitemap is read
 * at Google's own pace, so widening it does not bring that burst.
 */
export const productInIndexNow = (p: Phone) => p.retailerCount >= 3 && live(p);

/**
 * IndexNow goes out as a stream of small groups, not one batch (Bing Webmaster, 2026-12-21). At most `maxGroups` groups:
 * if the list is longer than size * maxGroups, the last group takes the rest, so the run's length stays bounded.
 */
export function indexNowGroups(urls: string[], size: number, maxGroups: number): string[][] {
  const n = Math.max(1, Math.floor(size));
  const groups: string[][] = [];
  for (let i = 0; i < urls.length; i += n) groups.push(urls.slice(i, i + n));
  if (groups.length <= maxGroups) return groups;
  return [...groups.slice(0, maxGroups - 1), groups.slice(maxGroups - 1).flat()];
}

/** A brand page is offered when at least one of its products is. */
export const brandIndexable = (products: Phone[]) => products.some((p) => productForGoogle(p));

/**
 * When a product page last changed: the most recent day any variant's best price moved (from the price series,
 * `[date, price]` per variant), else the day the product was first seen. Never the build time: every URL with the
 * same timestamp teaches Google to ignore the field.
 */
export function productLastmod(p: Pick<Phone, "firstSeen">, series: Record<string, [string, number][]>): string | undefined {
  let last: string | undefined;
  for (const points of Object.values(series)) {
    let prev: number | undefined;
    for (const [day, price] of points) {
      if (prev !== undefined && price !== prev && (!last || day > last)) last = day;
      prev = price;
    }
  }
  return last ?? (p.firstSeen || undefined);
}

/** The latest of several lastmod dates (YYYY-MM-DD or ISO), for a page that lists several products. */
export const latest = (dates: (string | undefined)[]) => dates.filter((d): d is string => !!d).sort().at(-1);

/**
 * The slug a listing got when a store's title still carried HTML entities ("Bowers &amp; Wilkins" →
 * "bowers-amp-wilkins", "Weber&#174" → "weber-174"). The catalogue builder now decodes them, so these are the
 * clean slugs the same products have; an old URL is redirected when its clean form exists.
 */
const ENTITY_ARTEFACTS = /-(amp|quot|apos|nbsp|lt|gt|174|8482|169)(?=-|$)/g;
export function cleanedSlug(slug: string): string | undefined {
  const clean = slug.replace(ENTITY_ARTEFACTS, "").replace(/-{2,}/g, "-").replace(/^-|-$/g, "");
  return clean !== slug ? clean : undefined;
}

// A variant's fallback price can be sold out. Only quote an available
// outright offer and keep its exact variant with it.
export function searchOffer(p: Pick<Phone, "variants">) {
  return p.variants.flatMap(v => v.offers
    .filter(o => o.inStock && o.kind !== "plan" && Number.isFinite(o.price) && o.price > 0)
    .map(offer => ({ offer, label: v.label })))
    .sort((a, b) => a.offer.price - b.offer.price)[0] ?? null;
}

/**
 * The search result's title (Search Console, 2026-11-05: product pages at positions 4–9 drew 0.2% of their
 * impressions). It says the price, the store and how many stores were compared, longest form first, each kept
 * within 70 characters; a long product name falls back to the plain form.
 */
export function productTitle(d: { variant?: string; name: string; place: string; price: string; store: string; stores: number }): string {
  const n = d.stores;
  const at = d.store ? ` at ${d.store}` : "";
  const head = `${d.name} price in ${d.place}: `;
  return (
    [
      ...(d.variant ? [`${d.name} ${d.variant} price in ${d.place}: ${d.price}`] : []),
      ...(n >= 2 ? [`${head}${d.price}${at}, ${n} stores compared`, `${head}${d.price}, ${n} stores compared`] : []),
      `${head}${d.price}${at}`,
      `${head}from ${d.price}`,
    ].find((t) => t.length <= 70) ?? `${d.name} price in ${d.place}`
  );
}

/**
 * The search snippet under a product title (Search Console 90 days to 2026-11-04, the owner's audit of 11-07: the
 * top product pages drew 0.6–1.3% CTR, and their queries name stores — "iphone 16e good guys", "airpods 4 harvey
 * norman", "dji mini 5 pro harvey norman"). It names the cheapest store and the next stores by price, then what the
 * page has, longest form first, kept within 160 characters so Google shows all of it.
 */
export function productDescription(d: { acrossOptions?: boolean; name: string; price: string; store: string; others: string[]; stores: number; adjective: string; variants: string[] }): string {
  const lead = `${d.name} from ${d.price}${d.store ? ` at ${d.store}` : ""}.`;
  const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const storeWord = d.stores === 1 ? "store" : "stores";
  const sizes = d.acrossOptions ? " across configurations" : d.variants.length > 1 ? ` in ${list(d.variants)}` : "";
  const tails = [" Price history and whether today's price is a good one.", " With price history.", ""];
  const candidates: string[] = [];
  for (let k = Math.min(3, d.others.length); k >= 0; k--) {
    const also = k ? ` Also at ${list(d.others.slice(0, k))}:` : "";
    const compare = `${also} compare ${d.stores} ${d.adjective} ${storeWord}`.replace(/^ c/, " C");
    for (const sz of sizes ? [sizes, ""] : [""]) for (const t of tails) candidates.push(`${lead}${compare}${sz}.${t}`);
  }
  return candidates.find((t) => t.length <= 160) ?? lead;
}
