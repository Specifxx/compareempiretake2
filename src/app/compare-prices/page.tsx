import type { Metadata } from "next";
import Link from "next/link";
import { getCatalog, getProducts, productHref } from "@/lib/catalog";
import { money } from "@/lib/region";
import { SITE } from "@/lib/site";
import { CLUSTER_NAMES, COMPARE_DIRECTORY, type CompareCluster } from "@/lib/compare-hub";

// /compare-prices (hub, 2026-12-02): one page listing every Compare Empire compare site, linking to each
// site's new compare landing page (planned URLs only, src/lib/compare-hub.ts), plus the hub's own
// phone and laptop sections. Rendered on request so the counts are today's, held by Vercel's CDN
// (same as the product pages); the data job refreshes prices daily.
// No Mediavine/AdSense/display ads on this page; affiliate destinations are untouched (there are none
// on this page: every outbound link is a sister site or an internal category page).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Compare prices across every Compare Empire site",
  description: "Compare prices across every Compare Empire site: Pokemon, Riftbound, Magic, One Piece and more, plus phones and laptops in Australia, cheapest first.",
  alternates: { canonical: "/compare-prices" },
};

const CLUSTERS: CompareCluster[] = ["cards", "hobby", "tech"];

const FAQ = [
  {
    q: "What is Compare Empire?",
    a: "Compare Empire is a group of price comparison sites run by the same team. Each site compares one kind of product across independent stores and always lists the cheapest price first. This page links to every site's compare page, and to the phones and laptops compared on this site.",
  },
  {
    q: "Do stores pay to rank higher?",
    a: "No. Every site lists the cheapest price first and no store pays to rank higher. That is the rule across the whole group.",
  },
  {
    q: "How often are prices checked?",
    a: "Every day. The phone and laptop prices on this page come from the same daily check as the rest of compareempire.com, and each sister site checks its own stores daily too.",
  },
  {
    q: "Are the prices in Australian dollars?",
    a: "The phone and laptop prices on this page are Australian prices from Australian retailers. Each card and hobby site prices in its own markets; follow its compare page to see the countries it covers.",
  },
  {
    q: "Do prices include delivery?",
    a: "No. Every price on this site is the store's own price before delivery, the way the rest of the site compares them. Check the store for the final delivered price.",
  },
  {
    q: "Is it free? Do I need an account?",
    a: "Yes, it is free, and you do not need an account. Every compare page linked from here is free to use.",
  },
];

function cheapestThree(category: "phones" | "laptops") {
  return getProducts(category, "au")
    .filter((p) => p.bestPrice > 0)
    .sort((a, b) => a.bestPrice - b.bestPrice)
    .slice(0, 3);
}

function retailerCount(category: "phones" | "laptops") {
  const ids = new Set<string>();
  for (const p of getProducts(category, "au")) {
    for (const v of p.variants) for (const o of v.offers) if (o.inStock) ids.add(o.retailer);
  }
  return ids.size;
}

