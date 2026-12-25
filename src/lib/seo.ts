import "server-only";
import { activeCategories, getBrands, getCatalog, getProducts, getSeries, getSummaries, getVsPairs, liveRegions } from "./catalog";
import { getGuides } from "./guides";
import { GTA6_REGIONS } from "./gta6";
import { LEGO_POKEMON_REGIONS, legoPokemonIndexable, legoPokemonSets } from "./lego-pokemon";
import { HOT_TOYS_REGIONS, hotToysIndexable } from "./hot-toys";
import { brandIndexable, latest, productInSitemap, productLastmod } from "./indexing";
import { productFound } from "./search-found";
import { HOME_PATH, PREFIXED_REGIONS, withRegion, type RegionId } from "./region";
import { SITE } from "./site";
import type { CategoryId, Phone } from "./types";
import { withoutOffSeasonSales } from "@/lib/sale-seasons";
import { offeredToGoogle } from "@/lib/sitemap-rules";

/**
 * Which pages go in the sitemap. Every indexable page stays live and crawlable (the /browse pages link to all
 * of them); the sitemap only tells search engines where to start. A new site with ~28K programmatic product pages
 * per region, most sold by one store, looks thin (Search Console, 2026-10-29: impressions peaked and faded within
 * days of the first crawl), so the sitemap lists only products five or more stores compare, or that search already finds
 * (lib/indexing.ts `productForGoogle`, 2026-12-25), brands with one of those, and the head-to-heads of two of them.
 * Pages for shops and partners and out-of-season sales are left out (lib/sitemap-rules.ts). One-store and sold-out products are noindex.
 *
 * lastmod is each page's real last change (lib/indexing.ts `productLastmod`: the last day a price moved), never
 * the build time, and is left out where nothing records one.
 */
export { productInSitemap } from "./indexing";

export interface SitemapEntry { loc: string; lastmod?: string; priority?: number }
const abs = (path: string) => `${SITE}${path === "/" ? "" : path}` || SITE;

const inSitemap = (p: Phone) => productInSitemap(p, productFound(p));

/** The sections of the sitemap index; each becomes /sitemaps/<id>.xml. */
export function sitemapSections(): { id: string; entries: () => SitemapEntry[] }[] {
  const today = new Date().toISOString().slice(0, 10);
  return everySection().map((s) => ({ ...s, entries: () => s.entries().filter((e) => offeredToGoogle(new URL(e.loc).pathname, today)) }));
}

