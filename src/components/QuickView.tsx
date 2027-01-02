"use client";
// The quick view (owner, 2026-10-30: "I really like the kaeyoung quick view pop ups", ported from K Young). A plain
// click on a product card (a[data-qv]) opens this panel at once with what the card already knows (photo, brand,
// model), then fills in the product from /api/products (CDN-cached for a day, the same answer the compare table
// reads). Its order is the owner's sketch (2026-12-28): photo, name and cheapest price on the left; eBay's listing first on the
// right, then the price history, then every store's row, cheapest in stock first. A phone stacks them in the same order. The card stays a real link: crawlers, new tabs and modified clicks go to the product page,
// whose server HTML keeps every price. The card's own buttons (save, compare) keep working.
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Phone } from "@/lib/types";
import { parseHref } from "@/lib/product-refs";
import { useRegionKit } from "@/lib/use-region";
import { defaultVariant, groupByRetailer, OutrightRow, PinnedMarketplaces } from "./PhoneOffers";
import { EbayQuickTile, ebayIsCheapest } from "./EbayListingRow";
import { PriceChart } from "./PriceChart";
import { ebaySearch } from "@/lib/ebay";
import { ShareButton } from "./ShareButton";
import { closeQuickViewUrl, onQuickViewHistory, openQuickViewUrl } from "@/lib/quick-view-url";
import { shareText } from "@/lib/share-link";
import { RETAILERS } from "@/lib/retailers";
import { RegionTag } from "./RegionTag";
import { sized } from "@/lib/image-size";
import { RegionSelect } from "./RegionLine";

interface Head {
  href: string;
  name: string;
  brand: string;
  img: string | null;
}

