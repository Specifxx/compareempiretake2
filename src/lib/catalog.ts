import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { preorderStoreCount } from "./preorders";
import path from "node:path";
import { dataVersion } from "./browse";
import { CATEGORIES } from "./categories";
import { storageLabel } from "./normalize";
import { weekOfHistory } from "./history-week";
import { priceCheck, storePriceKind, storeRrp, wasCheck, type PriceCheck, type StorePrice, type WasCheck } from "./price-check";
import { RETAILERS } from "./retailers";
import { ebayAffiliate } from "./ebay";
import { ebayTitleMatches } from "./ebay-match";
import { inFocus } from "./focus";
import { foldBrands, tidyName } from "./product-names";
import { dataPath, money, REGION_IDS, REGIONS, withRegion, type RegionId } from "./region";
import { buyTarget } from "./browse";
import type { Catalog, CategoryId, Offer, Phone, Retailer, RetailerId, StoreSeries, Variant } from "./types";

/**
 * Every live category's data/<id>/*.json (data/<region>/<id> outside Australia), read once per
 * server process: at build time for prerendered pages, and on the first request for product pages,
 * which render on demand. Each product carries its region, so product-level helpers (href, series,
 * price check) need no extra argument.
 */
type Series = Record<string, Record<string, [string, number][]>>;
interface Loaded { catalog: Catalog; series: Series; stores: StoreSeries }
interface RegionData { loaded: Map<CategoryId, Loaded>; all: Phone[]; bySlug: Map<string, Phone>; updated: string; brandMoves: Map<string, string> }
const read = <T,>(file: string, fallback: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : fallback);
const regions = new Map<RegionId, RegionData>();
// The focus cull (lib/focus.ts): scripts/focus-catalog.ts already wrote only these products, so this is a guard for a
// day the script did not run, never a second rule.
let demand: Set<string> | undefined;
const focusDemand = () => (demand ??= new Set(read<{ paths: string[] }>(path.join(process.cwd(), "data/focus/demand.json"), { paths: [] }).paths));
function data(region: RegionId): RegionData {
  let d = regions.get(region);
  if (d) return d;
  const loaded = new Map<CategoryId, Loaded>();
  for (const c of CATEGORIES) {
    const dir = path.join(process.cwd(), dataPath(region, c.id));
    if (!c.live || !existsSync(path.join(dir, "catalog.json"))) continue;
    const catalog = read<Catalog>(path.join(dir, "catalog.json"), { category: c.id as CategoryId, updatedAt: "", retailers: [], phones: [] });
    catalog.phones = catalog.phones.filter((p) => inFocus(p, c.id as CategoryId, region, focusDemand()));
    for (const p of catalog.phones) {
      p.category ??= c.id as CategoryId;
      p.region = region;
      // Display only: the slug (the URL) is never touched (lib/product-names.ts).
      p.name = tidyName(p.name);
      p.model = tidyName(p.model);
      // Read from today's offers, not stored: it can never disagree with the rows it is shown beside.
      for (const v of p.variants) v.rrp = storeRrp(v.offers);
    }
    loaded.set(c.id as CategoryId, { catalog, series: read(path.join(dir, "series.json"), {}), stores: read(path.join(dir, "store-series.json"), {}) });
  }
  // eBay listings from the daily Browse API job (scripts/ebay-prices.ts), keyed "<category>/<slug>".
  const ebay = read<{ listings: Record<string, NonNullable<Phone["ebay"]>> }>(path.join(process.cwd(), dataPath(region), "ebay.json"), { listings: {} }).listings;
  // Re-tagged here so a listing stored under an older campaign or customid still earns on today's (ce-…).
  for (const l of loaded.values())
    for (const p of l.catalog.phones) {
      const e = ebay[`${p.category}/${p.slug}`];
      // A listing whose postage eBay did not state is not shown (visitor feedback, 2026-10-31: postage the row hides is a
      // wasted click). Rows stored before then age out of the file within 5 days anyway.
      // ...nor one whose title is not this product (lib/ebay-match.ts; listings stored before a rule existed).
      p.ebay = e && e.shipping !== undefined && ebayTitleMatches(p, e.title) ? { ...e, url: ebayAffiliate(e.url, `p-${p.category}-${p.slug}-listing`, region) } : undefined;
    }
  const all = [...loaded.values()].flatMap((l) => l.catalog.phones);
  // One spelling per brand in the region's filters and cards: "Leica" and "LEICA CAMERA INC.", "Sunbrite" and "SunBrite".
  const brandMoves = foldBrands(all);
  d = { loaded, all, brandMoves, bySlug: new Map(all.map((p) => [`${p.category}/${p.slug}`, p])), updated: [...loaded.values()].map((l) => l.catalog.updatedAt).sort().at(-1) ?? new Date().toISOString() };
  regions.set(region, d);
  return d;
}
const regionOfProduct = (p: Phone): RegionId => p.region ?? "au";

