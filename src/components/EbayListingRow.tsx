import { SPONSORED_REL } from "@/lib/ebay";
import type { Phone } from "@/lib/types";
import { CheckIcon, ExternalIcon } from "./icons";
import { StoreVote } from "./StoreVote";
import { CartAddButton } from "./cart/CartAddButton";
import { buyButtonClass, checkButtonLabel, DEAL_LABEL } from "@/lib/buy-button";

/**
 * A price row's button (owner, 2027-01-02): "View deal", or "Check on eBay / Amazon" where the row has no price; green for those two, grey for
 * every other store. `phone`: the copy under the price on a phone, where the row has no width for a button of its own; `wide`: the one from sm up.
 */
export function RowButton({ source, priced = true, at }: { source: string; priced?: boolean; at?: "phone" | "wide" }) {
  return (
    <span className={`${at === "phone" ? "mt-1.5 inline-flex sm:hidden" : at === "wide" ? "hidden sm:inline-flex" : "inline-flex"} shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold sm:px-3.5 ${buyButtonClass(source)}`}>
      {priced ? DEAL_LABEL : checkButtonLabel(source)} <ExternalIcon className="h-3.5 w-3.5" />
    </span>
  );
}

/**
 * The rows' marks. Since 2026-11-12 (owner: "too many colors … all the colored rows") the pinned eBay and Amazon rows carry no
 * outline: their place on top and their "Ad" label tell them apart. The cheapest store row keeps the one mark, in the savings
 * green (green is the colour of money on this site).
 */
export const PIN_OUTLINE = { ebay: "", amazon: "", cheapest: "ring-1 ring-save/60 bg-save-soft/40" } as const;

/**
 * Today's cheapest matching new eBay listing for a product, from the eBay Browse API (checked daily
 * by scripts/ebay-prices.ts). Pinned above the store rows and drawn exactly like one (owner, 2026-11-01: "blend in"),
 * labelled as an ad, never ranked among them.
 */
/** An eBay price more than 25% under the cheapest store is a wrong product, never the cheapest. */
export const EBAY_MAX_UNDER_STORES = 0.75;

/** Owner, 2026-11-18 (withdrawing "eBay is never the cheapest"): the NEW eBay listing (the daily job takes new Buy It Now only) is the cheapest when
 *  its price with postage is under the cheapest in-stock store's and not more than 25% under it. Then the store's own "Cheapest" tag goes. */
export function ebayIsCheapest(total: number, cheapest: number | undefined): boolean {
  return cheapest !== undefined && total < cheapest && total >= cheapest * EBAY_MAX_UNDER_STORES;
}

