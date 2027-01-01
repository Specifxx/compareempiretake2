import { DayBar } from "@/components/plans/DayBar";
import Link from "next/link";
import { DealCard } from "@/components/DealCard";
import { ArrowRight } from "@/components/icons";
import { PhoneCard } from "@/components/PhoneCard";
import { SearchBox } from "@/components/SearchBox";
import { getGuides } from "@/lib/guides";
import { GuideCard } from "@/components/GuideCard";
import { catalogDay, comparedCategories, getCatalog, getProduct, historyMature, historySince, liveRegions, getDeals, getSummaries, featureFloor, storeCheckedAt, ticketWeight, type PhoneSummary } from "@/lib/catalog";
import type { CategoryId } from "@/lib/types";
import { money, REGIONS, withRegion, type RegionId } from "@/lib/region";
import { FEATURED } from "@/lib/categories";
import { rankDeals, rankSummaries } from "@/lib/home-demand";
import { PartnerOffers } from "@/components/PartnerOffers";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { HomeRegionPicker } from "@/components/HomeRegionPicker";
import { InlineAds } from "@/components/InlineAds";
import { HotLaunches } from "@/components/HotLaunches";
import { hotLaunches, storePreorders } from "@/lib/launches";
import { ChristmasBanner } from "@/components/season/ChristmasBanner";
import { CreatorsCornerBadge } from "@/components/creators/CreatorsCornerBadge";
import { sized } from "@/lib/image-size";
import { HeroHand, HomeHero, WaysIn } from "@/components/HomeHero";
import { HomeStory, heroTries } from "@/components/home/HomeStory";
import { SearchTries } from "@/components/home/SearchTries";
import { HeroBoard } from "@/components/HeroBoard";
import { homeLine } from "@/lib/price-label";
import { SITE_NAME } from "@/lib/site";
import { firstBacked } from "@/lib/store-rows";

