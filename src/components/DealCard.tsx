import Link from "next/link";
import type { Deal } from "@/lib/catalog";
import { categoryById } from "@/lib/categories";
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
    <article className="card deal group" data-k={categoryById(d.phone.category)?.department}>
      <div className="kit-i">
        {d.offer.image || d.phone.image ? (
          <img src={sized(d.offer.image ?? d.phone.image, 220)} alt={d.phone.name} loading="lazy" className="kit-im" />
        ) : null}
        {d.percent > 0 && (
          <span className="kit-off">−{d.percent}%</span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-save">
          {d.kind === "drop" && <TrendDown className="h-3.5 w-3.5" />}
          {d.label}
        </div>
        <h3 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug">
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
