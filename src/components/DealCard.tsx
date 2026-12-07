import Link from "next/link";
import type { Deal } from "@/lib/catalog";
import { storageLabel } from "@/lib/normalize";
import { RETAILERS } from "@/lib/retailers";
import { TrendDown } from "./icons";
import { RetailerDot } from "./RetailerChip";
import { money, withRegion } from "@/lib/region";
import { sized } from "@/lib/image-size";
import { storeLink } from "@/lib/store-links";
import { ExternalIcon } from "./icons";
import { XpSeen, XpShow } from "./Xp";

// `rank` is kept for callers; every deal now shows its saving on the photo (owner, 2026-11-10 redesign).
export function DealCard({ d }: { d: Deal; rank?: number }) {
  const href = `${withRegion(`/${d.phone.category}/${d.phone.slug}`, d.phone.region ?? "au")}?v=${d.variant.id}`;
  // The deal's own listing, one click away (owner picked the redesign, 2026-12-07): only while it is in stock.
  const buy = d.offer.inStock && d.offer.url ? storeLink(d.offer.url, "deal") : null;
  return (
    <article className="card tile-hover group relative flex min-w-0 gap-3.5 p-3 sm:p-3.5">
      <div className="img-tile relative grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-xl sm:h-28 sm:w-28">
        {d.offer.image || d.phone.image ? (
          <img src={sized(d.offer.image ?? d.phone.image, 220)} alt={d.phone.name} loading="lazy" className="product-img h-full w-full object-contain p-2" />
        ) : null}
        {d.percent > 0 && (
          <span className="absolute left-1.5 top-1.5 rounded bg-save px-1.5 py-0.5 text-[11px] font-bold text-bg-card">−{d.percent}%</span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-save">
          {d.kind === "drop" && <TrendDown className="h-3.5 w-3.5" />}
          {d.label}
        </div>
        <h3 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug group-hover:text-brand group-hover:underline">
          <Link href={href} prefetch={false} className="after:absolute after:inset-0 after:content-['']">
            {d.phone.name} <span className="font-normal text-ink-mute">{storageLabel(d.variant.storageGb)}</span>
          </Link>
        </h3>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-mute">
          <RetailerDot id={d.offer.retailer} className="h-2 w-2" /> {RETAILERS[d.offer.retailer].name}
          {d.offer.colour && <span className="truncate">· {d.offer.colour}</span>}
        </div>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="price text-xl">{money(d.offer.price, d.phone.region)}</span>
          <span className="text-sm text-ink-mute line-through">{money(Math.round(d.reference), d.phone.region)}</span>
          {buy && (
            <XpShow id="c1" arm="on">
              <XpSeen id="c1" />
            <a
              href={buy.href}
              target="_blank"
              rel={buy.rel}
              data-buy={d.offer.retailer}
              data-buy-product={href.split("?")[0]}
              data-buy-price={d.offer.price}
              data-buy-kind="deal-card"
              className="btn-primary relative z-10 ml-auto min-h-[2.25rem] gap-1.5 px-3 py-1.5 text-[13px]"
            >
              Buy <ExternalIcon className="h-3.5 w-3.5" />
            </a>
            </XpShow>
          )}
        </div>
      </div>
    </article>
  );
}
