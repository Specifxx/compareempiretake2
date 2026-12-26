// The sale bar's label follows the clock (Black Friday → Cyber Weekend → Cyber Monday). HolidayStrip is a client component,
// so reading Date.now() in its render gave a CDN-kept page another label in the browser than in its HTML, and React threw
// #418 on every page (QA guard, TCGEmpire #735, 28 Nov 2026). The server's clock comes from the layout; BfModeBar reads the
// browser's clock only after mount.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("HolidayStrip takes the server's clock and never reads Date.now() in render", () => {
  const strip = readFileSync("src/components/HolidayStrip.tsx", "utf8");
  assert.doesNotMatch(strip, /Date\.now\(\)/);
  assert.match(strip, /now: number/);
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /<HolidayStrip [^>]*now=\{Date\.now\(\)\}/);
});
