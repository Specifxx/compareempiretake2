import { MoreRow } from "@/components/MoreRow";
import Link from "next/link";
import { activeCategories, getCatalog, getDeals, type Deal } from "@/lib/catalog";
import { categoryById } from "@/lib/categories";
import type { CategoryId } from "@/lib/types";
import { money, REGIONS, withRegion, type RegionId } from "@/lib/region";
import { rankDeals } from "@/lib/home-demand";
import { readDay, topDealsLine } from "@/lib/price-label";
import { backedOffer } from "@/lib/store-rows";
import { RETAILERS } from "@/lib/retailers";
import { DealCard } from "./DealCard";
import { categoryPhoto, fanOf, ListHead, PillPhoto } from "./list/ListHead";
import { FamilyCluster } from "./FamilyCluster";
import { PartnerOffers } from "./PartnerOffers";
import { NewsletterSignup } from "./NewsletterSignup";
import { blackFriday as bfDate, cyberMonday, holidayFaq, longDate, seasonYear } from "@/lib/black-friday";
import { CORE_SALES, saleHeading, saleIntro, salesInSeason, saleWhen, saleYear, type SaleSlug } from "@/lib/sale-seasons";
import { RegionLine } from "@/components/RegionLine";

/** The deals list for every category, or one. */
export function DealsView({ category, region = "au", blackFriday = false, cyberMonday: cmPage = false, sale }: { category?: CategoryId; region?: RegionId; blackFriday?: boolean; cyberMonday?: boolean; sale?: SaleSlug }) {
  const deals = getDeals(category ? 60 : 90, category, region);
  const { updatedAt } = getCatalog(undefined, region);
  const R = REGIONS[region];
  const drops = deals.filter((d) => d.kind === "drop");
  const rest = deals.filter((d) => d.kind !== "drop");
  // The first line names the deals people open most, each a different product whose price a second store backs up; none, the first card.
  const backed = rankDeals(deals).filter((d) => backedOffer(d.variant.offers)?.price === d.offer.price);
  const line = (d: Deal) => d.phone.name.toLowerCase().split(/\s+/).slice(0, 3).join(" ");
  const named = [backed[0], backed.find((d) => line(d) !== line(backed[0]))].filter((d) => d !== undefined);
  if (!named.length) named.push(...[...drops, ...rest].slice(0, 1));
  const c = category ? categoryById(category) : undefined;
  const tabs = activeCategories(region).filter((x) => getDeals(1, x.id, region).length > 0);
  return (
    <div className="container-x pt-6 sm:pt-10">
      <ListHead photos={fanOf([...backed, ...deals].map((d) => d.phone).map((p) => ({ name: p.name, image: p.image, brand: p.brand, retailerCount: 0 })))}>
        <h1 className="page-title">{sale ? `${saleHeading(sale, saleYear(sale, updatedAt.slice(0, 10))).replace(/ deals /, " tech deals ")}` : blackFriday ? `Black Friday tech deals ${seasonYear(updatedAt.slice(0, 10))}` : cmPage ? `Cyber Monday tech deals ${seasonYear(updatedAt.slice(0, 10))}` : c ? `${c.name} deals` : "Today's deals"}</h1>
        {/* Prices first, then the sale's day and who checked (lib/price-label.ts): often all an AI answer sees of the page. What the sale is
            stands under the deals (SaleAbout). */}
        <p className="page-lede">
          {named.length > 0 && (
            <>
              {topDealsLine({
                region,
                readAt: updatedAt,
                deals: named.map((d) => ({ product: d.phone.name, option: d.variant.label, price: money(d.offer.price, region), store: RETAILERS[d.offer.retailer].name, why: d.label })),
              })}{" "}
            </>
          )}
          {sale && <>{saleWhen(sale, saleYear(sale, updatedAt.slice(0, 10)))} </>}
          {named.length > 0 ? "Real prices Compare Empire checked itself" : `Real prices Compare Empire checked itself on ${readDay(updatedAt, region)}`}: no sponsored spots, no
          &ldquo;was&rdquo; prices we can&apos;t back up.
        </p>
        {blackFriday ? <BlackFridayDates today={updatedAt.slice(0, 10)} region={region} /> : cmPage && <CyberMondayDates today={updatedAt.slice(0, 10)} region={region} />}
        {/* The seasonal sale pages in season: this page is their way in (crawl audit, 2026-12-22: only the sitemap led to them). */}
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {salesInSeason(CORE_SALES, updatedAt.slice(0, 10)).filter((s) => s.slug !== sale).map((s) => (
            <Link key={s.slug} href={withRegion(`/${s.slug}`, region)} prefetch={false} className="font-semibold text-accent hover:underline">{s.linkLabel}</Link>
          ))}
          <Link href="/is-this-a-good-price" prefetch={false} className="font-semibold text-accent hover:underline">Is this a good price?</Link>
        </p>
        <RegionLine />
      </ListHead>
      <MoreRow>
        <nav className="deck-row" aria-label="Deal categories">
          <Link prefetch={false} href={withRegion("/deals", region)} className="type-pill" aria-current={!category ? "page" : undefined}>All deals</Link>
          {tabs.map((t) => {
            const image = categoryPhoto(t.id as CategoryId, region);
            return (
              <Link prefetch={false} key={t.id} href={withRegion(`/deals/${t.id}`, region)} className="type-pill" aria-current={category === t.id ? "page" : undefined}>
                {image && <PillPhoto photo={image} />}
                {t.name}
              </Link>
            );
          })}
        </nav>
      </MoreRow>
      {/* The three kinds of deal, folded away (2026-11-14): same words, in the HTML, one tap to read. */}
      <details className="group mt-3 text-sm text-ink-soft">
        <summary className="inline-flex min-h-[2.5rem] cursor-pointer list-none items-center gap-1.5 font-medium text-ink-mute hover:text-ink [&::-webkit-details-marker]:hidden">
          How we spot a deal <span aria-hidden className="transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none">▾</span>
        </summary>
        <ul className="mt-1 max-w-2xl space-y-1 border-l-2 border-line pl-3 text-xs sm:text-sm">
          <Legend label="Price drop — cheaper than our check a week ago" />
          <Legend label="Below a store's earlier price — one we recorded there" />
          <Legend label="Store gap — vs what other stores typically charge" />
        </ul>
      </details>
      {drops.length > 0 && (
        <section className="mt-8">
          <h2 className="section-title mb-3.5">Price drops this week</h2>
          <div className="deal-wall">{drops.map((d, i) => <DealCard key={`${d.phone.category}/${d.phone.slug}`} d={d} rank={i} />)}</div>
        </section>
      )}
      <section className="mt-10">
        {drops.length > 0 && <h2 className="section-title mb-3.5">Sales and store gaps</h2>}
        {rest.length ? (
          <div className="deal-wall">
            {rest.map((d, i) => <DealCard key={`${d.phone.category}/${d.phone.slug}`} d={d} rank={drops.length ? undefined : i} />)}
          </div>
        ) : (
          <p className="text-sm text-ink-mute">No deals worth calling one today. That&apos;s a result too: prices are where they usually are.</p>
        )}
      </section>
      {sale && <SaleAbout slug={sale} today={updatedAt.slice(0, 10)} place={/^United /.test(R.name) ? `the ${R.name}` : R.name} />}
      {/* One block per page (DECISIONS.md "Sites that grow each other"): the tech sister's camera deals, on the all-category list. */}
      {(blackFriday || cmPage) && <HolidayFaq event={blackFriday ? "black-friday" : "cyber-monday"} today={updatedAt.slice(0, 10)} place={/^United /.test(R.name) ? `the ${R.name}` : R.name} />}
      {!category && <FamilyCluster region={region} />}
      {!category && !blackFriday && !cmPage && !sale && <PartnerOffers region={region} placement="deals" />}
      <div className="mt-12"><NewsletterSignup /></div>
    </div>
  );
}

