// What the plan page, the Premium menu and the Gold tools say on THIS site (lib/plans.ts holds what every site shares).
// Only what really ships is listed: price alerts and saved products are free here, so no plan sells them.
import type { CompareGroup, PlanFeature } from "./plans";
import { SITE_NAME } from "./site";

export const PLAN_SITE = {
  key: "ce",
  name: SITE_NAME,
  headline: "Know when to buy, and when to wait",
  subline: "Daily price tools for phones, TVs, laptops and everything else we compare, built from real stores' prices.",
  independence: "We don't sell anything ourselves. Comparing prices stays free for everyone.",
  plansHref: "/premium",
  toolHref: (id: string, _region?: string) => `/premium/${id}`,
  dataUrl: (market: string) => `/api/gold/${market}`,
  /** A row's link already names its own country. */
  itemHref: (href: string, _region?: string) => href,
  kinds: ["sealed"] as const,
  silver: [
    { name: "No Pop-ups", line: "Not one pop-up ad while you are signed in", icon: "shield", href: "/premium" },
    { name: "One Membership", line: "Silver counts on every one of our sites with Premium", icon: "star", href: "/account" },
  ] satisfies PlanFeature[] as PlanFeature[],
  bullets: {
    bronze: ["Compare prices at every store", "Price history on every product", "Price alerts by email", "Top rows of every Premium tool"],
    silver: ["No pop-up ads", "One membership for all our sites with Premium", "200 price alerts on our other price sites", "Supports a free, independent site"],
    gold: ["Everything in Silver", "Movers Board and Momentum Score", "Vanishing Stock and Price Gaps", "Floor Finder, Steady Climbers, Budget Risers", "Brand Heat and Store Match-up", "CSV download of every list"],
    diamond: ["Everything in Gold", "Your prices ranked against every rival", "Stock Gaps: what you should be selling", "Refreshed after every price import", "Verified mark on your store"],
  },
  compare: [
    {
      title: "Prices and alerts",
      rows: [
        { name: "Compare prices at every store", cells: [true, true, true, true] },
        { name: "Price history on every product", cells: [true, true, true, true] },
        { name: "Price alerts by email", cells: [true, true, true, true] },
        { name: "No pop-up ads", cells: [false, true, true, true] },
      ],
    },
  ] as CompareGroup[],
};