export function EbayListingRow({ listing, product, money, cheapest, locale, timeZone, cart }: { listing: NonNullable<Phone["ebay"]>; product: string; money: (n: number) => string; cheapest?: number; locale: string; timeZone: string; /** The cart list (owner, 2026-11-06): like a store row, a manual line on the listing's tagged link. */ cart?: { title: string; detail?: string | null; image?: string | null; currency: string } }) {
  const total = listing.price + (listing.shipping ?? 0);
  const below = cheapest !== undefined && total < cheapest;
  const winner = ebayIsCheapest(total, cheapest);
  const add = cart ? { href: listing.url, productUrl: listing.url, storeName: "eBay", title: cart.title, detail: cart.detail ?? null, priceCents: Math.round(listing.price * 100), currency: cart.currency, image: cart.image ?? null } : null;
  return (
    <a
      href={listing.url}
      target="_blank"
      rel={SPONSORED_REL}
      data-buy="ebay"
      data-buy-kind="ebay-listing"
      data-buy-product={product}
      data-buy-price={listing.price}
      className={`card flex items-center gap-3 p-3.5 transition hover:border-brand/50 sm:gap-4 sm:p-4 ${PIN_OUTLINE.ebay}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 font-semibold">
          <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#E53238] ring-1 ring-black/10" /> eBay
          <span className="rounded-full bg-bg-sunk px-2 py-0.5 text-[10px] font-semibold text-ink-soft">Ad · Paid link · New</span>
          {below && <span className="rounded-full bg-save/15 px-2 py-0.5 text-[10px] font-bold text-save">{winner ? "Cheapest" : "Below the stores"}</span>}
          {/* The thumbs stop the row's link (StoreVote calls preventDefault). */}
          <StoreVote url={listing.url} name="eBay" className="font-normal text-ink-mute" />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-mute">
          <span className="inline-flex items-center gap-1 text-save"><CheckIcon className="h-3.5 w-3.5" /> In stock</span>
          <span className="min-w-0 truncate text-ink-soft" title={listing.title}>
            {listing.seller ? `${listing.seller}${listing.feedback ? ` · ${listing.feedback}% positive` : ""} · ` : ""}
            checked {new Date(listing.checkedAt).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone })}
          </span>
          {add && <CartAddButton inline {...add} className="text-xs sm:hidden" />}
        </div>
      </div>
      <div className="text-right">
        <div className="price text-xl sm:text-2xl">{money(listing.price)}</div>
        <div className="text-[11px] text-ink-mute">{listing.shipping === undefined ? "+ postage" : listing.shipping === 0 ? "Free postage" : `+ ${money(listing.shipping)} postage`}</div>
        <RowButton source="ebay" at="phone" />
      </div>
      {add && <CartAddButton {...add} className="hidden shrink-0 text-ink-mute sm:inline-flex" />}
      <RowButton source="ebay" at="wide" />
    </a>
  );
}

/** When the daily job has no listing for a product: a pinned, labelled search of new eBay listings in the region. */
export function EbaySearchRow({ href, product, sellers }: { href: string; product: string; sellers: string }) {
  return (
    <a href={href} target="_blank" rel={SPONSORED_REL} data-buy="ebay" data-buy-kind="ebay-pinned-search" data-buy-product={product} className={`card flex items-center gap-3 p-3.5 transition hover:border-brand/50 sm:gap-4 sm:p-4 ${PIN_OUTLINE.ebay}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 font-semibold">
          <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#E53238] ring-1 ring-black/10" /> eBay
          <span className="rounded-full bg-bg-sunk px-2 py-0.5 text-[10px] font-semibold text-ink-soft">Ad · Paid link</span>
          <StoreVote url={href} name="eBay" className="font-normal text-ink-mute" />
        </div>
        <div className="mt-1 text-xs text-ink-soft">New, Buy It Now listings {sellers}, cheapest first</div>
      </div>
      <RowButton source="ebay" priced={false} />
    </a>
  );
}

/**
 * The first thing on the right of the quick view (owner, 2026-12-28: "the ad listings ... should be at the very, very top"): today's
 * eBay listing with its own photo, title and price, or, with no listing, a slim search row that claims no price. The price table
 * keeps its own eBay row.
 */
export function EbayQuickTile({ listing, search, product, money, page = false }: { listing?: Phone["ebay"]; search: string; product: string; money: (n: number) => string; /** On the product page (owner, 2026-12-30): the page's own heading and click names. */ page?: boolean }) {
  const kind = page ? "ebay-item" : "ebay-quickview";
  return (
    <section className={page ? undefined : "mb-4"} aria-label="Ad: eBay" data-ad={page ? "item-ebay" : "quickview-ebay"}>
      <div className={`mb-1.5 flex min-h-8 items-center gap-2 ${page ? "" : "lg:pr-12"}`}>
        {page ? <h2 className="font-display text-xl font-bold">Live on eBay</h2> : <h3 className="text-sm font-semibold">eBay</h3>}
        <span className="text-xs text-ink-mute">{listing ? "Ad · live listing" : "Ad"}</span>
        {listing && (
          <a href={search} target="_blank" rel={SPONSORED_REL} data-buy="ebay" data-buy-kind={`${kind}-search`} data-buy-product={product} className="ml-auto whitespace-nowrap text-xs font-semibold text-ink-soft underline-offset-2 hover:text-ink hover:underline">
            More on eBay →
          </a>
        )}
      </div>
      <a
        href={listing?.url ?? search}
        target="_blank"
        rel={SPONSORED_REL}
        data-buy="ebay"
        data-buy-kind={listing ? `${kind}-tile` : `${kind}-search`}
        data-buy-product={product}
        data-buy-price={listing?.price}
        className="flex items-center gap-3 rounded-lg border border-line p-3 transition hover:border-brand/50 sm:gap-4"
      >
        {listing?.image && (
          <span className="img-tile grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-lg sm:h-28 sm:w-28">
            <img src={listing.image} alt={listing.title} width={112} height={112} decoding="async" referrerPolicy="no-referrer" className="product-img h-full w-full object-contain p-1" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          {listing ? (
            <>
              <span className="line-clamp-2 text-sm leading-snug text-ink-soft">{listing.title}</span>
              <span className="price mt-1 block text-xl">{money(listing.price)}</span>
              <span className="block text-xs text-ink-mute">{listing.shipping === undefined ? "+ postage" : listing.shipping === 0 ? "Free postage" : `+ ${money(listing.shipping)} postage`}</span>
              <RowButton source="ebay" at="phone" />
            </>
          ) : (
            <span className="text-sm text-ink-soft">New, Buy It Now listings</span>
          )}
        </span>
        <RowButton source="ebay" priced={!!listing} at={listing ? "wide" : undefined} />
      </a>
    </section>
  );
}
