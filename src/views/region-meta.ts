import type { Metadata } from "next";
import { activeRetailers, getProducts, historyMature } from "@/lib/catalog";
import { ogImage } from "@/lib/og";
import { pickShareProduct, sharePhotos } from "@/lib/share-rows";
import type { CategoryId } from "@/lib/types";
import { HOME_PATH, REGION_IDS, REGIONS, withRegion, withXDefault, type RegionId } from "@/lib/region";

/** A region goes live once it has products; until then its pages 404. */
export const regionLive = (region: RegionId) => getProducts(undefined, region).length > 0;

const IN: Record<RegionId, string> = { au: "Australia", us: "the US", uk: "the UK", ca: "Canada", sg: "Singapore" };

/** hreflang alternates for the home page across live regions; x-default is the root (the US home). */
export const homeLanguages = () => ({ ...Object.fromEntries(REGION_IDS.filter(regionLive).map((r) => [REGIONS[r].hreflang, HOME_PATH[r]])), "x-default": "/" });

// The home card leads with a product everyone recognises, with three more kinds of product under the headline.
const HERO_CATEGORIES: CategoryId[] = ["phones", "tvs", "laptops", "headphones", "consoles", "tablets"];
const EXTRA_CATEGORIES: CategoryId[] = ["tvs", "headphones", "coffee-machines", "laptops", "cameras", "phones"];

/** The home page's share card: "Compare prices.", the store count, and one real product's store prices. */
export function homeCard(region: RegionId, stores: number): string {
  let hero: ReturnType<typeof pickShareProduct> = null;
  for (const c of HERO_CATEGORIES) if ((hero = pickShareProduct(getProducts(c, region)))) break;
  hero ??= pickShareProduct(getProducts(undefined, region));
  const extra = EXTRA_CATEGORIES.filter((c) => c !== hero?.p.category)
    .flatMap((c) => sharePhotos(getProducts(c, region), 1))
    .slice(0, 3);
  return ogImage({ kind: "home", title: "Compare prices", stores, region, product: hero?.p.name, image: hero?.p.image, rows: hero?.rows, extra });
}

export function regionHomeMetadata(region: RegionId): Metadata {
  const R = REGIONS[region];
  const stores = activeRetailers(undefined, region).length;
  // The root names no country (owner, 2026-11-01: "if anything, no region at all"); its stores are American.
  // 60 characters or fewer, keyword first, brand last (SEO audit, 2026-11-03: the AU title ran to 76 and was cut off).
  const title = region === "us" ? "Tech Price Comparison: Phones, Laptops, TVs | Compare Empire" : `Compare Tech Prices in ${IN[region]} | Compare Empire`;
  const description = `Phones, laptops, TVs, headphones and more: every price at ${stores} ${R.adjective} stores, checked daily${historyMature(region) ? ", with price history to spot fake sales" : ", cheapest in-stock first"} in ${IN[region]}.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: HOME_PATH[region], languages: homeLanguages() },
    openGraph: { type: "website", siteName: "Compare Empire", title, description, images: [{ url: homeCard(region, stores), width: 1200, height: 630 }] },
  };
}

/**
 * hreflang alternates for a hub that exists in every live region at withRegion(path) (deals, browse), or only where
 * `has` says so (a category's deals or A–Z list). Lets the browser move a visitor to their own region's copy.
 */
export function hubLanguages(path: string, has: (r: RegionId) => boolean = () => true): Record<string, string> | undefined {
  const langs = withXDefault(Object.fromEntries(REGION_IDS.filter((r) => regionLive(r) && has(r)).map((r) => [REGIONS[r].hreflang, withRegion(path, r)])));
  return Object.keys(langs).length > 1 ? langs : undefined;
}
