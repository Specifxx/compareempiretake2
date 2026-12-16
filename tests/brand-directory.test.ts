import assert from "node:assert/strict";
import test from "node:test";
import { brandDirectory } from "../src/lib/brand-directory";

const items = Array.from({ length: 130 }, (_, i) => ({
  slug: String(i), href: "/us/cameras/" + i, bestPrice: 200 - i, name: "Camera " + i, brand: i % 2 ? "B" : "A",
}));
test("128 eligible regional links exactly once across the initial grid and directory", () => {
  const eligible = new Set(items.slice(0, 128).map(x => x.slug));
  const first = items.slice(0, 48);
  const groups = brandDirectory([...items, items[64]], first, eligible);
  assert.deepEqual(groups.map(([brand, rows]) => [brand, rows.length]), [["A", 40], ["B", 40]]);
  assert.equal(groups[0][1][0].slug, "126");
  assert.deepEqual(new Set([...first, ...groups.flatMap(([, rows]) => rows)].map(p => p.slug)), eligible);
});
test("no directory when every eligible item is visible or lacks a valid price", () => {
  assert.deepEqual(brandDirectory([items[1], { ...items[2], bestPrice: 0 }], [items[1]], new Set(["1", "2"])), []);
});
