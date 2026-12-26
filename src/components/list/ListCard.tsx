import Link from "next/link";
import { getProducts } from "@/lib/catalog";
import type { Category } from "@/lib/categories";
import { sized } from "@/lib/image-size";
import type { RegionId } from "@/lib/region";
import type { CategoryId } from "@/lib/types";
import { categoryPhoto } from "./ListHead";

/** A category in a list of categories: the photo of its most-stocked product, its name and how many products it holds. */
export function ListCard({ c, href, region, id }: { c: Category; href: string; region: RegionId; id?: string }) {
  const image = categoryPhoto(c.id as CategoryId, region);
  return (
    <Link prefetch={false} id={id} href={href} className="line-card scroll-mt-24" data-k={c.department}>
      <div>{image && <img src={sized(image.src, 88)} alt={c.name} loading="lazy" decoding="async" className="kit-im" />}</div>
      <span className="line-words">
        <b>{c.name}</b>
        <span>{getProducts(c.id as CategoryId, region).length.toLocaleString()} products</span>
      </span>
    </Link>
  );
}
