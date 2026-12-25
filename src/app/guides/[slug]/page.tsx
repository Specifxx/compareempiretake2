import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GuideBody } from "@/components/GuideBody";
import { GuideCard } from "@/components/GuideCard";
import { GuideRegionPicker } from "@/components/GuideRegionPicker";
import { categoryHref, getProducts, liveRegions, regionUpdatedAt } from "@/lib/catalog";
import { REGIONS } from "@/lib/region";
import { categoryById } from "@/lib/categories";
import type { CategoryId } from "@/lib/types";
import { ogImage } from "@/lib/og";
import { sized } from "@/lib/image-size";
import { getGuide, getGuides, GUIDE_SECTIONS, guidePhotos, guideToc, relatedGuides } from "@/lib/guides";
import { SITE } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => getGuides().map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = getGuide((await params).slug);
  if (!g) return {};
  const img = guidePhotos(g, 1)[0]?.src;
  // A branded share card (title, section and the hero's photo), like product pages', rather than the bare photo.
  const card = ogImage({ title: g.title, image: img, category: GUIDE_SECTIONS.find((s) => s.id === g.section)?.name });
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { type: "article", title: g.title, description: g.description, images: [{ url: card, width: 1200, height: 630 }] },
  };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = getGuide((await params).slug);
  if (!g) notFound();
  // One post for every region (owner, 2026-11-06): each block is drawn per live region and CSS shows the reader's.
  const ORDER = ["us", "uk", "au", "ca", "sg"];
  const regions = liveRegions().sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const updatedAt = regions.map((r) => regionUpdatedAt(r)).sort().at(-1) ?? new Date().toISOString();
  const checked = new Date(updatedAt).toLocaleDateString("en-US", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
  const toc = guideToc(g);
  const more = relatedGuides(g, 6);
  const section = GUIDE_SECTIONS.find((s) => s.id === g.section)!;
  const cat = categoryById(g.category);
  const catRegions = cat ? regions.map((r) => ({ r, n: getProducts(cat.id as CategoryId, r).length })).filter((x) => x.n > 0) : [];
  const heroImage = guidePhotos(g, 1)[0]?.src;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.title,
      description: g.description,
      datePublished: g.date,
      dateModified: updatedAt.slice(0, 10),
      image: heroImage ? [heroImage] : undefined,
      author: { "@type": "Organization", name: "Compare Empire", url: `${SITE}/about` },
      publisher: { "@type": "Organization", name: "Compare Empire", url: SITE },
      mainEntityOfPage: `${SITE}/guides/${g.slug}`,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Guides", item: `${SITE}/guides` },
        { "@type": "ListItem", position: 2, name: section.name, item: `${SITE}/guides#${section.id}` },
        { "@type": "ListItem", position: 3, name: g.title, item: `${SITE}/guides/${g.slug}` },
      ],
    },
  ];
  const photos = guidePhotos(g);
  return (
    <div className="container-x pt-5 sm:pt-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12">
        <article className="min-w-0 max-w-3xl">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link prefetch={false} href="/guides" className="hover:text-ink">Guides</Link>
            <span aria-hidden>/</span>
            <Link prefetch={false} href={`/guides#${section.id}`} className="hover:text-ink">{section.name}</Link>
          </nav>
          <h1 className="text-[1.875rem] font-bold leading-[1.12] tracking-tight sm:text-[2.75rem]" style={{ textWrap: "balance" }}>{g.title}</h1>
          <p className="mt-3 max-w-[68ch] text-[1.0625rem] leading-relaxed text-ink-soft sm:mt-4 sm:text-lg">{g.description}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line pb-6 text-sm text-ink-mute">
            <span>By the Compare Empire team</span>
            <span>{g.readingMinutes} min read</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-save"><span className="h-1.5 w-1.5 rounded-full bg-save" /> Prices checked {checked}</span>
          </div>
          {photos.length > 0 && (
            <div className="guide-photo mt-6 flex items-center justify-center">
              {photos.map((ph, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- the stores' own photos, hotlinked
                <img key={ph.src} src={sized(ph.src, 184)} alt={ph.alt} loading={i ? "lazy" : "eager"} decoding="async" />
              ))}
            </div>
          )}
          {toc.length >= 3 && (
            <details className="card mt-6 p-4 lg:hidden">
              <summary className="cursor-pointer text-sm font-semibold">In this guide</summary>
              <ol className="mt-3 space-y-2 text-sm text-ink-soft">
                {toc.map((t) => <li key={t.id}><a href={`#${t.id}`} className="hover:text-brand">{t.text}</a></li>)}
              </ol>
            </details>
          )}
          <GuideRegionPicker regions={regions} />
          <div className="mt-8">
            <GuideBody body={g.body} regions={regions} />
          </div>
          <div className="mt-12 max-w-[68ch] rounded-lg border border-line bg-bg-card p-5 text-sm leading-relaxed text-ink-soft">
            <b className="text-ink">How we work:</b> every price in this guide is today&apos;s lowest in-stock price across the stores we check in your country, in your own currency, refreshed every morning, and the tables recalculate with it. Prices are never converted between currencies. Nobody pays to be included or to rank higher. Specs come from the stores&apos; and makers&apos; own listings.{" "}
            <Link prefetch={false} href="/about#how" className="text-brand hover:underline">How Compare Empire works</Link>
          </div>
        </article>
        <aside className="hidden lg:block">
          <div className="sticky top-32 space-y-5">
            {toc.length >= 3 && (
              <nav className="card p-5">
                <div className="eyebrow">In this guide</div>
                <ol className="mt-3 space-y-2.5 text-sm text-ink-soft">
                  {toc.map((t) => <li key={t.id}><a href={`#${t.id}`} className="block leading-snug hover:text-brand">{t.text}</a></li>)}
                </ol>
              </nav>
            )}
            {cat &&
              catRegions.map(({ r, n }) => (
                <Link key={r} prefetch={false} href={categoryHref(cat.id, r)} className={`rg rg-${r} card tile-hover p-5`}>
                  <div className="text-xl">{cat.emoji}</div>
                  <div className="mt-1.5 text-base font-bold leading-snug">Compare every {cat.noun} price</div>
                  <p className="mt-1 text-sm text-ink-soft">{n.toLocaleString("en-US")} products in {cat.name} across {REGIONS[r].adjective} stores, cheapest in stock first.</p>
                  <span className="btn-primary mt-4 w-full py-2 text-xs">Compare {cat.name}</span>
                </Link>
              ))}
          </div>
        </aside>
      </div>
      {more.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl">
          <h2 className="section-title mb-3.5">Keep reading</h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {more.map((m) => <GuideCard key={m.slug} g={m} />)}
          </div>
        </section>
      )}
    </div>
  );
}