/**
 * How long a region's price history runs: from its first daily snapshot (data/<region>/<category>/history/) to the
 * last import. Under HISTORY_CLAIM_DAYS the site makes no "is that sale real?" promise (US shopper review,
 * 2026-11-06: two weeks of flat lines don't back it); the claim comes back by itself once the history is long enough.
 */
export const HISTORY_CLAIM_DAYS = 60;
const historyStart = new Map<RegionId, string>();
export function historySince(region: RegionId = "au"): string {
  let first = historyStart.get(region);
  if (first) return first;
  first = catalogDay(region);
  for (const c of CATEGORIES) {
    const dir = path.join(process.cwd(), dataPath(region, c.id), "history");
    if (!existsSync(dir)) continue;
    const day = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()[0]?.slice(0, 10);
    if (day && day < first) first = day;
  }
  historyStart.set(region, first);
  return first;
}
export const historyMature = (region: RegionId = "au") => (Date.parse(catalogDay(region)) - Date.parse(historySince(region))) / 864e5 >= HISTORY_CLAIM_DAYS;

/** A brand page slug that folded into another spelling's ("insta-360" → "insta360"), so the old URL can redirect. */
export const movedBrandSlug = (slug: string, region: RegionId = "au") => data(region).brandMoves.get(slug);
export const movedBrandSlugs = (region: RegionId = "au") => [...data(region).brandMoves.keys()];

/**
 * Categories with a real comparison in the region: two or more stores, and at least one product two of them sell.
 * The home page shows only these (US shopper review, 2026-11-06: a 1-store category is not a comparison); every
 * category page stays live and linked from the menu and footer.
 */
export const comparedCategories = (region: RegionId = "au") =>
  activeCategories(region).filter((c) => {
    const ps = getProducts(c.id as CategoryId, region);
    return ps.some((p) => p.retailerCount >= 2) && new Set(ps.flatMap((p) => p.variants.flatMap((v) => v.offers.map((o) => o.retailer)))).size >= 2;
  });

/** When the region's prices were last imported: the same value as getCatalog(undefined, region).updatedAt, without scanning every offer. */
export const regionUpdatedAt = (region: RegionId = "au") => data(region).updated;

/**
 * Stamps a grid list's URL (gridProps in lib/browse.ts): the region's import time and the deploy's
 * commit, so a browser never reuses a cached list across a data or a code change.
 */
export const gridVersion = (region: RegionId = "au") => [dataVersion(data(region).updated), process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7)].filter(Boolean).join(".");

/** Categories that actually have products today. */
export const activeCategories = (region: RegionId = "au") => CATEGORIES.filter((c) => (data(region).loaded.get(c.id as CategoryId)?.catalog.phones.length ?? 0) > 0);

/** Regions with at least one product. */
export const liveRegions = (): RegionId[] => REGION_IDS.filter((r) => data(r).all.length > 0);

/** Retailers with at least one listing in any category. */
export function activeRetailers(category?: CategoryId, region: RegionId = "au"): Retailer[] {
  const ids = new Set(getProducts(category, region).flatMap((p) => p.variants.flatMap((v) => v.offers.map((o) => o.retailer))));
  return Object.values(RETAILERS).filter((r) => ids.has(r.id));
}

