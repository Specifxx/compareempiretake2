import type { Offer, Phone, Variant } from "./types";

/**
 * What a shopper can buy today and for how much, one row per store (DECISIONS.md, 2026-12-22 "The home and sale pages open with a
 * price, a store and a day"). Pure; tests/store-rows.test.ts pins it.
 */

/** One option's in-stock outright prices, cheapest first, one per store. */
export function storeRows(offers: readonly Offer[]): Offer[] {
  const seen = new Set<string>();
  return offers
    .filter((o) => o.kind !== "plan" && o.inStock && o.price > 0)
    .sort((a, b) => a.price - b.price)
    .filter((o) => !seen.has(o.retailer) && seen.add(o.retailer));
}

/** How much more the next store may ask before the cheapest price stands alone: a fifth. */
const NEXT_STORE = 1.2;

/**
 * An option's cheapest offer, when a second store sells the same option for at most a fifth more; nothing otherwise. A lone low price
 * is the likeliest one to be a misread listing, so a page never opens with it. A pre-order is not a price to buy at today.
 */
export function backedOffer(offers: readonly Offer[]): Offer | undefined {
  const [first, second] = storeRows(offers.filter((o) => !o.preorder));
  return first && second && second.price <= first.price * NEXT_STORE ? first : undefined;
}

/** The first of `products`, in the order given, whose own lowest price a second store backs up. */
export function firstBacked<P extends Pick<Phone, "variants" | "bestPrice">>(products: readonly P[]): { product: P; option: string; offer: Offer } | undefined {
  for (const product of products) {
    for (const v of product.variants) {
      const offer = backedOffer(v.offers);
      if (offer && offer.price === product.bestPrice) return { product, option: v.label, offer };
    }
  }
  return undefined;
}

/** A product's own lowest price: its cheapest option in stock. A sold-out option's price counts only when every option is sold out. */
export function lowestBuyable(variants: readonly Pick<Variant, "offers" | "bestPrice">[]): number {
  const live = variants.filter((v) => v.offers.some((o) => o.inStock && o.kind !== "plan"));
  return Math.min(...(live.length ? live : variants).map((v) => v.bestPrice));
}