function Legend({ label }: { label: string }) {
  return <li>{label}</li>;
}

/** The Black Friday page's dates line (DECISIONS.md, "Black Friday page", 2026-11-02). */
function BlackFridayDates({ today, region }: { today: string; region: RegionId }) {
  const y = seasonYear(today);
  const bf = bfDate(y);
  return (
    <>
      <p className="mt-2 text-ink-mute">
        Black Friday is {longDate(bf)} and Cyber Monday is {longDate(cyberMonday(y))} {y}.{today < bf ? " Many stores start their sales earlier." : ""} This page
        updates with every price check through the sales, so bookmark it. We only see what a store asks when we read its prices: check the price on its page before you buy.
      </p>
      <HolidayLinks other={{ href: withRegion("/cyber-monday", region), label: "Cyber Monday deals" }} />
    </>
  );
}

/** The Cyber Monday page's dates line (DECISIONS.md, "Black Friday strip and Cyber Monday page", 2026-11-07). */
function CyberMondayDates({ today, region }: { today: string; region: RegionId }) {
  const y = seasonYear(today);
  const cm = cyberMonday(y);
  return (
    <>
      <p className="mt-2 text-ink-mute">
        Cyber Monday is {longDate(cm)} {y}, the Monday after Black Friday ({longDate(bfDate(y))}).{today < cm ? " Many stores start their sales earlier." : ""} This page
        updates with every price check through the sales, so bookmark it. We only see what a store asks when we read its prices: check the price on its page before you buy.
      </p>
      <HolidayLinks other={{ href: withRegion("/black-friday", region), label: "Black Friday deals" }} />
    </>
  );
}

function HolidayLinks({ other }: { other: { href: string; label: string } }) {
  return (
    <p className="mt-2 text-sm">
      <Link prefetch={false} href={other.href} className="underline">{other.label}</Link> ·{" "}
      <Link prefetch={false} href="/guides/black-friday-2026-real-tech-deals" className="underline">How to tell a real deal from a fake one</Link>
    </p>
  );
}

function HolidayFaq({ event, today, place }: { event: "black-friday" | "cyber-monday"; today: string; place: string }) {
  const y = seasonYear(today);
  return (
    <section className="mt-12 max-w-3xl">
      <h2 className="font-display text-xl font-bold">{event === "black-friday" ? "Black Friday" : "Cyber Monday"} {y}: questions</h2>
      {holidayFaq(event, y, place).map((f) => (
        <div key={f.q} className="mt-3 text-sm">
          <h3 className="font-semibold">{f.q}</h3>
          <p className="text-ink-mute">{f.a}</p>
        </div>
      ))}
    </section>
  );
}

/** What the sale is and how the page works, under its deals (DECISIONS.md, "Seasonal sale pages", 2026-11-02): it opened the page until
 *  2026-12-22, and stood between the heading and the first price. */
function SaleAbout({ slug, today, place }: { slug: SaleSlug; today: string; place: string }) {
  return (
    <p className="mt-10 max-w-3xl text-sm text-ink-mute">
      {saleIntro(slug, saleYear(slug, today), place)} This page updates with every price check through the sales, so bookmark it. We only see what a store asks
      when we read its prices: check the price on its page before you buy.
    </p>
  );
}
