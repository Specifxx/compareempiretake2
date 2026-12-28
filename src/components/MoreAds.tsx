"use client";
// The two loud ads of this site (owner, 2026-12-28: "For our non-TCG websites ... go much, much harder on all of the ads"): the top shelf
// under the header and the "Suggested for you" panel. The rules are lib/suggest-panel.ts, the same on every site that is not about
// trading cards; this file only brings the visitor's region's eBay tiles (static /rails/<region>), tagged and clicked in our own way. eBay only, never Amazon in a pop-up or a strip. The panel is never for Premium
// members (owner, 2026-12-13).
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { track } from "@vercel/analytics";
import { retag, suggestOrder, type AdItem } from "@/lib/suggest-panel";
import { ADS_ON, POPUPS_ON } from "@/lib/traffic-gate";
import { SuggestPanel, useSuggest, type RenderLink } from "./SuggestPanel";
import { TopShelf } from "./TopShelf";
import { SPONSORED_REL } from "@/lib/ebay";
import type { Rails } from "@/lib/side-rails";
import { NoPopupsForPremium } from "./account/NoPopupsForPremium";
import { useAdFeed } from "./useAdFeed";

export const TOP_SHELF_ON: boolean = true && ADS_ON;
export const SUGGEST_ON: boolean = true && POPUPS_ON;


function toItems(r: Rails, tag: string): AdItem[] {
  return r.ebay.tiles.map((t) => ({ key: t.id, href: retag(t.href, "inline-ebay", tag), image: t.img, name: t.name, price: t.price, group: t.id.split("/")[0] }));
}

/** One delegated listener reads data-buy (SiteAnalytics.tsx). */
const link = (kind: string): RenderLink => {
  const draw: RenderLink = (t, _i, className, children) => (
    <a href={t.href} target="_blank" rel={SPONSORED_REL} data-buy="ebay" data-buy-product={t.key} data-buy-kind={kind} className={className}>
      {children}
    </a>
  );
  return draw;
};

export function TopAds() {

  const path = usePathname() || "/";
  const rails = useAdFeed(TOP_SHELF_ON);
  const items = useMemo(() => (rails ? toItems(rails, "top-ebay") : rails), [rails]);
  if (!TOP_SHELF_ON) return null;
  return <TopShelf path={path} items={items} label={rails?.ebay.label ?? "eBay"} maxWidth={1240} renderLink={link("top-ebay")} />;
}

function Suggested() {

  const path = usePathname() || "/";
  const s = useSuggest(path);
  const rails = useAdFeed(SUGGEST_ON);
  const items = useMemo(() => (rails ? toItems(rails, "suggest-ebay") : rails), [rails]);
  if (!s || !items) return null;
  return (
    <SuggestPanel
      key={path}
      site="ce"
      path={path}
      view={s.view}
      load={() => Promise.resolve(suggestOrder(items, s.seen, path))}
      renderLink={link("suggest-ebay")}
      onEvent={(k, v) => {
        try {
          track("suggest", { k, v });
        } catch {
          /* analytics never blocks */
        }
      }}
    />
  );
}

export function SuggestedForYou() {
  if (!SUGGEST_ON) return null;
  return (
    <NoPopupsForPremium>
      <Suggested />
    </NoPopupsForPremium>
  );
}
