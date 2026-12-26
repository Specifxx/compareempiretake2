"use client";
import Link from "next/link";
import type { BrandInfo } from "@/lib/catalog";
import { categoryById } from "@/lib/categories";
import { sized } from "@/lib/image-size";

/**
 * The /brands grid. A client component only so the page's RSC payload carries one small row per
 * brand instead of every card's element tree (it was 400 KB of the page's 670 KB); the server
 * still renders every card into the HTML.
 */
export function BrandList({ brands }: { brands: BrandInfo[] }) {
  return (
    <div className="line-up">
      {brands.map((b) => (
        <Link prefetch={false} key={b.slug} href={`/brands/${b.slug}`} className="line-card" data-k={categoryById(b.categories[0])?.department}>
          <div>{b.image && <img src={sized(b.image, 88)} alt={`${b.brand} products`} className="kit-im" loading="lazy" decoding="async" />}</div>
          <span className="line-words">
            <b>{b.brand}</b>
            <span>{b.count} {b.count === 1 ? "product" : "products"} · from ${b.from.toLocaleString("en-AU")}</span>
            <span className="line-clamp-1">{b.categories.map((c) => categoryById(c)?.name).join(" · ")}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
