import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("the phone buy bar waits until the price table has scrolled away (owner, 2026-12-22)", async () => {
  const { buyBarShows, BUYBAR_ANCHOR } = await import("../src/components/BuyBarReveal");
  assert.equal(BUYBAR_ANCHOR, "[data-price-table]");
  assert.equal(buyBarShows(null), false, "no table on the page: no bar");
  assert.equal(buyBarShows(900), false, "table still below or on screen");
  assert.equal(buyBarShows(10), false, "table's last rows still showing");
  assert.equal(buyBarShows(-1), true, "table gone above the screen");
  const c = fs.readFileSync("src/components/BuyBarReveal.tsx", "utf8");
  assert.match(c, /data-buybar=\{shown \? "" : "hidden"\}/, "the bottom nav sees a hidden bar as no bar");
  assert.match(c, /inert = !shown/);
});