/** The combined catalogue (all categories), or one category's. */
export function getCatalog(category?: CategoryId, region: RegionId = "au"): Catalog {
  const d = data(region);
  return category
    ? d.loaded.get(category)?.catalog ?? { category, updatedAt: d.updated, retailers: [], phones: [] }
    : { category: "phones", updatedAt: d.updated, retailers: activeRetailers(undefined, region), phones: d.all };
}
export const getProducts = (category?: CategoryId, region: RegionId = "au") => (category ? data(region).loaded.get(category)?.catalog.phones ?? [] : data(region).all);
export const getProduct = (category: CategoryId, slug: string, region: RegionId = "au") => data(region).bySlug.get(`${category}/${slug}`);
export const getPhones = (region: RegionId = "au") => getProducts("phones", region);
export const getPhone = (slug: string) => getProduct("phones", slug);
export const getSeries = (p: Phone) => data(regionOfProduct(p)).loaded.get(p.category)?.series[p.slug] ?? {};
export const getStoreSeries = (p: Phone) => data(regionOfProduct(p)).loaded.get(p.category)?.stores[p.slug] ?? {};
export const productHref = (p: { category: CategoryId; slug: string; region?: RegionId }) => withRegion(`/${p.category}/${p.slug}`, p.region ?? "au");
/** Category page link in a region: "/tvs", "/us/tvs". */
export const categoryHref = (category: string, region: RegionId = "au") => withRegion(`/${category}`, region);

/** Today's date in the region, from the last import (not the build clock). */
export const catalogDay = (region: RegionId = "au") => new Date(data(region).updated).toLocaleDateString("en-CA", { timeZone: REGIONS[region].timeZone });

/**
 * When each store's prices were last read for a category in a region (data/<region>/status.json, written by
 * build-catalog from each raw file's scrapedAt). A store missing from it (feeds, APIs) has no time to show.
 */
const checkedCache = new Map<string, Partial<Record<RetailerId, string>>>();
export function storeCheckedAt(category: CategoryId, region: RegionId = "au"): Partial<Record<RetailerId, string>> {
  const key = `${region}/${category}`;
  let m = checkedCache.get(key);
  if (m) return m;
  const all = read<{ scrapes?: { category: string; retailer: string; scrapedAt: string }[] }>(path.join(process.cwd(), dataPath(region), "status.json"), {}).scrapes ?? [];
  const byCat = new Map<string, Partial<Record<RetailerId, string>>>();
  for (const s of all) {
    const c = byCat.get(s.category) ?? {};
    const r = s.retailer as RetailerId;
    if (!c[r] || s.scrapedAt > c[r]!) c[r] = s.scrapedAt;
    byCat.set(s.category, c);
  }
  for (const [c, v] of byCat) checkedCache.set(`${region}/${c}`, v);
  m = checkedCache.get(key) ?? {};
  checkedCache.set(key, m);
  return m;
}

export function checkVariant(p: Phone, v: Variant): { check: PriceCheck; was: Partial<Record<RetailerId, WasCheck>>; kinds: Partial<Record<RetailerId, StorePrice>> } {
  const outright = v.offers.filter((o) => o.kind !== "plan");
  const cheapest = (outright.find((o) => o.inStock && o.price === v.bestPrice) ?? outright[0])?.retailer;
  const stores = getStoreSeries(p)[v.id] ?? {};
  const check = priceCheck({ price: v.bestPrice, best: getSeries(p)[v.id] ?? [], stores, cheapest, storeName: (r) => RETAILERS[r].name, today: catalogDay(regionOfProduct(p)) });
  const was: Partial<Record<RetailerId, WasCheck>> = {};
  for (const o of outright) {
    const w = wasCheck(o, stores[o.retailer], RETAILERS[o.retailer].name, catalogDay(regionOfProduct(p)));
    if (w && (!was[o.retailer] || o.price < (outright.find((x) => x.retailer === o.retailer && x.wasPrice === was[o.retailer]!.was)?.price ?? Infinity))) was[o.retailer] = w;
  }
  // Sale or everyday, per store, for that store's cheapest listing of the variant (the row the page shows).
  const kinds: Partial<Record<RetailerId, StorePrice>> = {};
  const cheapestAt = new Map<RetailerId, number>();
  for (const o of outright) cheapestAt.set(o.retailer, Math.min(cheapestAt.get(o.retailer) ?? Infinity, o.price));
  for (const [r, price] of cheapestAt) {
    const k = storePriceKind(price, stores[r], catalogDay(regionOfProduct(p)));
    if (k) kinds[r] = k;
  }
  return { check, was, kinds };
}

/** The checks as a page sends them to the browser: each verdict in full, its chart points for the last 7 days only (lib/history-access.ts). */
export const weekOnly = <T extends { check: PriceCheck }>(checks: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(checks).map(([id, c]) => [id, { ...c, check: { ...c.check, points: weekOfHistory(c.check.points)?.week ?? [] } }]));