export default function ComparePricesPage() {
  const phones = getProducts("phones", "au");
  const laptops = getProducts("laptops", "au");
  const phoneRetailers = retailerCount("phones");
  const laptopRetailers = retailerCount("laptops");
  const checked = new Date(Math.max(new Date(getCatalog("phones", "au").updatedAt).getTime(), new Date(getCatalog("laptops", "au").updatedAt).getTime())).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const crumbs = [
    { name: "Home", url: SITE },
    { name: "Compare prices", url: `${SITE}/compare-prices` },
  ];
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })) },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Compare Empire compare pages",
      itemListElement: COMPARE_DIRECTORY.filter((s) => s.compareUrl).map((s, i) => ({ "@type": "ListItem", position: i + 1, name: `${s.name}: ${s.label}`, url: s.compareUrl })),
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];

  return (
    <div className="container-x max-w-3xl pt-6 sm:pt-10 pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link prefetch={false} href="/" className="hover:text-ink">Home</Link>
        <span>/</span>
        <span className="text-ink">Compare prices</span>
      </nav>
      <div className="eyebrow mt-4">Every Compare Empire site</div>
      <h1 className="mt-2 page-title">Compare prices across every Compare Empire site</h1>
      <p className="mt-4 text-lg text-ink-soft">
        One page for every price we compare: {phones.length.toLocaleString()} phones across {phoneRetailers} Australian retailers and{" "}
        {laptops.length.toLocaleString()} laptops across {laptopRetailers} Australian retailers on this site, plus the card games, hobby and
        tech sites below. Every price is checked daily, and the cheapest is always first. Prices last checked {checked}.
      </p>
      <p className="mt-3 text-sm text-ink-mute">
        Looking for the full list of sites instead? <Link prefetch={false} href="/network" className="font-semibold text-ink-soft hover:text-ink">All Compare Empire sites →</Link>
      </p>

      {CLUSTERS.map((c) => (
        <section key={c} className="mt-10" aria-labelledby={`compare-${c}`}>
          <h2 id={`compare-${c}`} className="font-display text-2xl font-bold tracking-tight">{CLUSTER_NAMES[c]}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {COMPARE_DIRECTORY.filter((s) => s.cluster === c).map((s) => (
              <li key={s.name} className="card p-4">
                {s.compareUrl ? (
                  <a href={s.compareUrl} rel="nofollow" className="font-semibold hover:underline">Compare {s.label} →</a>
                ) : (
                  <span className="font-semibold">{s.name}</span>
                )}
                <div className="text-sm text-ink-soft">{s.name} · {s.label}</div>
                {s.note ? <div className="mt-1 text-xs text-ink-mute">{s.note}</div> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section id="compare-phone-prices" className="mt-12" aria-labelledby="compare-phone-prices-h">
        <h2 id="compare-phone-prices-h" className="font-display text-2xl font-bold tracking-tight">Compare phone prices</h2>
        <p className="mt-2 text-ink-soft">
          {phones.length.toLocaleString()} phones compared across {phoneRetailers} Australian retailers, outright or on a plan, with the
          cheapest in-stock price first. Prices last checked {checked}.
        </p>
        <ul className="mt-4 space-y-2">
          {cheapestThree("phones").map((p) => (
            <li key={p.slug} className="card flex items-baseline justify-between gap-3 px-4 py-3">
              <Link prefetch={false} href={productHref(p)} className="font-semibold hover:underline">{p.name}</Link>
              <span className="shrink-0 text-sm text-ink-soft">from {money(p.bestPrice, "au")} · {p.retailerCount} {p.retailerCount === 1 ? "store" : "stores"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm">
          <Link prefetch={false} href="/phones" className="font-semibold text-brand hover:underline">All phones →</Link>
          {" · "}
          <Link prefetch={false} href="/compare" className="font-semibold text-brand hover:underline">Compare phones side by side →</Link>
        </p>
      </section>

      <section id="compare-laptop-prices" className="mt-12" aria-labelledby="compare-laptop-prices-h">
        <h2 id="compare-laptop-prices-h" className="font-display text-2xl font-bold tracking-tight">Compare laptop prices</h2>
        <p className="mt-2 text-ink-soft">
          {laptops.length.toLocaleString()} laptops compared across {laptopRetailers} Australian retailers, every configuration listed
          separately so you compare the exact laptop, with the cheapest in-stock price first. Prices last checked {checked}.
        </p>
        <ul className="mt-4 space-y-2">
          {cheapestThree("laptops").map((p) => (
            <li key={p.slug} className="card flex items-baseline justify-between gap-3 px-4 py-3">
              <Link prefetch={false} href={productHref(p)} className="font-semibold hover:underline">{p.name}</Link>
              <span className="shrink-0 text-sm text-ink-soft">from {money(p.bestPrice, "au")} · {p.retailerCount} {p.retailerCount === 1 ? "store" : "stores"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm">
          <Link prefetch={false} href="/laptops" className="font-semibold text-brand hover:underline">All laptops →</Link>
          {" · "}
          <Link prefetch={false} href="/compare" className="font-semibold text-brand hover:underline">Compare laptops side by side →</Link>
        </p>
      </section>

      <section className="mt-12" aria-labelledby="compare-faq-h">
        <h2 id="compare-faq-h" className="font-display text-2xl font-bold tracking-tight">Questions</h2>
        <dl className="mt-3 space-y-4">
          {FAQ.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 text-ink-soft">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