const cache = new Map<string, Promise<Phone | null>>();
function load(href: string): Promise<Phone | null> {
  let p = cache.get(href);
  if (!p) {
    p = fetch(`/api/products?p=${encodeURIComponent(href)}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ products: Phone[] }>) : null))
      .then((d) => d?.products[0] ?? null)
      .catch(() => null);
    p.then((d) => d || cache.delete(href));
    cache.set(href, p);
  }
  return p;
}
/**
 * What a click or pointer is on: a card's data-qv attributes, or any other link to a product page (owner, 2026-10-31:
 * "whenever I click on any item … a quick view open like K Young"), its path checked by parseHref, with the link's own
 * photo and text until /api/products brings the product's own. Never a card's own buttons (save, compare), a link in
 * the quick view, a link marked data-no-qv (the header's country switcher), or the product's own page.
 */
function headOf(e: Event): Head | null {
  const t = e.target as Element | null;
  if (!t?.closest || t.closest("button")) return null;
  const a = t.closest("a[href]") as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.closest("[role=dialog], [data-no-qv]")) return null;
  if (a.dataset.qv) return { href: a.dataset.qv, name: a.dataset.qvName || "", brand: a.dataset.qvBrand || "", img: a.dataset.qvImg || null };
  const href = a.getAttribute("href")!;
  if (!parseHref(href) || window.location.pathname === href) return null;
  const img = a.querySelector("img");
  const text = (a.textContent || "").replace(/\s+/g, " ").trim();
  return { href, name: img?.alt || (text.length <= 140 ? text : ""), brand: "", img: img?.currentSrc || img?.src || null };
}

export function QuickView() {
  const [head, setHead] = useState<Head | null>(null);
  const [phone, setPhone] = useState<Phone | null | "loading">(null);
  const [vid, setVid] = useState<string | null>(null);

  // The tab's title and description follow the product while its quick view is open (Fiverr review F8, 2026-11-17: the tab kept the list's
  // title); both go back on close. Only the browser's document is touched, never the server's HTML.
  const titleName = head?.name || "";
  useEffect(() => {
    if (!head || !titleName) return;
    const prevTitle = document.title;
    const suffix = prevTitle.includes(" | ") ? prevTitle.slice(prevTitle.lastIndexOf(" | ")) : "";
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = meta?.content;
    document.title = `${titleName} prices${suffix}`;
    if (meta) meta.content = `Compare every store's price for ${titleName}, cheapest first.`;
    return () => {
      document.title = prevTitle;
      if (meta && prevDesc != null) meta.content = prevDesc;
    };
  }, [head, titleName]);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Closing steps back to the list's own URL (lib/quick-view-url.ts); the details link only hides it, and lands on the URL already shown.
  const close = useCallback(() => {
    setHead(null);
    closeQuickViewUrl();
  }, []);
  const hide = useCallback(() => setHead(null), []);

  useEffect(() => {
    // Capture phase on the document: runs before Next's Link, which then sees the click already handled.
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const h = headOf(e);
      if (!h) return;
      e.preventDefault();
      show(h);
      // The product's own link in the address bar while it is open (owner, 2026-11-03), so it can be copied, shared or bookmarked.
      openQuickViewUrl(h.href, h);
    }
    function show(h: Head | null) {
      setHead(h);
      if (!h) return;
      setVid(null);
      setPhone("loading");
      load(h.href).then((d) => setPhone((cur) => (cur === "loading" ? d : cur)));
    }
    // Back closes the pop-up, Forward reopens it.
    const offHistory = onQuickViewHistory<Head>(show);
    // Warm the answer when a mouse rests on a card, so most opens are instant.
    function onOver(e: PointerEvent) {
      const h = e.pointerType === "mouse" ? headOf(e) : null;
      if (h) load(h.href);
    }
    document.addEventListener("click", onClick, true);
    document.addEventListener("pointerover", onOver, { passive: true });
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("pointerover", onOver);
      offHistory();
    };
  }, []);

  // A picked size or colour goes into the link too (the share button already shares it), replacing the pop-up's own entry.
  useEffect(() => {
    if (head && vid) openQuickViewUrl(`${head.href}?v=${vid}`, head);
  }, [head, vid]);

  useEffect(() => {
    if (!head) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [head, close]);

  if (!head) return null;
  const got = phone && phone !== "loading" ? phone : null;
  const name = got?.model || head.name;
  const brand = got?.brand || head.brand;
  const img = head.img || got?.image || null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={name}>
      <button type="button" aria-label="Close" tabIndex={-1} className="qv-backdrop absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={close} />
      <div className="qv-panel relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-line bg-bg-card shadow-2xl sm:rounded-xl">
        <button ref={closeRef} type="button" onClick={close} aria-label="Close" className="absolute right-2 top-2 z-10 grid h-11 w-11 place-items-center rounded-full bg-bg-card/90 text-ink-mute hover:bg-bg-sunk hover:text-ink">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="flex items-start gap-4 border-b border-line p-4 pr-14 sm:p-5 sm:pr-14 lg:block lg:border-b-0 lg:border-r lg:pr-5">
            <div className="img-tile relative h-24 w-24 shrink-0 overflow-hidden rounded-lg lg:aspect-square lg:h-auto lg:w-full">
              {img ? <img src={sized(img, 280)} alt="" className="product-img absolute inset-0 h-full w-full object-contain p-2" /> : <div className="grid h-full place-items-center text-xs text-ink-mute">No image</div>}
            </div>
            <div className="min-w-0 flex-1 lg:mt-4">
              {brand && <div className="text-sm font-semibold text-brand">{brand}</div>}
              <h2 className="mt-0.5 break-words font-display text-lg font-bold leading-snug">{name || <span className="qv-shimmer inline-block h-5 w-48 rounded" />}</h2>
              {got ? <CheapestLine phone={got} vid={vid} /> : phone === "loading" && <span className="qv-shimmer mt-1 block h-7 w-32 rounded" aria-hidden />}
            </div>
          </div>
          <div className="min-w-0 p-4 sm:p-5">
            {phone === "loading" ? (
              <Skeleton />
            ) : phone ? (
              <Prices phone={phone} href={head.href} vid={vid} setVid={setVid} />
            ) : (
              <p className="rounded-lg border border-line p-4 text-sm text-ink-mute lg:mr-12">Prices did not load. The full page has every store&apos;s price.</p>
            )}
          </div>
        </div>
        <div className="border-t border-line p-4 sm:px-5">
          <Link href={phone && phone !== "loading" && vid ? `${head.href}?v=${vid}` : head.href} prefetch={false} onClick={hide} data-quickview-fullpage className="btn-primary flex min-h-11 w-full justify-center text-[15px]">
            See full page: price history and details <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

/** The variant shown and its store rows: one reading for the cheapest line and the table, so they never disagree. */
function pick(phone: Phone, vid: string | null) {
  const variant = phone.variants.find((v) => v.id === vid) ?? defaultVariant(phone);
  const rows = groupByRetailer(variant.offers.filter((o) => o.kind !== "plan"));
  const best = rows[0]?.best;
  return { variant, rows, best, ebayWins: !!phone.ebay && ebayIsCheapest(phone.ebay.price + (phone.ebay.shipping ?? 0), best?.price) };
}

/** The cheapest price beside the name: the row the table below calls the cheapest. Nothing when no store has it. */
function CheapestLine({ phone, vid }: { phone: Phone; vid: string | null }) {
  const { $ } = useRegionKit();
  const { best, ebayWins } = pick(phone, vid);
  if (!best?.inStock) return null;
  const eb = ebayWins ? phone.ebay! : null;
  return (
    <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
      <span className="text-xs text-ink-mute">From</span>
      <span className="price text-xl leading-7">{$(eb ? eb.price : best.price)}</span>
      {eb && !!eb.shipping && <span className="text-xs text-ink-mute">+ {$(eb.shipping)} postage</span>}
    </p>
  );
}

function Prices({ phone, href, vid, setVid }: { phone: Phone; href: string; vid: string | null; setVid: (v: string) => void }) {
  const { $, R, region } = useRegionKit();
  const { variant, rows, best, ebayWins } = pick(phone, vid);
  const plans = new Set(variant.offers.filter((o) => o.kind === "plan").map((o) => o.retailer)).size;
  const mq = `${phone.name}${variant.storageGb ? ` ${variant.label.split(" ·")[0]}` : ""}`;
  const history = phone.history?.[variant.id];
  const phones = phone.category === "phones";
  return (
    <>
      {/* eBay first (owner, 2026-12-28): today's listing with its photo, or the tagged search when there is none. */}
      <EbayQuickTile
        listing={phone.ebay}
        search={ebaySearch(mq, { condition: "new", customid: `p-${phone.category}-${phone.slug}-pinned`, phones, region })}
        product={href}
        money={$}
      />
      {history && history.recorded > 1 && (
        <section className="mb-4" aria-label="Price history">
          <h3 className="mb-1.5 text-sm font-semibold">Price history</h3>
          <PriceChart key={variant.id} history={history} href={href.split(/[?#]/)[0]} variant={variant.id} region={region} compact />
        </section>
      )}
      {phone.variants.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {phone.variants.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setVid(v.id)}
              className={`rounded-xl border px-3 py-1.5 text-left transition ${v.id === variant.id ? "border-brand bg-brand-soft" : "border-line bg-bg-card hover:border-ink/25"}`}
            >
              <div className={`text-sm font-semibold ${v.id === variant.id ? "text-brand" : ""}`}>{v.label}</div>
              <div className="text-xs text-ink-mute">from {$(v.bestPrice)} {R.currency}</div>
            </button>
          ))}
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Every store&apos;s price</h3>
        <RegionSelect place="quickview" path={href.split(/[?#]/)[0]} />
      </div>
      <p className="-mt-1 mb-3 text-xs text-ink-mute">{R.taxNote}</p>
      {rows.length ? (
        // eBay then Amazon rows at the top (owner, 2026-11-17).
        <ol className="space-y-2.5">
          <li><PinnedMarketplaces phone={phone} variantQuery={mq} product={href} cheapest={best?.price} compact part="rows" /></li>
          {rows.map(({ best: o, colours }, i) => (
            <Fragment key={o.retailer}>
              <li>
                <OutrightRow o={o} colours={colours} rank={i} ebayCheapest={i === 0 && ebayWins} best={best} product={href} rrp={variant.rrp} cart={{ title: phone.name, detail: phone.variants.length > 1 || variant.storageGb ? variant.label : null, image: phone.image ?? phone.images[0] ?? null }} />
              </li>
            </Fragment>
          ))}
        </ol>
      ) : (
        <>
          <p className="mb-2.5 rounded-lg border border-line p-4 text-sm text-ink-mute">No store sells this outright today.</p>
          <PinnedMarketplaces phone={phone} variantQuery={mq} product={href} cheapest={best?.price} compact part="rows" />
        </>
      )}
      {plans > 0 && (
        <p className="mt-3 text-xs text-ink-mute">
          Also on a plan at {plans} {plans === 1 ? "carrier" : "carriers"}: the full page compares the repayments.
        </p>
      )}
      <div className="mt-3">
        <ShareButton
          title={phone.name}
          path={`${href}?v=${variant.id}`}
          text={shareText(
            `${phone.name}${phone.variants.length > 1 || variant.storageGb ? ` ${variant.label}` : ""}`,
            rows.filter((r) => r.best.inStock).map((r) => ({ price: r.best.price, store: RETAILERS[r.best.retailer].name })),
            $,
          )}
          className="btn-ghost text-sm"
        />
      </div>
    </>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2.5" aria-label="Loading prices" aria-busy="true">
      <div className="qv-shimmer mb-4 h-32 rounded-lg" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-line p-4">
          <div className="flex-1 space-y-1.5">
            <div className="qv-shimmer h-3.5 w-1/3 rounded" />
            <div className="qv-shimmer h-2.5 w-1/4 rounded" />
          </div>
          <div className="qv-shimmer h-8 w-20 rounded-xl" />
        </div>
      ))}
    </div>
  );
}