export function HomeView({ region }: { region: RegionId }) {
  const R = REGIONS[region];
  const $ = (n: number) => money(n, region);
  const to = (h: string) => withRegion(h, region);
  const { retailers, updatedAt, phones } = getCatalog(undefined, region);
  const summaries = getSummaries("phones", region);
  const deals = rankDeals(getDeals(18, undefined, region, { pricier: true })).slice(0, 6);
  const stores = retailers.length;
  // Only categories with a real comparison: 2+ stores and a product two of them sell (US shopper review, 2026-11-06).
  // Ordered by what visitors open (FEATURED is the 30-day analytics order, 2026-11-09), the rest after.
  const rank = (id: string) => { const i = FEATURED.indexOf(id as CategoryId); return i < 0 ? 99 : i; };
  const cats = [...comparedCategories(region)].sort((a, b) => rank(a.id) - rank(b.id)).map((c) => {
    const items = getSummaries(c.id as CategoryId, region);
    return { c, count: items.length, from: Math.min(...items.map((p) => p.bestPrice)), image: popularOf(items, 1)[0]?.image, popular: popularOf(items, 4, true) };
  });
  // The hero's hand: the most wanted product of each of the busiest categories, so the five are five different things.
  const hand = cats.map((x) => x.popular.find((p) => p.image)).filter((p): p is PhoneSummary => p !== undefined).slice(0, 5);
  const offers = phones.reduce((n, p) => n + p.offerCount, 0);
  // Dearer products first (owner, 2026-11-12): above the category's median price, ordered by ticket size, falling back
  // to the old stores-first order when too few clear the floor. Cheaper phones stay listed and searchable.
  const phoneFloor = featureFloor(summaries);
  const stocked = summaries.filter((p) => p.retailerCount >= 2 && p.image);
  const pricey = stocked.filter((p) => p.bestPrice >= phoneFloor).sort((a, b) => ticketWeight(b) - ticketWeight(a) || b.generation - a.generation);
  const popular = rankSummaries((pricey.length >= 10 ? pricey : stocked.sort((a, b) => b.retailerCount - a.retailerCount || b.generation - a.generation || b.bestPrice - a.bestPrice)).slice(0, 30)).slice(0, 10);
  // What the first sentence under the heading names: the product people open most, phones first, whose lowest price a second store
  // backs up (lib/store-rows.ts). AI assistants open this page more than any other and often read no further.
  const named = firstBacked([...popular, ...cats.flatMap((c) => c.popular)].map((p) => getProduct(p.category, p.slug, region)).filter((p) => p !== undefined));
  // The "is that sale real?" promise only once the region's history can keep it (lib/catalog.ts HISTORY_CLAIM_DAYS).
  const mature = historyMature(region);
  const since = new Date(`${historySince(region)}T12:00:00Z`).toLocaleDateString(R.locale, { day: "numeric", month: "long", timeZone: "UTC" });
  // The year's big launches (content/launches.ts), dated by the last import, not the build clock.
  const hot = hotLaunches(region, catalogDay(region), getSummaries);
  // ...and whatever the stores opened pre-orders for on their own (lib/preorders.ts), filling the row to four cards.
  const pre = storePreorders(region, catalogDay(region), getSummaries).slice(0, Math.max(0, 4 - hot.length));
  const updated = new Date(updatedAt).toLocaleString(R.locale, { timeZone: R.timeZone, weekday: "long", hour: "numeric", minute: "2-digit" });

  // Laid out like a big comparison site's front page (owner, 2026-11-10, DECISIONS.md "PriceRunner-style redesign"):
  // one plain search band, the categories, today's price drops, then the products people compare most. No floating
  // promos, strips or reviews between the visitor and the products.
  return (
    <div className="home-flow">
      <HomeHero
        hand={<HeroHand items={hand} region={region} />}
        ways={<WaysIn ways={cats.slice(0, 6).map(({ c, from }) => ({ id: c.id, href: to(c.href), label: c.name, line: `from ${$(from)}` }))} />}
      >
        <p className="hero-kicker hero-pill">Price guide · {R.name}</p>
        <h1 className="hero-h1">
          {/* Says what and where (review of 19 Nov 2026: the old "Every store's price, cheapest first." named no category,
              region or reason to trust it over a marketplace); the page title already names phones, laptops and TVs. */}
          Compare {R.adjective} tech prices: <span className="show-ink">phones, laptops, TVs and more</span>
        </h1>
        <p className="hero-sub">
          {named && (
            <>
              {homeLine({
                region,
                readAt: storeCheckedAt(named.product.category, region)[named.offer.retailer] ?? updatedAt,
                product: named.product.name,
                option: named.option,
                price: $(named.offer.price),
              })}{" "}
            </>
          )}
          {mature ? (
            <>{SITE_NAME} saves every price at {stores} {R.adjective} stores, every day. So when one says &ldquo;was {$(1499)}&rdquo;, you can see if it ever was.</>
          ) : (
            <>{SITE_NAME} checks {stores} {R.adjective} stores every morning. Every price saved since {since}.</>
          )}
        </p>
        {/* At every width since 2026-12-26: a phone's header holds the search as a button now. */}
        <div className="hero-search">
          <SearchBox size="lg" />
          <SearchTries words={heroTries()} />
        </div>
        {/* Straight to the products people open most (2026-12-07): real product pages, not searches. */}
        {popular.length >= 4 && (
          <div className="hero-popular mt-4 flex max-w-full min-w-0 items-center gap-2 overflow-x-auto scrollbar-none">
            <span className="shrink-0 text-xs text-ink-mute">Popular</span>
            {popular.slice(0, 5).map((p) => (
              <Link prefetch={false} key={p.href} href={p.href} className="chip shrink-0 rounded-lg py-1 text-[13px]">{p.model}</Link>
            ))}
          </div>
        )}
        {/* The region row, on phones too (owner, 2027-01-01): one line under the search, globals.css `region-strip`. */}
        <div className="region-strip hero-markets">
          <HomeRegionPicker region={region} regions={liveRegions()} />
        </div>
        {/* The creators hub stays above the fold (owner, 2026-11-03), as a quiet link beside the season's one line. */}
        <div className="hero-links mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <ChristmasBanner href={to("/deals")} />
          <CreatorsCornerBadge />
        </div>
      </HomeHero>
      {/* What the site promises, in one line of facts (the trust strip). */}
      <div className="hero-meta border-t border-line/70 bg-bg-sunk/60">
        <ul className="container-x flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 py-2.5 text-xs text-ink-soft sm:text-sm">
          <li className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-save" aria-hidden /> Prices checked {updated}
          </li>
          <li>
            <b className="text-ink">{phones.length.toLocaleString()}</b> products · <b className="text-ink">{offers.toLocaleString()}</b> prices
          </li>
          <li>
            <Link prefetch={false} href={region === "au" ? "/about#retailers" : to("/stores")} className="underline decoration-line underline-offset-4 hover:text-ink">{stores} stores compared</Link>
          </li>
          <li className="hidden sm:list-item">Cheapest in stock first · no paid rankings</li>
          <li>
            <Link prefetch={false} href="/how-we-pick-stores" className="underline decoration-line underline-offset-4 hover:text-ink">How we check prices</Link>
          </li>
        </ul>
      </div>

      {/* A free day of Premium for coming back (owner, 2026-12-30; components/plans/DayBar.tsx): one slim row, as tall in every state. */}
      <div className="container-x"><DayBar place="home" className="pl-daily-home pl-daily-gap" /></div>
      <section className="container-x mt-12">
        <SectionHead title="Popular categories" href={to("/browse")} cta="All categories" />
        <div className="home-cats grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {cats.map(({ c, count, image }) => (
            <Link prefetch={false} key={c.id} href={to(c.href)} className="card tile-hover group flex flex-col items-center px-2 pb-3 pt-3 text-center">
              <div className="img-tile relative h-16 w-16 overflow-hidden rounded-full border border-line/60 sm:h-20 sm:w-20">
                {image && <img src={sized(image, 220)} alt={c.name} loading="lazy" className="product-img absolute inset-0 h-full w-full object-contain p-2.5" />}
              </div>
              <div className="mt-2 text-[13px] font-semibold leading-tight group-hover:text-brand sm:text-sm">{c.name}</div>
              <div className="mt-0.5 text-[11px] text-ink-mute">{count.toLocaleString()} products</div>
            </Link>
          ))}
        </div>
      </section>

      {deals.length > 0 && (
        <section className="container-x mt-10">
          <SectionHead title="Price drops today" sub={mature ? "Real savings: against other stores, a was price we recorded, or last week's price." : "The biggest gaps between stores today, and drops we recorded at the same store."} href={to("/deals")} cta="All deals" />
          {/* Today's widest real price gap, drawn as bars (HeroBoard), beside the drops: the hero's one picture until 25 Dec 2026. */}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
            <HeroBoard deals={getDeals(30, undefined, region, { pricier: true })} updated={updated} />
            <div className="home-deals grid min-w-0 grid-cols-1 gap-2.5 md:grid-cols-2">
              {deals.map((d, i) => <DealCard key={`${d.phone.category}/${d.phone.slug}`} d={d} rank={i} />)}
            </div>
          </div>
        </section>
      )}

      {/* The eBay row, mid-page (owner, 2026-11-27: "not at the very end of the page"): after the drops, before the shelves. */}
      <div className="container-x"><InlineAds only="ebay" pos="home-ebay" /></div>

      {popular.length >= 4 && (
        <section className="container-x mt-10">
          <SectionHead title="Most compared phones" sub="Stocked by the most stores, so the price gap is real." href={to("/phones")} cta="All phones" />
          <Row>
            {popular.map((p, i) => <PhoneCard key={p.href} p={p} priority={i < 4} />)}
          </Row>
        </section>
      )}

      {/* The newest guides, high on the page (owner, 2026-12-20: "blogs and guides are our biggest lever to get visitors"): right
          after the most compared phones, before the launches and shelves; a sideways row on a phone. Was near the bottom. */}
      <section className="container-x mt-10">
        <SectionHead title="Buying guides" sub="The year's big launches, best picks and head-to-heads, with live prices." href="/guides" cta="All guides" />
        <div className="home-guides -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&>*]:w-[78vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto">
          {getGuides().slice(0, 4).map((g) => <GuideCard key={g.slug} g={g} />)}
        </div>
      </section>

      <div className="home-hot mt-10">
        <HotLaunches items={hot} preorders={pre} region={region} />
      </div>

      {/* The Amazon row: after the launches, before the category shelves. */}
      <div className="container-x"><InlineAds only="amazon" pos="home-amazon" /></div>

      {cats.filter(({ c, popular }) => c.id !== "phones" && FEATURED.slice(0, 7).includes(c.id) && popular.length >= 4).map(({ c, popular }) => (
        <section key={c.id} className="home-cat-shelf container-x mt-10">
          <SectionHead title={`Popular ${c.name.toLowerCase()}`} href={to(c.href)} cta={`All ${c.name.toLowerCase()}`} />
          <Row>
            {popular.map((p) => <PhoneCard key={p.href} p={p} />)}
          </Row>
        </section>
      ))}



      <div className="container-x"><PartnerOffers region={region} placement="home" /></div>

      {/* What the site does, shown while the page scrolls: after the ads, the prices and the guides, which stay the page's
          main focus (owner, 2026-12-29). */}
      <HomeStory region={region} categories={cats.map(({ c }) => c.id as CategoryId)} className="container-x mt-12" />

      <section className="container-x mt-12">
        <NewsletterSignup />
      </section>
    </div>
  );
}

