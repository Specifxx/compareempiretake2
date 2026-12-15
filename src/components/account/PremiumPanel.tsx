"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { openBilling, trackPremium, readStored, refreshPremium, startCheckout, untilLine, writeStored } from "@/lib/premium-member";
import { usePremium } from "./usePremium";
import { PassOffers, PassTimeLeft } from "./PassOffers";
import { PriceRiseNote, usePremiumRisen } from "./PriceRiseNote";

type Plan = "monthly" | "annual";
// The plan card's tabs (owner, 2026-12-11: "another tab here that says one off passes"): the two plans, then the passes.
type Tab = Plan | "passes";
const PLANS: Record<Plan, { price: string; per: string; note: string }> = {
  monthly: { price: "US$4.99", per: "/month", note: "Billed monthly" },
  annual: { price: "US$39.99", per: "/year", note: "US$3.33 a month, billed yearly (save 33%)" },
};
// From the rise (PriceRiseNote: 1 January 2027, 00:00 Sydney) the shared Premium service charges a new subscriber these, so the
// card shows these from the same instant. US$49.99 a year is US$4.17 a month, 30% under twelve months at US$5.99.
const PLANS_RISEN: Record<Plan, { price: string; per: string; note: string }> = {
  monthly: { price: "US$5.99", per: "/month", note: "Billed monthly" },
  annual: { price: "US$49.99", per: "/year", note: "US$4.17 a month, billed yearly (save 30%)" },
};

const FEATURES = [
  // Owner, 2026-12-13: Premium members never get a pop-up ad (NoPopupsForPremium); price rows and the in-page ad block stay.
  "No pop-up ads",
  "Price alerts that are on the moment you set them (any signed-in account)",
  "Every alert in one place, on every device you sign in on",
  "The same account on our other price comparison sites",
];

/**
 * The /premium plan card: pick monthly or yearly, subscribe (Stripe Checkout, opened from here for the signed-in account),
 * or, for a member, their status and "Manage billing" (Stripe's portal). Signed out, "Get Premium" signs in on /account first and
 * comes back. Everything happens on compareempire.com and Stripe's checkout.
 */