/** What the browser needs to list, filter and search phones. */
export interface PhoneSummary {
  slug: string;
  category: CategoryId;
  href: string;
  /** Card subtitle: "128GB – 512GB", '65" · 4K UHD · OLED', "RTX 5070 Ti · 16GB". */
  subtitle: string;
  /** Category specs for filters, e.g. { GPU: "RTX 5070 Ti", "Screen size": '65"' }. */
  facets: Record<string, string>;
  name: string;
  brand: string;
  model: string;
  image?: string;
  bestPrice: number;
  topPrice: number;
  storages: number[];
  retailerCount: number;
  offerCount: number;
  network?: "5G" | "4G";
  foldable?: boolean;
  generation: number;
  /** Biggest saving on any variant vs the dearest retailer or the RRP. */
  saving: number;
  inStock: boolean;
  /** Stores selling it on pre-order today (lib/preorders.ts); 0 once it is simply in stock. */
  preorderStores: number;
  atLowest: boolean;
  /** Model codes the stores name, so search finds "SM-S947B". */
  codes?: string[];
  region?: RegionId;
  /** Today's cheapest new eBay listing, when the daily eBay job found one. */
  ebayPrice?: number;
  /** The store with the cheapest in-stock outright price: set by /api/products only (the saved list), never in a page. */
  bestStore?: string;
  /** Where the card's "Buy at" button goes: the cheapest in-stock outright listing, only when it is the card's own price. */
  buy?: { r: RetailerId; u: string };
}

/** The store selling the product cheapest today, outright and in stock (any variant). */
export function cheapestStore(p: Phone): string | undefined {
  let best: Offer | undefined;
  for (const v of p.variants) for (const o of v.offers) if (o.inStock && o.kind !== "plan" && (!best || o.price < best.price)) best = o;
  return best ? RETAILERS[best.retailer]?.name : undefined;
}

export function summarise(p: Phone): PhoneSummary {
  const deals = p.variants.map((v) => variantDeal(v, wasChecker(p, v)));
  const facets = Object.fromEntries(p.specs.extra ?? []);
  const subtitle =
    p.category === "phones" || p.category === "tablets"
      ? storageRange(p) + (p.category === "tablets" && p.variants.some((v) => v.id.endsWith("cellular")) ? " · Cellular option" : "")
      : (p.specs.extra ?? []).filter(([k]) => ["Screen size", "Resolution", "Panel", "GPU", "Memory", "Processor", "Storage", "Refresh rate"].includes(k)).slice(0, 3).map(([, v]) => v).join(" · ");
  return {
    slug: p.slug,
    category: p.category,
    href: productHref(p),
    subtitle,
    facets,
    name: p.name,
    brand: p.brand,
    model: p.model,
    image: p.image,
    bestPrice: p.bestPrice,
    topPrice: Math.max(...p.variants.map((v) => v.bestPrice)),
    storages: p.variants.map((v) => v.storageGb),
    retailerCount: p.retailerCount,
    offerCount: p.offerCount,
    network: p.specs.network,
    foldable: p.specs.foldable,
    generation: p.generation,
    saving: Math.max(0, ...deals.map((d) => d.saving)),
    inStock: p.variants.some((v) => v.offers.some((o) => o.inStock)),
    preorderStores: preorderStoreCount(p),
    region: p.region,
    ebayPrice: p.ebay?.price,
    atLowest: p.variants.some((v) => v.previousBest !== undefined && v.bestPrice <= (v.lowestEver ?? Infinity) && v.bestPrice < v.previousBest),
    codes: p.codes,
    buy: buyTarget(p),
  };
}

export const getSummaries = (category?: CategoryId, region: RegionId = "au") => getProducts(category, region).map(summarise);

export interface Deal {
  phone: Phone;
  variant: Variant;
  offer: Offer;
  /** Dollars below the reference price. */
  saving: number;
  percent: number;
  reference: number;
  kind: "drop" | "rrp" | "spread";
  label: string;
}