/** A row of product cards: swipes sideways on a phone, a grid from md. */
function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0 md:grid md:grid-cols-4 md:overflow-visible lg:grid-cols-5 [&>*]:w-[44vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[30vw] md:[&>*]:w-auto">
      {children}
    </div>
  );
}

function SectionHead({ title, sub, href, cta }: { title: string; sub?: string; href: string; cta: string }) {
  return (
    <div className="mb-3.5 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
        {sub && <p className="sec-sub mt-0.5 text-sm text-ink-mute">{sub}</p>}
      </div>
      <Link prefetch={false} href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:underline">
        {cta} <ArrowRight />
      </Link>
    </div>
  );
}

/** Stocked by the most stores first: that's where the price gap means something. */
function popularOf(items: PhoneSummary[], n: number, pricier = false) {
  if (pricier) {
    const floor = featureFloor(items);
    const top = items.filter((p) => p.image && p.inStock && p.retailerCount >= 2 && p.bestPrice >= floor).sort((a, b) => ticketWeight(b) - ticketWeight(a) || b.generation - a.generation);
    if (top.length >= n) return rankSummaries(top.slice(0, n * 3)).slice(0, n);
  }
  // Demand orders the head (lib/home-rank.ts): the old order is the pool and the fallback.
  const pool = items
    // Sold by two or more stores: a one-store product is not a comparison.
    .filter((p) => p.image && p.inStock && p.retailerCount >= 2)
    .sort((a, b) => b.retailerCount - a.retailerCount || b.offerCount - a.offerCount || b.generation - a.generation)
    .slice(0, n * 3);
  return rankSummaries(pool).slice(0, n);
}