export function PremiumPanel() {
  const v = usePremium();
  const risen = usePremiumRisen();
  const plans = risen ? PLANS_RISEN : PLANS;
  const [tab, setTab] = useState<Tab>("annual");
  const plan: Plan = tab === "monthly" ? "monthly" : "annual";
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const p = q.get("plan");
    if (p === "monthly" || p === "annual" || p === "passes") setTab(p);
    if (q.get("welcome") === "1") {
      setWelcome(true);
      history.replaceState(null, "", location.pathname);
      // Stripe's webhook lands within seconds; ask again so the page shows the new membership.
      // A member who was already Premium (a pass holder adding time, or subscribing) waits for the new end to show, so the
      // page never reloads on the old one while the webhook is still on its way.
      const before = readStored();
      const again = (n: number) =>
        refreshPremium(true).then((info) => {
          const changed = !before?.premium || info?.until !== before.until || info?.source !== before.source;
          if (info?.premium && (changed || n === 0)) location.reload();
          else if (n > 0) setTimeout(() => again(n - 1), 3000);
        });
      again(5);
    }
  }, []);

  useEffect(() => {
    if (v.status !== "loading") trackPremium("premium_view", { state: v.status });
    // once per page view, when the membership state is known
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.status === "loading"]);

  async function subscribe(as: Plan = plan) {
    const cur = readStored();
    trackPremium("premium_trial_click", { plan: as, signed_in: !!cur });
    if (!cur) {
      location.href = `/account?next=${encodeURIComponent(`/premium?plan=${as}`)}`;
      return;
    }
    setBusy(true);
    setNote("");
    const r = await startCheckout(cur.t, as);
    if ("url" in r) {
      trackPremium("premium_checkout_open", { plan: as });
      location.href = r.url;
      return;
    }
    setBusy(false);
    if (r.signIn) location.href = `/account?next=${encodeURIComponent(`/premium?plan=${as}`)}`;
    else setNote(r.message);
  }

  async function billing() {
    const cur = readStored();
    if (!cur) return;
    setBusy(true);
    const r = await openBilling(cur.t);
    if ("url" in r) location.href = r.url;
    else {
      setBusy(false);
      setNote(r.message);
    }
  }

  if (v.status === "member") {
    return (
      <div className="card overflow-hidden">
        <div className="bg-brand-soft px-6 py-4">
          <p className="text-lg font-bold">{welcome ? "Welcome to Premium!" : v.info.source === "pass" ? "Your Premium pass" : "You're a Premium member"}</p>
          <p className="text-sm text-ink-mute">
            {v.info.who ? `Signed in as ${v.info.who}` : "Signed in"}
            {v.info.source === "lifetime" ? (
              " · Founder Lifetime: Premium for good, nothing renews"
            ) : v.info.source === "pass" ? (
              <>
                {" · "}
                {untilLine(v.info.until) ? `pass ends ${untilLine(v.info.until)}, ` : ""}
                <PassTimeLeft until={v.info.until} />. It doesn&apos;t renew: nothing to cancel.
              </>
            ) : untilLine(v.info.until) ? (
              ` · current period ends ${untilLine(v.info.until)}`
            ) : (
              ""
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 p-6">
          <Link prefetch={false} href="/account#alerts" className="btn-primary">My alerts</Link>
          {v.info.source !== "pass" && v.info.source !== "lifetime" && (
            <button type="button" className="btn-ghost" disabled={busy} onClick={billing}>Manage billing</button>
          )}
          <button type="button" className="btn-ghost" onClick={() => { writeStored(null); location.reload(); }}>Sign out</button>
        </div>
        {note && <p className="px-6 pb-4 text-sm text-hot" aria-live="polite">{note}</p>}
        {v.info.source === "pass" && <PassOffers heading="Add more time" />}
        {v.info.source === "pass" && (
          <p className="border-t border-line px-6 py-4 sm:px-8 text-sm text-ink-mute" data-pass-subscribe>
            Want Premium to keep going?{" "}
            <button type="button" className="font-semibold underline" disabled={busy} onClick={() => subscribe("monthly")}>
              Subscribe for {plans.monthly.price} a month
            </button>
            {" or "}
            <button type="button" className="font-semibold underline" disabled={busy} onClick={() => subscribe("annual")}>
              {plans.annual.price} a year
            </button>
            . Billed from today, cancel any time.
          </p>
        )}
      </div>
    );
  }

  const p = plans[plan];
  const tabs: [Tab, string][] = [
    ["monthly", "Monthly"],
    ["annual", risen ? "Yearly −30%" : "Yearly −33%"],
    ["passes", "One-off pass"],
  ];
  return (
    <div className="card overflow-hidden">
      <div className="p-5 sm:p-8">
        <PriceRiseNote />
        <div role="radiogroup" aria-label="Plan" className="flex w-full rounded-full border border-line bg-bg p-1 text-sm font-semibold">
          {tabs.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={tab === k}
              onClick={() => setTab(k)}
              data-pass-tab={k === "passes" ? "" : undefined}
              className={`min-h-11 min-w-0 flex-1 rounded-full px-1 py-1.5 text-xs sm:px-2 sm:text-sm transition-colors ${tab === k ? "bg-brand text-brand-ink" : "text-ink-mute hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "passes" ? (
          <div className="mt-5">
            <p className="mb-3 text-sm text-ink-mute">Every Premium feature for a set time. No subscription.</p>
            {v.status !== "loading" ? <PassOffers bare /> : <p className="text-sm text-ink-mute">Loading passes…</p>}
          </div>
        ) : (
          <>
            <p className="mt-5 flex items-baseline gap-1">
              <span className="text-4xl font-bold tracking-tight">{p.price}</span>
              <span className="text-ink-mute">{p.per}</span>
            </p>
            <p className="mt-1 text-sm text-ink-mute">{p.note}. Cancel any time.</p>
            <button type="button" onClick={() => subscribe()} disabled={busy || v.status === "loading"} className="btn-primary mt-5 w-full justify-center py-3 text-base">
              {busy ? "Opening secure checkout…" : "Get Premium"}
            </button>
            <p className="mt-2 text-center text-xs text-ink-mute">
              Secure checkout by Stripe · cancel any time ·{" "}
              <button type="button" className="font-semibold text-brand underline" onClick={() => setTab("passes")}>
                or a one-off pass from US$0.99
              </button>
            </p>
            {note && <p className="mt-3 text-sm text-hot" aria-live="polite">{note}</p>}
            <ul className="mt-5 grid gap-2 border-t border-line pt-4 text-sm">
              {FEATURES.map((f) => (
                <li key={f} className="flex gap-2">
                  <span aria-hidden className="font-bold text-brand">✓</span>
                  {f}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="border-t border-line bg-bg px-6 py-3 text-sm">
        {v.status === "free" ? (
          <span className="text-ink-mute">
            Signed in{v.info.who ? ` as ${v.info.who}` : ""}.{" "}
            <button type="button" className="underline" onClick={() => { writeStored(null); location.reload(); }}>Sign out</button>
          </span>
        ) : (
          <span className="text-ink-mute">
            Already a member? <Link prefetch={false} className="font-semibold text-ink underline" href="/account">Sign in</Link>
          </span>
        )}
      </div>
    </div>
  );
}