/** Best real saving on a variant: a price drop, a retailer's own sale, or the gap to the dearest shop. */
export function variantDeal(v: Variant, checked?: (o: Offer) => boolean): { saving: number; reference: number; kind: Deal["kind"]; offer: Offer } {
  const outright = v.offers.filter((o) => o.kind !== "plan");
  const live = outright.filter((o) => o.inStock);
  const pool = live.length ? live : outright.length ? outright : v.offers;
  const offer = pool[0];
  let best = { saving: 0, reference: offer.price, kind: "spread" as Deal["kind"], offer };
  if (v.previousBest && v.previousBest > offer.price) {
    best = { saving: v.previousBest - offer.price, reference: v.previousBest, kind: "drop", offer };
  }
  // A "was" price counts only once our own history at that store backs it (`checked`: the store really charged it
  // on an earlier day; US shopper review, 2026-11-06: "−56% off RRP" from RRPs nobody had checked), and then only as
  // far as another store backs it up too, so one inflated RRP can't headline.
  for (const o of pool) {
    if (!o.wasPrice || !checked?.(o)) continue;
    const others = outright.filter((x) => x.retailer !== o.retailer);
    if (!others.length) continue;
    const backed = Math.min(o.wasPrice, Math.max(...others.map((x) => Math.max(x.price, x.wasPrice ?? 0))));
    if (backed - o.price > best.saving && o.price <= offer.price * 1.02) {
      best = { saving: backed - o.price, reference: backed, kind: "rrp", offer: o };
    }
  }
  // Store gap: against what the other stores typically charge, not the single
  // dearest one (a stale listing would make every gap look huge).
  const perStore = new Map<string, number>();
  for (const o of pool) if (o.retailer !== offer.retailer) perStore.set(o.retailer, Math.min(perStore.get(o.retailer) ?? Infinity, o.price));
  if (perStore.size >= 2) {
    const typical = Math.round(median([...perStore.values()]));
    if (typical - offer.price > best.saving) best = { saving: typical - offer.price, reference: typical, kind: "spread", offer };
  }
  // A reference more than twice today's price is a wrong match or a stale listing, not a saving ("Save $1,100" on a
  // $1,099 camera): no deal at all.
  if (best.reference > offer.price * 2) return { saving: 0, reference: offer.price, kind: "spread", offer };
  return best;
}

/** Whether a store's own "was" price on this variant is backed by what we recorded there (price-check.ts wasCheck). */
export function wasChecker(p: Phone, v: Variant): (o: Offer) => boolean {
  const stores = getStoreSeries(p)[v.id] ?? {};
  const today = catalogDay(regionOfProduct(p));
  return (o) => wasCheck(o, stores[o.retailer], RETAILERS[o.retailer]?.name ?? o.retailer, today)?.status === "backed";
}

/**
 * Front-page featuring floor (owner, 2026-11-12: feature the dearer items, they earn more commission per sale).
 * The median best price of a category's multi-store products in one region, so it follows each market's own currency
 * and each category's own price level (never converted, never a hand-typed number). Cheaper products stay listed,
 * searchable and linkable; they are just not featured on the home page.
 */
export function featureFloor(items: { bestPrice: number; retailerCount: number }[]): number {
  const prices = items.filter((p) => p.retailerCount >= 2).map((p) => p.bestPrice);
  return prices.length >= 8 ? median(prices) : 0;
}

/** Home-page ordering: price level first, weighted by how many stores sell it (a comparison needs 2+). */
export function ticketWeight(p: { bestPrice: number; retailerCount: number }): number {
  return p.bestPrice * Math.min(p.retailerCount, 5);
}

export function getDeals(limit = 60, category?: CategoryId, region: RegionId = "au", opts: { pricier?: boolean } = {}): Deal[] {
  const out: Deal[] = [];
  const floors = new Map<string, number>();
  const floorOf = (c: string) => {
    if (!floors.has(c)) floors.set(c, featureFloor(getSummaries(c as CategoryId, region)));
    return floors.get(c)!;
  };
  const $ = (n: number) => money(n, region);
  for (const phone of getProducts(category, region)) {
    // A single store's "RRP" on an old phone is not a deal anyone can check.
    if (phone.retailerCount < 2) continue;
    for (const variant of phone.variants) {
      const d = variantDeal(variant, wasChecker(phone, variant));
      if (d.saving < 20) continue;
      if (opts.pricier && d.offer.price < floorOf(phone.category)) continue;
      const percent = Math.round((d.saving / d.reference) * 100);
      if (percent < 4) continue;
      const label =
        d.kind === "drop"
          ? `Down ${$(d.saving)} this week`
          : d.kind === "rrp"
            ? `${$(d.saving)} below ${RETAILERS[d.offer.retailer]?.name ?? "the store"}'s earlier price`
            : `${$(d.saving)} below the typical store price`;
      out.push({ phone, variant, offer: d.offer, saving: d.saving, percent, reference: d.reference, kind: d.kind, label });
    }
  }
  // One deal per phone: its best variant.
  const byPhone = new Map<string, Deal>();
  const rank = opts.pricier ? (d: Deal) => score(d) + Math.log(d.offer.price + 1) * 8 : score;
  for (const d of out.sort((a, b) => rank(b) - rank(a))) if (!byPhone.has(productHref(d.phone))) byPhone.set(productHref(d.phone), d);
  return [...byPhone.values()].slice(0, limit);
}

