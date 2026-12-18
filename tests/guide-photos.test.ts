import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

// Owner, 2026-12-18: "make sure all the guides we output have an image thumbnail of an actual product or card or item ... a
// requirement for any guide or blog we write in the future". A guide's thumbnail (GuideCard), header picture and share card
// come from guidePhotos(): its `hero:` products, then the products its blocks name, then the top rows of its [[top]] tables,
// all store product photos from our own data. A guide that resolves to no photo fails here: give it a `hero:`.
const ROOT = process.cwd();
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");

test("every guide has at least one real product photo, with the product's name as alt text", () => {
  const code = `const m = await import(${JSON.stringify(path.join(ROOT, "src/lib/guides.ts"))}); console.log(JSON.stringify(m.getGuides().map((g) => ({ slug: g.slug, photos: m.guidePhotos(g) }))));`;
  const out = execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "--input-type=module", "-e", code], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 });
  const guides = JSON.parse(out) as { slug: string; photos: { src: string; alt: string }[] }[];
  assert.ok(guides.length > 0);
  for (const g of guides) {
    assert.ok(g.photos.length >= 1, `${g.slug}: no product photo (add a hero: product to its front matter)`);
    for (const p of g.photos) {
      assert.match(p.src, /^https:\/\//, `${g.slug}: ${p.src}`);
      assert.ok(p.alt.trim(), `${g.slug}: photo without a product name`);
    }
  }
});

test("the guide card, page header and share card all use guidePhotos", () => {
  assert.match(read("src/components/GuideCard.tsx"), /guidePhotos\(g\)/);
  const page = read("src/app/guides/[slug]/page.tsx");
  assert.match(page, /const img = guidePhotos\(g, 1\)\[0\]\?\.src;/);
  assert.match(page, /ogImage\(\{ title: g\.title, image: img/);
});
