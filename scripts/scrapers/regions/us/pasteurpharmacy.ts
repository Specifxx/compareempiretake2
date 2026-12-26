/** Pasteur Pharmacy (pasteurpharmacy.com): read whole by the one-line Shopify/WooCommerce reader (`auto-shopify.ts`; the owner asked, 2026-12-25). */
import { autoShopify } from "../../auto-shopify";

export const scrapers = autoShopify({
  retailer: "us-pasteurpharmacy",
  base: "https://pasteurpharmacy.com",
  cats: ["hair-care"],
});