/** Percent matters more than dollars, but a $400 saving on a flagship should still rank. */
function score(d: Deal) {
  return d.percent * 2 + Math.sqrt(d.saving) * 3 + (d.kind === "drop" ? 15 : 0) + d.phone.retailerCount * 2;
}

export interface BrandInfo { brand: string; slug: string; count: number; from: number; image?: string; categories: CategoryId[] }
export function getBrands(category?: CategoryId, region: RegionId = "au"): BrandInfo[] {
  const m = new Map<string, Phone[]>();
  for (const p of getProducts(category, region)) m.set(p.brand, [...(m.get(p.brand) ?? []), p]);
  return [...m]
    .map(([brand, ps]) => ({
      brand,
      slug: brand.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      count: ps.length,
      from: Math.min(...ps.map((p) => p.bestPrice)),
      image: ps.find((p) => p.image)?.image,
      categories: [...new Set(ps.map((p) => p.category))],
    }))
    .sort((a, b) => b.count - a.count);
}

export function similarPhones(p: Phone, n = 4): Phone[] {
  return getProducts(p.category, regionOfProduct(p))
    .filter((q) => q.slug !== p.slug && q.image)
    .map((q) => ({ q, d: Math.abs(Math.log(q.bestPrice / p.bestPrice)) - (q.brand === p.brand ? 0.15 : 0) - q.retailerCount * 0.02 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((x) => x.q);
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function fmt(n: number): string {
  return n.toLocaleString("en-AU", { maximumFractionDigits: n % 1 ? 2 : 0, minimumFractionDigits: n % 1 ? 2 : 0 });
}

export function storageRange(p: { storages: number[] } | Phone): string {
  const s = "variants" in p ? p.variants.map((v) => v.storageGb) : p.storages;
  return s.length > 1 ? `${storageLabel(s[0])} – ${storageLabel(s[s.length - 1])}` : storageLabel(s[0]);
}

export const retailerIds = (region: RegionId = "au"): RetailerId[] => activeRetailers(undefined, region).map((r) => r.id);

/**
 * Head-to-head pages worth having: each well-stocked phone against its two
 * closest rivals by price from other brands and its nearest sibling. Slugs are
 * ordered alphabetically so each pair has one URL. Computed once per process (the data only changes
 * with a deploy); callers only filter, find, map or slice the result, never mutate it.
 */
let vsPairs: ReturnType<typeof computeVsPairs> | undefined;
export const getVsPairs = () => (vsPairs ??= computeVsPairs());
function computeVsPairs(): { slug: string; a: Phone; b: Phone }[] {
  // Phones only for now: other categories' head-to-heads need richer specs to say anything useful.
  const pool = getPhones().filter((p) => p.retailerCount >= 3 && p.image);
  const pairs = new Map<string, { slug: string; a: Phone; b: Phone }>();
  const add = (x: Phone, y: Phone) => {
    const [a, b] = [x, y].sort((m, n) => m.slug.localeCompare(n.slug));
    const slug = `${a.slug}-vs-${b.slug}`;
    if (!pairs.has(slug)) pairs.set(slug, { slug, a, b });
  };
  for (const p of pool) {
    const near = (q: Phone) => Math.abs(Math.log(q.bestPrice / p.bestPrice));
    const others = pool.filter((q) => q.slug !== p.slug);
    others.filter((q) => q.brand !== p.brand).sort((a, b) => near(a) - near(b)).slice(0, 2).forEach((q) => add(p, q));
    const sib = others.filter((q) => q.brand === p.brand).sort((a, b) => near(a) - near(b))[0];
    if (sib) add(p, sib);
  }
  return [...pairs.values()];
}
