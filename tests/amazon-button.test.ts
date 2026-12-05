// The compact Amazon button stays amber (owner, 2026-11-18); the Amazon price row's button is the store row's own (owner, 2026-12-05). The quick view carries a real "See full page" button.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

test(".btn-amazon is amber with dark ink in both themes", () => {
  assert.match(read("src/app/globals.css"), /\.btn-amazon \{ @apply border border-\[#B7791F\] bg-\[#F5A524\] text-\[#111111\] hover:bg-\[#DC8A0B\]; \}/);
});

test("the Amazon row's button (priced and Check Amazon) is the store row's own button (owner, 2026-12-05); the compact button keeps .btn-amazon; rel unchanged", () => {
  const src = read("src/components/AmazonLink.tsx");
  assert.equal((src.match(/className="btn-amazon |className=\{`btn-amazon /g) ?? []).length, 1);
  assert.equal((src.match(/rounded-lg bg-brand px-3\.5 py-2 text-sm font-semibold text-brand-ink/g) ?? []).length, 1);
  assert.equal((src.match(/rel=\{AMAZON_REL\}/g) ?? []).length, 2);
  assert.match(src, /Ad · Paid link/);
  assert.match(src, /View on Amazon/);
  assert.match(src, /Check Amazon/);
});

test("the quick view has a prominent See full page button", () => {
  const src = read("src/components/QuickView.tsx");
  assert.match(src, /data-quickview-fullpage className="btn-primary flex min-h-11 w-full/);
  assert.match(src, /See full page: price history and details/);
});