function everySection(): { id: string; entries: () => SitemapEntry[] }[] {
  const au = getCatalog();
  // Pages built from today's prices change with every import; the rest carry no lastmod.
  const lastmod = new Date(au.updatedAt).toISOString();
  const priced = new Set([HOME_PATH.au, "/deals", "/launches", "/gta-6", "/lego-pokemon", "/hot-toys", "/black-friday", "/cyber-monday", "/boxing-day", "/january-sales", "/lunar-new-year", "/price-report", "/compare-prices"]);
  const sections: { id: string; entries: () => SitemapEntry[] }[] = [
    {
      id: "pages",
      entries: () =>
        [HOME_PATH.au, "/deals", "/launches", "/gta-6", ...(legoPokemonIndexable(legoPokemonSets(getSummaries("lego", "au"))) ? ["/lego-pokemon"] : []), ...(hotToysIndexable(getSummaries("lego", "au")) ? ["/hot-toys"] : []), "/black-friday", "/cyber-monday", ...withoutOffSeasonSales(["/boxing-day", "/january-sales"], new Date().toISOString().slice(0, 10)), "/embed", "/price-report", "/is-this-a-good-price", "/categories", "/browse", "/guides", "/brands", "/compare", "/compare-prices", "/about", "/creators", "/network", "/contact", "/how-we-pick-stores", "/stores", "/list-your-store", "/reviews", "/disclosure", "/affiliate-disclosure", "/privacy"].map((p) => ({ loc: abs(p), ...(priced.has(p) ? { lastmod } : {}), priority: p === HOME_PATH.au ? 1 : 0.6 })),
    },
    {
      id: "categories",
      entries: () => [
        ...activeCategories().flatMap((c) => {
          const lm = categoryLastmod(c.id as CategoryId, "au");
          return [
            { loc: abs(c.href), lastmod: lm, priority: 0.9 },
            { loc: abs(`/browse/${c.id}`), lastmod: lm, priority: 0.5 },
            { loc: abs(`/deals/${c.id}`), lastmod: lm, priority: 0.6 },
          ];
        }),
      ],
    },
    { id: "guides", entries: () => getGuides().map((g) => ({ loc: abs(`/guides/${g.slug}`), lastmod: new Date(g.date).toISOString(), priority: 0.8 })) },
    { id: "products-au", entries: () => products("au") },
  ];
  sections.push(
    {
      id: "brands",
      entries: () =>
        getBrands()
          .map((b) => ({ b, ps: getProducts().filter((p) => p.brand === b.brand) }))
          .filter(({ ps }) => brandIndexable(ps))
          .map(({ b, ps }) => ({ loc: abs(`/brands/${b.slug}`), lastmod: latest(ps.map(lastmodOf)), priority: 0.5 })),
    },
    { id: "compare", entries: () => getVsPairs().filter((v) => inSitemap(v.a) && inSitemap(v.b)).map((v) => ({ loc: abs(`/compare/${v.slug}`), lastmod: latest([lastmodOf(v.a), lastmodOf(v.b)]), priority: 0.5 })) },
  );
  for (const r of PREFIXED_REGIONS.filter((x) => liveRegions().includes(x))) {
    const { updatedAt } = getCatalog(undefined, r);
    const lm = new Date(updatedAt).toISOString();
    sections.push(
      {
        id: `${r}-pages`,
        entries: () => [
          ...["/", "/deals", "/launches", ...(GTA6_REGIONS.includes(r) ? ["/gta-6"] : []), ...(LEGO_POKEMON_REGIONS.includes(r) && legoPokemonIndexable(legoPokemonSets(getSummaries("lego", r))) ? ["/lego-pokemon"] : []), ...(HOT_TOYS_REGIONS.includes(r) && hotToysIndexable(getSummaries("lego", r)) ? ["/hot-toys"] : []), "/black-friday", "/cyber-monday", ...withoutOffSeasonSales(["/boxing-day", "/january-sales"], new Date().toISOString().slice(0, 10))].map((p) => ({ loc: abs(withRegion(p, r)), lastmod: lm, priority: p === "/" ? 1 : 0.6 })),
          ...["/stores", "/browse"].map((p) => ({ loc: abs(withRegion(p, r)), priority: 0.6 })),
          // Only categories with at least one strong product (2026-11-06: Canada and Singapore start with a few stores,
          // and a category page listing only one-store products is as thin as those products' own pages).
          ...activeCategories(r).filter((c) => getProducts(c.id as CategoryId, r).some((p) => productInSitemap(p, productFound(p)))).flatMap((c) => {
            const clm = categoryLastmod(c.id as CategoryId, r);
            return [
              { loc: abs(withRegion(`/${c.id}`, r)), lastmod: clm, priority: 0.9 },
              { loc: abs(withRegion(`/browse/${c.id}`, r)), lastmod: clm, priority: 0.5 },
            ];
          }),
        ],
      },
      { id: `products-${r}`, entries: () => products(r) },
    );
  }
  return sections;
}

/** The day a product's page last changed (the last price move), as the sitemap's lastmod. */
const lastmodOf = (p: Phone) => productLastmod(p, getSeries(p));
/** A category page changes whenever one of its products does. */
const categoryLastmod = (category: CategoryId, region: RegionId) => latest(getProducts(category, region).map(lastmodOf));

function products(region: RegionId): SitemapEntry[] {
  return getProducts(undefined, region)
    .filter((p) => productInSitemap(p, productFound(p)))
    .map((p) => ({ loc: abs(withRegion(`/${p.category}/${p.slug}`, region)), lastmod: lastmodOf(p), priority: p.retailerCount >= 5 ? 0.8 : 0.7 }));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
export function urlsetXml(entries: SitemapEntry[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
    .map((e) => `<url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}${e.priority ? `<priority>${e.priority}</priority>` : ""}</url>`)
    .join("\n")}\n</urlset>\n`;
}
/** The index: each child sitemap dated by its newest entry. */
export function indexXml(sections: { id: string; lastmod?: string }[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sections
    .map(({ id, lastmod }) => `<sitemap><loc>${SITE}/sitemaps/${id}.xml</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</sitemap>`)
    .join("\n")}\n</sitemapindex>\n`;
}
export const XML_HEADERS = { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=86400" };
