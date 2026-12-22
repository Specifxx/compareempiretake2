import Link from "next/link";
import { activeCategories, getCatalog, getDeals } from "@/lib/catalog";
import { categoryById } from "@/lib/categories";
import type { CategoryId } from "@/lib/types";
import { money, REGIONS, withRegion, type RegionId } from "@/lib/region";
import { readDay, topDealLine } from "@/lib/price-label";
import { RETAILERS } from "@/lib/retailers";
import { DealCard } from "./DealCard";
import { FamilyCluster } from "./FamilyCluster";
import { PartnerOffers } from "./PartnerOffers";
import { NewsletterSignup } from "./NewsletterSignup";
import { blackFriday as bfDate, cyberMonday, holidayFaq, longDate, seasonYear } from "@/lib/black-friday";
import { CORE_SALES, saleHeading, saleIntro, salesInSeason, saleYear, type SaleSlug } from "@/lib/sale-seasons";

/** The deals list for every category, or one. */
export function DealsView({ category, region = "au", blackFriday = false, cyberMonday: cmPage = false, sale }: { category?: CategoryId; region?: RegionId; blackFriday?: boolean; cyberMonday?: boolean; sale?: SaleSlug }) {
  const deals = getDeals(category ? 60 : 90, category, region);
  const { updatedAt } = getCatalog(undefined, region);
  const R = REGIONS[region];
  const drops = deals.filter((d) => d.kind === "drop");
  const rest = deals.filter((d) => d.kind !== "drop");
  const first = drops[0] ?? rest[0];
  const c = category ? categoryById(category) : undefined;
  const tabs = activeCategories(region).filter((x) => getDeals(1, x.id, region).length > 0);
  return (
    <div className="container-x pt-6 sm:pt-10">
      <div className="max-w-2xl">
        <h1 className="page-title">{sale ? `${saleHeading(sale, saleYear(sale, updatedAt.slice(0, 10))).replace(/ deals /, " tech deals ")}` : blackFriday ? `Black Friday tech deals ${seasonYear(updatedAt.slice(0, 10))}` : cmPage ? `Cyber Monday tech deals ${seasonYear(updatedAt.slice(0, 10))}` : c ? `${c.name} deals` : "Today's deals"}</h1>
        {sale ? <SaleDates slug={sale} today={updatedAt.slice(0, 10)} place={/^United /.test(R.name) ? `the ${R.name}` : R.name} /> : blackFriday ? <BlackFridayDates today={updatedAt.slice(0, 10)} region={region} /> : cmPage && <CyberMondayDates today={updatedAt.slice(0, 10)} region={region} />}
        {/* The first card in words, then who checked and when (lib/price-label.ts): often all an AI answer sees of the page. */}
        <p className="page-lede">
          {first && <>{topDealLine({ region, readAt: updatedAt, product: first.phone.name, price: money(first.offer.price, region), store: RETAILERS[first.offer.retailer].name, why: first.label })}{" "}</>}
          {first ? "Real prices Compare Empire checked itself" : `Real prices Compare Empire checked itself on ${readDay(updatedAt, region)}`}: no sponsored spots, no
          &ldquo;was&rdquo; prices we can&apos;t back up.
        </p>
        {/* The seasonal sale pages in season: this page is their way in (crawl audit, 2026-12-22: only the sitemap led to them). */}
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {salesInSeason(CORE_SALES, updatedAt.slice(0, 10)).filter((s) => s.slug !== sale).map((s) => (
            <Link key={s.slug} href={withRegion(`/${s.slug}`, region)} prefetch={false} className="font-semibold text-accent hover:underline">{s.linkLabel}</Link>
          ))}
          <Link href="/is-this-a-good-price" prefetch={false} className="font-semibold text-accent hover:underline">Is this a good price?</Link>
        </p>
      </div>
      <nav className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:mt-6 sm:px-0" aria-label="Deal categories">
        <Link prefetch={false} href={withRegion("/deals", region)} className={`chip shrink-0 text-xs ${!category ? "chip-on" : ""}`}>All</Link>
        {tabs.map((t) => (
          <Link prefetch={false} key={t.id} href={withRegion(`/deals/${t.id}`, region)} className={`chip shrink-0 text-xs ${category === t.id ? "chip-on" : ""}`}>
            {t.emoji} {t.name}
          </Link>
        ))}
      </nav>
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
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{drops.map((d, i) => <DealCard key={`${d.phone.category}/${d.phone.slug}`} d={d} rank={i} />)}</div>
        </section>
      )}
      <section className="mt-10">
        {drops.length > 0 && <h2 className="section-title mb-3.5">Sales and store gaps</h2>}
        {rest.length ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rest.map((d, i) => <DealCard key={`${d.phone.category}/${d.phone.slug}`} d={d} rank={drops.length ? undefined : i} />)}
          </div>
        ) : (
          <p className="text-sm text-ink-mute">No deals worth calling one today. That&apos;s a result too: prices are where they usually are.</p>
        )}
      </section>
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

/** The seasonal sale pages' opening line (DECISIONS.md, "Seasonal sale pages", 2026-11-02). */
function SaleDates({ slug, today, place }: { slug: SaleSlug; today: string; place: string }) {
  return (
    <p className="mt-2 text-ink-mute">
      {saleIntro(slug, saleYear(slug, today), place)} This page updates with every price check through the sales, so bookmark it. We only see what a store asks
      when we read its prices: check the price on its page before you buy.
    </p>
  );
}
