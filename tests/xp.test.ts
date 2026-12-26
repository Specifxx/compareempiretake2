// The A/B kit (lib/xp.ts, the same file as DexCompare's, MTG Compare's and TCG Prices'), on Compare Empire from 2026-12-08:
// c1, the redesign's buy button on every card held out for half the visitors (DECISIONS.md, 2026-12-07).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { XP_BOOT_SCRIPT, XP_TESTS, buyStages } from "../src/lib/xp";

const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");

test("c1: two arms, the shipped button is the control, 14 days at most", () => {
  const t = XP_TESTS.find((x) => x.id === "c1")!;
  assert.deepEqual([...t.arms], ["on", "off"]);
  const days = (Date.parse(t.end) - Date.parse(t.start)) / 864e5;
  assert.ok(days > 0 && days <= 14);
});

test("the boot script makes Vercel's queue first and tosses a sticky coin", () => {
  const t = XP_TESTS[0];
  const win: Record<string, unknown> = {};
  const ls = new Map<string, string>();
  const styles: string[] = [];
  const ctx = {
    window: win,
    Date: { now: () => Date.parse(t.start) + 3600e3 },
    Math,
    localStorage: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v) },
    document: { createElement: () => ({ setAttribute() {}, textContent: "" }), head: { appendChild: (s: { textContent: string }) => styles.push(s.textContent) } },
  };
  runInNewContext(XP_BOOT_SCRIPT, ctx);
  (win.va as (...a: unknown[]) => void)("event", { name: "xp" });
  assert.equal(JSON.stringify(win.vaq), JSON.stringify([["event", { name: "xp" }]]));
  const arm = ls.get(`xp-${t.id}`)!;
  assert.ok(t.arms.includes(arm));
  assert.ok(styles[0].includes(`[data-xps="${t.id}-${arm}"]{display:contents!important}`));
  runInNewContext(XP_BOOT_SCRIPT, ctx);
  assert.equal(ls.get(`xp-${t.id}`), arm);
});

test("a paid store link is a paid goal", () => {
  assert.deepEqual(buyStages("jbhifi"), ["buy"]);
  assert.deepEqual(buyStages("jbhifi", true), ["buy", "paid"]);
  assert.deepEqual(buyStages("ebay"), ["buy", "paid", "ebay"]);
});

test("wired: boot script and XpRoot in the layout, both card buttons in c1's arm, buy clicks counted", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /__html: XP_BOOT_SCRIPT/);
  assert.match(layout, /<XpRoot \/>/);
  for (const f of ["components/PhoneCard.tsx", "components/DealCard.tsx"]) assert.match(read(f), /<XpShow id="c1" arm="on">\s*<XpSeen id="c1" \/>\s*<a/, f);
  assert.match(read("components/SiteAnalytics.tsx"), /xpBuy\(d\.buy!, props\.paid === 1\)/);
});
