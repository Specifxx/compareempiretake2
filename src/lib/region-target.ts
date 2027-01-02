// Where a region switch goes: the same section, category or product in the other country when it has one (moved out of Header.tsx, 2027-01-02, so the
// small switches on lists, prices and the footer land where the header's menu does).
import type { NavDepartment } from "@/components/Header";
import { HOME_PATH, isNeutralPath, regionOf, REGIONS, withRegion, type RegionId } from "./region";

export type RegionNav = Partial<Record<RegionId, NavDepartment[]>>;

// The header's own menu data, handed over once it has mounted: the small switches read it only when one is used, so no page carries it twice.
let held: RegionNav = {};
export const holdRegionNav = (nav: RegionNav) => {
  held = nav;
};

/** Sections every country has (src/app/<region>/ folders): switching keeps the visitor on the same section. */
const SHARED_SECTIONS = ["deals", "stores", "browse", "launches", "black-friday", "boxing-day", "cyber-monday", "january-sales", "lunar-new-year"];

export function regionTarget(path: string, to: RegionId, nav: RegionNav = held): string {
  if (isNeutralPath(path)) return path;
  const region = regionOf(path);
  const rest = path === HOME_PATH[region] ? "/" : region === "au" ? path : path.slice(REGIONS[region].prefix.length) || "/";
  const [, cat, slug] = rest.split("/");
  const has = (nav[to] ?? []).some((d) => d.categories.some((c) => c.href === withRegion(`/${cat}`, to)));
  if (SHARED_SECTIONS.includes(cat)) return withRegion(`/${cat}`, to);
  if (!has) return withRegion("/", to);
  // A product page goes to the same product in the other country (owner, 2026-12-23: switching sent him home). When
  // that country doesn't sell it, the product route sends the visitor on to its category there (ProductView).
  return slug ? withRegion(`/${cat}/${slug}`, to) : withRegion(`/${cat}`, to);
}
