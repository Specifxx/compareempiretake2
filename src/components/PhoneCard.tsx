import Link from "next/link";
import type { CardItem } from "@/lib/browse";
import { categoryById } from "@/lib/categories";
import { CompareToggle } from "./CompareToggle";
import { SaveButton } from "./SaveButton";
import { money } from "@/lib/region";
import { Currency } from "./RegionTag";
import { sized } from "@/lib/image-size";
import { RETAILERS } from "@/lib/retailers";
import { storeLink } from "@/lib/store-links";
import { ExternalIcon } from "./icons";
import { XpSeen, XpShow } from "./Xp";

/**
 * One product in a grid, drawn like a big comparison site's listing (owner, 2026-11-10): its photo on a lit plate with no box around it (2026-12-25), name,
 * the lowest price and how many stores it was compared across. A click opens the product page (no quick view).
 * Since 2026-12-07 (owner picked the redesign) the card also carries "Buy at <store>": the cheapest in-stock store's own
 * listing, one click from any grid. The card is an article with a stretched link, so the button is a real link of its own.
 */
export function PhoneCard({ p, priority, showCategory }: { p: CardItem; priority?: boolean; showCategory?: boolean }) {
  const pct = p.saving > 0 ? Math.round((p.saving / (p.bestPrice + p.saving)) * 100) : 0;
  const buy = p.buy && RETAILERS[p.buy.r] ? { ...storeLink(p.buy.u, "card"), id: p.buy.r, name: RETAILERS[p.buy.r].name } : null;
  return (
    <article className="card kit group" data-k={categoryById(p.category)?.department}>
      <div className="kit-i">
        {p.image ? (
          <img src={sized(p.image, 220)} alt={p.name} loading={priority ? "eager" : "lazy"} decoding="async" className="kit-im" />
        ) : (
          <div className="kit-ph" aria-label="No photo yet">
            <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 18 5-5 4 4 3-3 4 4" /></svg>
          </div>
        )}
        {/* One badge per photo (2026-11-27, the shared design standard): the saving, else "Lowest price yet". */}
        {pct >= 5 ? <span className="kit-off">−{pct}%</span> : p.atLowest ? <span className="kit-off kit-low">Lowest price yet</span> : null}
        <SaveButton slug={p.href} className="absolute right-2 top-2 z-10" />
      </div>
      <div className="kit-b">
        <h3 className="kit-n">
          <Link href={p.href} prefetch={false} className="after:absolute after:inset-0 after:content-['']">
            {p.brand && !p.model.toLowerCase().startsWith(p.brand.toLowerCase()) ? `${p.brand} ` : ""}{p.model}
          </Link>
        </h3>
        <div className="kit-h">
          {showCategory && <>{categoryById(p.category)?.name} · </>}
          {p.subtitle}
          {p.foldable && " · Foldable"}
          {p.network === "4G" && " · 4G"}
        </div>
        <div className="kit-r">
          <div className="price whitespace-nowrap">
            <span className="mr-1 text-xs font-medium text-ink-mute">from</span>
            {money(p.bestPrice, p.region)}
            {p.region && <Currency region={p.region} />}
          </div>
          {/* Two quiet lines, one colour (2026-11-27): how many stores, and eBay's price labelled as eBay's. */}
          <div>
            {p.retailerCount} {p.retailerCount === 1 ? "store" : "stores"} compared{p.saving > 0 && pct < 5 ? ` · save ${money(p.saving, p.region)}` : ""}
          </div>
          {p.ebayPrice !== undefined && (
            <div>
              <span className="font-semibold text-ink-soft">eBay</span> {money(p.ebayPrice, p.region)}
            </div>
          )}
        </div>
      </div>
      <div className="kit-foot">
        {buy && (
          <XpShow id="c1" arm="on">
            <XpSeen id="c1" />
          <a
            href={buy.href}
            target="_blank"
            rel={buy.rel}
            data-buy={buy.id}
            data-buy-product={p.href}
            data-buy-price={p.bestPrice}
            data-buy-kind="card"
            className="btn-primary relative z-10 min-h-[2.5rem] min-w-0 gap-1.5 px-2.5 py-2 text-[13px]"
          >
            <span className="truncate">Buy at {buy.name}</span>
            <ExternalIcon className="h-3.5 w-3.5 shrink-0" />
          </a>
          </XpShow>
        )}
        <div className="relative z-10 -mx-2 flex justify-start">
          <CompareToggle slug={p.href} />
        </div>
      </div>
    </article>
  );
}
