// What the Gold tools read on THIS site (lib/gold-file.ts): every product and size we list, each store's price for it today, and
// how it is linked. In stock and sold outright: phone plans and pre-orders are left out. eBay and Amazon never enter the catalogue
// files these are read from (their terms do not allow a paid tool built on their data). Each country in its own currency.
// The catalogue itself is read in lib/gold-products.ts (server-only).
import { REGION_IDS, REGIONS, withRegion, type RegionId } from "./region";
import { RETAILERS } from "./retailers";
import type { Offer, RetailerId } from "./types";

/** The regions as the shared tools name them: "US" for "us". */
export type GoldMarket = Uppercase<RegionId>;
export interface GoldOffer {
  source: string;
  market: GoldMarket;
  cents: number;
  inStock: boolean;
}
export const upRegion = (r: RegionId) => r.toUpperCase() as GoldMarket;
export const GOLD_MARKETS: readonly GoldMarket[] = REGION_IDS.map(upRegion);
export const GOLD_CURRENCY = Object.fromEntries(REGION_IDS.map((r) => [upRegion(r), REGIONS[r].currency])) as Record<GoldMarket, string>;
/** A cable or a case is not what the tools are for. */
export const GOLD_KIND_MIN = 5000;
/** One row per product and size, in one country: a 128 GB phone and a 256 GB one are two prices. */
export const goldId = (r: RegionId, category: string, slug: string, variant: string) => `${r}/${category}/${slug}/${variant}`;
export const GOLD_HREF = (id: string) => {
  const [region, category, slug] = id.split("/");
  return region in REGIONS ? withRegion(`/${category}/${slug}`, region as RegionId) : "/deals";
};
export const goldStoreName = (key: string) => RETAILERS[key as RetailerId]?.name ?? key;

export const goldOffer = (o: Offer, r: RegionId): GoldOffer | null =>
  o.kind === "plan" ? null : { source: o.retailer, market: upRegion(r), cents: Math.round(o.price * 100), inStock: o.inStock && !o.preorder };
