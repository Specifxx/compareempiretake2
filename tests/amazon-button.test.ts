// Amazon's buttons are the green "View deal" / "Check on Amazon" (owner, 2027-01-02). The quick view carries a real "See full page" button.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("Amazon's row and its compact button are green like eBay's, never amber (owner, 2027-01-02); rel unchanged", () => {
  assert.doesNotMatch(read("src/app/globals.css"), /\.btn-amazon|#F5A524|\.ad-mark-ebay[^}]*#3665f3/);
  const src = read("src/components/AmazonLink.tsx");
  assert.match(src, /btn-deal inline-flex/);
  assert.match(src, /<RowButton source="amazon" priced=\{!!live\}/);
  assert.equal((src.match(/rel=\{AMAZON_REL\}/g) ?? []).length, 2);
  assert.match(src, /Ad · Paid link/);
});

test("the quick view has a prominent See full page button", () => {
  const src = read("src/components/QuickView.tsx");
  assert.match(src, /data-quickview-fullpage className="btn-primary flex min-h-11 w-full/);
  assert.match(src, /See full page: price history and details/);
});
