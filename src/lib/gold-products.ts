// Every product and size on the site with today's store prices, for scripts/gold.ts (lib/gold-source.ts says what counts). Server-only.
import { getProducts } from "./catalog";
import type { GoldProduct } from "./gold-file";
import { goldId, goldOffer, type GoldOffer } from "./gold-source";
import { REGION_IDS } from "./region";

export function goldProducts(): GoldProduct[] {
  return REGION_IDS.flatMap((r) =>
    getProducts(undefined, r).flatMap((p) =>
      p.variants.map((v) => ({
        id: goldId(r, p.category, p.slug, v.id),
        name: p.variants.length > 1 ? `${p.name} ${v.label}` : p.name,
        image: p.image ?? null,
        set: p.brand,
        offers: v.offers.map((o) => goldOffer(o, r)).filter((o): o is GoldOffer => !!o),
      })),
    ),
  );
}
