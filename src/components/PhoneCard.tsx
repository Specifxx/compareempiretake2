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
 * One product in a grid, drawn like a big comparison site's listing (owner, 2026-11-10): photo on white, name,
 * the lowest price and how many stores it was compared across. A click opens the product page (no quick view).
 * Since 2026-12-07 (owner picked the redesign) the card also carries "Buy at <store>": the cheapest in-stock store's own
 * listing, one click from any grid. The card is an article with a stretched link, so the button is a real link of its own.
 */
export function PhoneCard({ p, priority, showCategory }: { p: CardItem; priority?: boolean; showCategory?: boolean }) {
  const pct = p.saving > 0 ? Math.round((p.saving / (p.bestPrice + p.saving)) * 100) : 0;
  const buy = p.buy && RETAILERS[p.buy.r] ? { ...storeLink(p.buy.u, "card"), id: p.buy.r, name: RETAILERS[p.buy.r].name } : null;
  return (
    <article className="card tile-hover group relative flex flex-col overflow-hidden">
      <div className="img-tile pc-plate relative aspect-[4/3.4] border-b border-line/60">
        {p.image ? (
          <img src={sized(p.image, 220)} alt={p.name} loading={priority ? "eager" : "lazy"} className="product-img absolute inset-0 h-full w-full object-contain p-5" />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-ink-mute/50" aria-label="No photo yet">
            <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 18 5-5 4 4 3-3 4 4" /></svg>
          </div>
        )}
        {/* One badge per photo (2026-11-27, the shared design standard): the saving, else "Lowest price yet". */}
        {(pct >= 5 || p.atLowest) && (
          <div className="absolute left-2.5 top-2.5">
            {pct >= 5 ? <span className="pc-badge rounded-[6px] bg-save px-1.5 py-0.5 text-[11px] font-bold text-bg-card">−{pct}%</span> : <span className="pc-badge rounded-[6px] bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-bg-card">Lowest price yet</span>}
          </div>
        )}
        <SaveButton slug={p.href} className="absolute right-2 top-2 z-10" />
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug group-hover:text-brand group-hover:underline">
          <Link href={p.href} prefetch={false} className="after:absolute after:inset-0 after:content-['']">
            {p.brand && !p.model.toLowerCase().startsWith(p.brand.toLowerCase()) ? `${p.brand} ` : ""}{p.model}
          </Link>
        </h3>
        <div className="mt-0.5 line-clamp-1 text-xs text-ink-mute">
          {showCategory && <>{categoryById(p.category)?.name} · </>}
          {p.subtitle}
          {p.foldable && " · Foldable"}
          {p.network === "4G" && " · 4G"}
        </div>
        <div className="mt-auto pt-3">
          <div className="price whitespace-nowrap text-lg leading-none">
            <span className="mr-1 text-xs font-medium text-ink-mute">from</span>
            {money(p.bestPrice, p.region)}
            {p.region && <Currency region={p.region} />}
          </div>
          {/* Two quiet lines, one colour (2026-11-27): how many stores, and eBay's price labelled as eBay's. */}
          <div className="mt-1.5 text-xs text-ink-mute">
            {p.retailerCount} {p.retailerCount === 1 ? "store" : "stores"} compared{p.saving > 0 && pct < 5 ? ` · save ${money(p.saving, p.region)}` : ""}
          </div>
          {p.ebayPrice !== undefined && (
            <div className="mt-0.5 flex items-baseline gap-1 text-xs text-ink-mute">
              <span className="font-semibold text-ink-soft">eBay</span> {money(p.ebayPrice, p.region)}
            </div>
          )}
        </div>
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
            className="btn-primary relative z-10 mt-3 min-h-[2.375rem] w-full gap-1.5 px-2.5 py-2 text-[13px]"
          >
            <span className="truncate">Buy at {buy.name}</span>
            <ExternalIcon className="h-3.5 w-3.5 shrink-0" />
          </a>
          </XpShow>
        )}
        <div className="relative z-10 -mx-2 -mb-2 mt-1 flex justify-start">
          <CompareToggle slug={p.href} />
        </div>
      </div>
    </article>
  );
}
