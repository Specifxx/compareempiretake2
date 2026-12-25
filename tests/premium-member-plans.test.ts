import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// A MEMBER STILL SEES THE PLANS (owner, 2026-12-17: "we should still have the prices and page home despite saying you're
// premium so people have the option to change plans etc"), on the plan page of 2026-12-25 (components/plans).
const read = (p: string) => readFileSync(p, "utf8");

test("/premium is one plan page for a visitor and a member", () => {
  assert.match(read("src/app/premium/page.tsx"), /<SitePlans /);
  assert.match(read("src/components/premium/SitePlans.tsx"), /<MemberPlans /);
  assert.match(read("src/components/plans/MemberPlans.tsx"), /<PlanPage/);
});

test("only a pass holder may check out again; every other member changes the plan in place or in billing", () => {
  const s = read("src/components/plans/plan-adapter.ts");
  assert.match(s, /canCheckout: source === "pass"/);
  assert.match(s, /upgradeToGold = \(\) => change\(moveToGold\)/);
  assert.match(s, /switchToAnnual = \(\) => change\(moveToAnnual\)/);
});

test("the plan read, the yearly switch and the Gold upgrade go to the shared service's plan route, never to checkout", () => {
  const lib = read("src/lib/premium-member.ts");
  assert.match(lib, /premiumApi\("plan", \{ token \}\)/);
  assert.match(lib, /premiumApi\("plan", \{ token, action: "switch-annual" \}\)/);
  assert.match(lib, /premiumApi\("plan", \{ token, action: "upgrade-gold" \}\)/);
});
