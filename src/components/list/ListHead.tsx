import type { ReactNode } from "react";
import { getSummaries, type PhoneSummary } from "@/lib/catalog";
import { sized } from "@/lib/image-size";
import type { RegionId } from "@/lib/region";
import type { CategoryId } from "@/lib/types";

type Listed = Pick<PhoneSummary, "name" | "image" | "brand" | "retailerCount">;
export interface Photo {
  src: string;
  name: string;
}

/** The three products fanned beside a list's title: the ones most stores sell, one per brand first. */
export function fanOf(products: readonly Listed[]): Photo[] {
  const withPhoto = products.filter((p) => p.image).sort((a, b) => b.retailerCount - a.retailerCount);
  const brands = new Set<string>();
  const first = withPhoto.filter((p) => !brands.has(p.brand) && brands.add(p.brand));
  const used = new Set<string>();
  return [...first, ...withPhoto.filter((p) => !first.includes(p))]
    .filter((p) => !used.has(p.image!) && used.add(p.image!))
    .slice(0, 3)
    .map((p) => ({ src: p.image!, name: p.name }));
}

/** The top of every list: its title and first words, with three of its own products fanned beside them on a wide window. */
export function ListHead({ photos, children }: { photos: Photo[]; children: ReactNode }) {
  return (
    <div className="list-head">
      <div className="list-words">{children}</div>
      {photos.length === 3 && (
        <div className="list-fan" aria-hidden="true">
          {photos.map((p) => (
            <div key={p.src}>
              <img src={sized(p.src, 184)} alt={p.name} width={184} height={184} decoding="async" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The photo that stands for a category: its product at the most stores. */
export const categoryPhoto = (id: CategoryId, region: RegionId): Photo | undefined => fanOf(getSummaries(id, region))[0];

/** The small round photo inside a pill. */
export function PillPhoto({ photo }: { photo: Photo }) {
  return (
    <span className="pill-photo" aria-hidden="true">
      <img src={sized(photo.src, 32)} alt={photo.name} width={32} height={32} loading="lazy" decoding="async" />
    </span>
  );
}
