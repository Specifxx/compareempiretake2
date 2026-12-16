type Model = { slug: string; href: string; brand: string; bestPrice: number; name: string };

// Group outside the client grid so the HTML is useful without a script or a filter.
export function brandDirectory<T extends Model>(products: readonly T[], first: readonly { href: string }[], eligible: ReadonlySet<string>) {
  const seen = new Set(first.map(p => p.href));
  const groups = new Map<string, T[]>();
  for (const p of products) {
    if (seen.has(p.href) || !eligible.has(p.slug) || !(p.bestPrice > 0)) continue;
    seen.add(p.href);
    const brand = p.brand.trim() || "Other brands";
    if (!groups.has(brand)) groups.set(brand, []);
    groups.get(brand)!.push(p);
  }
  for (const items of groups.values()) items.sort((a, b) => a.bestPrice - b.bestPrice || a.name.localeCompare(b.name));
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}
