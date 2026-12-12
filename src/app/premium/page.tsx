import type { Metadata } from "next";
import { PremiumPanel } from "@/components/account/PremiumPanel";
import { PREMIUM_PRICE_LINE } from "@/lib/premium-member";
import { CONTACT_EMAIL } from "@/lib/site";

// Compare Empire Premium (owner, 2026-11-28: accounts and "all the features that users have"). Static; the browser asks the shared
// account service. Comparing prices, the cheapest price, deals and price alerts stay free for everyone.
export const metadata: Metadata = {
  title: "Premium: from US$0.99 for a day",
  description: `Compare Empire Premium: the same account on our other price comparison sites. ${PREMIUM_PRICE_LINE}. Comparing prices stays free.`,
  alternates: { canonical: "/premium" },
  robots: { index: false, follow: true },
};

const LEDE = "Comparing prices stays free, and so do price alerts and today's deals. Premium is for people who use the site a lot and want alerts that follow them.";

export default function PremiumPage() {
  return (
    <div className="container-x max-w-5xl pb-16 pt-5 sm:pt-12">
      {/* THE PLAN IS ON THE FIRST SCREEN (owner, 2026-12-11: "the actual prices and plan and note that premium is increasing is
          at the very top so people can see it without scrolling … it should look like how riftcompare does it"): the plan card
          (the price-rise note, Monthly / Yearly / One-off pass, the price and the button) sits beside the title on a desktop and
          straight under it on a phone, where the sentence follows the card. */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-10">
        <div className="lg:pt-6">
          <p className="eyebrow hidden sm:block">New · one-off passes from US$0.99</p>
          <h1 className="page-title sm:mt-1">Compare Empire Premium</h1>
          <p className="page-lede hidden sm:block">{LEDE}</p>
        </div>
        <PremiumPanel />
      </div>
      <p className="page-lede sm:hidden">{LEDE}</p>
      <div className="prose-ce mt-10">
        <h2>What you get</h2>
        <ul>
          <li><strong>One account.</strong> The same sign-in, and the same Premium, on our other price comparison sites.</li>
        </ul>
        <h2>How it works</h2>
        <p>
          Sign in with Google, Discord or an emailed link (no password), pick monthly or yearly, and pay through Stripe&rsquo;s secure checkout. Or buy a one-off Day, Week or Month pass: charged once, never renews.
          There is no trial: a plan is charged when you subscribe, and you can cancel any time from <strong>Manage billing</strong> on this page. If it lapses, your free alerts keep working.
        </p>
        <h2>What it does not do</h2>
        <p>It never changes which stores are shown, in what order, or hides a price. Every price is the store&rsquo;s own.</p>
        <p>Questions? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
      </div>
    </div>
  );
}
