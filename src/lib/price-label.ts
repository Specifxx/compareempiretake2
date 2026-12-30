import { REGIONS, type RegionId } from "./region";
import { SITE_NAME } from "./site";

/**
 * The words around a price: which country, which day, and who checked (DECISIONS.md, 2026-12-22 "The price line says where,
 * when and who checked"). An AI answer often has only a page's title and its first 200 or so characters to go on, so the
 * line under the heading must hold all of it. Pure; tests/price-label.test.ts pins it.
 */

/** How a sentence says the country. */
export const IN_REGION: Record<RegionId, string> = { au: "in Australia", us: "in the US", uk: "in the UK", ca: "in Canada", sg: "in Singapore" };

/** The day a price was read, in the region's own clock and wording: "22 December 2026", "December 22, 2026". Empty when unknown. */
export function readDay(iso: string | undefined, region: RegionId): string {
  const d = new Date(iso ?? "");
  if (Number.isNaN(d.getTime())) return "";
  const { locale, timeZone } = REGIONS[region];
  return d.toLocaleDateString(locale, { timeZone, day: "numeric", month: "long", year: "numeric" });
}

/** The small line over a product's price: "Lowest price in Australia on 22 December 2026 · 256GB · Compare Empire checked 8 stores". */
export function priceLabel(o: { region: RegionId; readAt?: string; variant?: string; stores: number; inStock: boolean }): string {
  const day = readDay(o.readAt, o.region);
  const stores = `${SITE_NAME} checked ${o.stores} ${o.stores === 1 ? "store" : "stores"}`;
  return [
    `${o.inStock ? "Lowest price" : "Lowest listed price"} ${IN_REGION[o.region]}${day ? ` on ${day}` : ""}`,
    o.variant,
    o.stores > 0 ? `${stores}${o.inStock ? "" : ", none in stock"}` : "",
  ].filter(Boolean).join(" · ");
}

/** A category page's first sentence: "152 products across 7 Australian stores, from $618 (Compare Empire, checked 22 December 2026)." */
export function categoryLine(o: { region: RegionId; products: number; stores: number; from: string | null; readAt?: string }): string {
  const day = readDay(o.readAt, o.region);
  const what = `${o.products.toLocaleString("en-US")} ${o.products === 1 ? "product" : "products"} across ${o.stores} ${REGIONS[o.region].adjective} ${o.stores === 1 ? "store" : "stores"}`;
  return `${what}${o.from ? `, from ${o.from}` : ""} (${SITE_NAME}${day ? `, checked ${day}` : ""}).`;
}

/** One thing a page's first line names: the product, the option when it has one, and the store's price. */
export interface NamedPrice {
  product: string;
  /** "256GB". "Standard" is no option, and one the name already says is not said twice. */
  option?: string;
  price: string;
  store: string;
}
const called = (o: Pick<NamedPrice, "product" | "option">) =>
  o.option && !/^standard$/i.test(o.option) && !o.product.toLowerCase().includes(o.option.toLowerCase()) ? `${o.product} (${o.option})` : o.product;

/** A home page's first sentence: "Cheapest Apple iPhone 17 Pro (256GB) in US stores on December 21, 2026: $1,139.99." No store is named (owner, 2026-12-30). */
export function homeLine(o: Omit<NamedPrice, "store"> & { region: RegionId; readAt?: string }): string {
  const day = readDay(o.readAt, o.region);
  return `Cheapest ${called(o)} in ${REGIONS[o.region].adjective} stores${day ? ` on ${day}` : ""}: ${o.price}.`;
}

/** A deals or sale page's first sentence, one or two deals in words: "Top deals in Australia on 22 December 2026: <product>, $1,098 at
 *  The Good Guys, $476 below the typical store price; <product>, $2,445 at JB Hi-Fi, down $1,532 this week." */
export function topDealsLine(o: { region: RegionId; readAt?: string; deals: readonly (NamedPrice & { why: string })[] }): string {
  const day = readDay(o.readAt, o.region);
  const each = o.deals.map((d) => `${called(d)}, ${d.price} at ${d.store}, ${d.why.replace(/^D(?=own )/, "d")}`);
  return `Top ${each.length > 1 ? "deals" : "deal"} ${IN_REGION[o.region]}${day ? ` on ${day}` : ""}: ${each.join("; ")}.`;
}
