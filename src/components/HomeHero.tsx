import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { PhoneSummary } from "@/lib/catalog";
import type { CategoryId } from "@/lib/types";
import { money, type RegionId } from "@/lib/region";
import { sized } from "@/lib/image-size";

/**
 * The home page's hero: ONE FULL SCREEN (owner, 2026-12-25: "just one massive screen, and it filled up the entire screen";
 * DECISIONS.md). The words and the search on a lit stage, `hand` (one real product from each busy category) over a chip wafer,
 * `ways` as a glass bar over its foot. Server components; the light and the motion are globals.css `show:start`.
 */
export function HomeHero({ children, hand, ways }: { children: ReactNode; hand?: ReactNode; ways?: ReactNode }) {
  return (
    <section className="home-hero hero-full">
      <div className="show-stage" aria-hidden="true">
        <div className="show-beam" />
        <div className="show-table" />
      </div>
      <div className="hero-in container-x">{children}</div>
      {hand}
      {ways}
    </section>
  );
}

/** The most wanted product of each of the busiest categories, fanned in 3D on lit cards: each a plain link to its page. */
export function HeroHand({ items, region }: { items: PhoneSummary[]; region: RegionId }) {
  const shown = items.slice(0, items.length >= 5 ? 5 : items.length >= 3 ? 3 : 0);
  if (!shown.length) return null;
  const mid = (shown.length - 1) / 2;
  // The first stands in the middle; the rest go out to its sides.
  const seats = shown.map((_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2) + mid);
  return (
    <ul role="list" className="show-hand" aria-label="Popular today">
      {shown.map((_, n) => shown[seats.indexOf(n)]).map((p, n) => (
        <li key={p.href} style={{ "--i": n - mid, "--a": Math.abs(n - mid) } as CSSProperties}>
          <Link href={p.href} prefetch={false} className="show-card">
            <img src={sized(p.image!, 220)} alt={p.name} width={240} height={240} loading="eager" decoding="async" />
            <span className="show-name">{p.name}</span>
            <span className="show-price">{money(p.bestPrice, region)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const SHAPES: Partial<Record<CategoryId, string>> = {
  phones: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18.5h2",
  laptops: "M5 5h14v10H5zM2.5 19h19",
  tvs: "M3 5h18v12H3zM8 21h8",
  tablets: "M6 3h12a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 18 21H6a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 6 3zM11 18h2",
  headphones: "M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z",
  monitors: "M3 4h18v12H3zM9 20h6M12 16v4",
  consoles: "M7 8h10a5 5 0 0 1 4.5 6.5c-.6 2.6-3 3-4.5 1.2L15.5 14h-7L7 15.7c-1.5 1.8-3.9 1.4-4.5-1.2A5 5 0 0 1 7 8zM8 10.5v2M7 11.5h2M16 11.5h.01",
};
const ANY = "M4 8l8-5 8 5v8l-8 5-8-5zM4 8l8 5 8-5M12 13v8";

/** The six busiest categories, each with its lowest price today. */
export function WaysIn({ ways }: { ways: { id: string; href: string; label: string; line: string }[] }) {
  return (
    <nav aria-label="Busiest categories" className="ways">
      {ways.map((w) => (
        <Link key={w.id} href={w.href} prefetch={false} className="way">
          <span className="way-icon">
            <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={SHAPES[w.id as CategoryId] ?? ANY} />
            </svg>
          </span>
          <span className="min-w-0 max-sm:text-center">
            {w.label}
            <span className="way-line">{w.line}</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
