"use client";
import { POPUPS_ON } from "@/lib/traffic-gate";
// Compare Empire's takeover pop-up (owner, 2026-12-16: "apply the optimal recommendation to all our other sites too", "All sites
// should have popups", "compareempire only has ebay"). The rules are lib/takeover-kit.ts, shared with the other sites. eBay only,
// never Amazon in a pop-up.
//   • Tiles: the rails' eBay tiles for the visitor's region (static /rails/<region>: the eBay job's live listings with a delivered
//     price, then exact-name searches), re-tagged from inline-ebay to takeover-ebay (EPN customid ce-<region>-takeover-ebay-<cat>).
import { useRegion } from "@/lib/use-region";
import { NoPopupsForPremium } from "@/components/account/NoPopupsForPremium";
import { TakeoverKit, type KitConfig, type KitTile } from "./TakeoverKit";
import { trackPremium } from "@/lib/premium-member";
import type { Rails } from "@/lib/side-rails";

// Off since 19 Dec 2026 (owner: "Tone it down"; the pop-up retention read found weak tile clicks here). Kit k3.
export const SITE_TAKEOVER_ON = (false) && POPUPS_ON; // traffic gate (owner, 19 Dec 2026)
/** No core-update quiet switch on this site (owner, 2026-12-16: "the core update is not important"). */
const QUIET = false;

const loaded = new Map<string, Promise<Rails | null>>();
function load(region: string): Promise<Rails | null> {
  let p = loaded.get(region);
  if (!p) {
    p = fetch(`/rails/${region}`)
      .then((r) => (r.ok ? (r.json() as Promise<Rails>) : null))
      .catch(() => null);
    loaded.set(region, p);
  }
  return p;
}

const retag = (href: string) => href.replace("-inline-ebay", "-takeover-ebay");

/** The rails' eBay tiles, re-tagged for the takeover. Pure. */
export function takeoverTiles(r: Rails | null): KitTile[] {
  return (r?.ebay.tiles ?? []).map((t) => ({ key: t.id, href: retag(t.href), image: t.img, name: t.name, price: t.price }));
}

let more = "";
function Takeover() {
  const region = useRegion();
  const cfg: KitConfig = {
    on: SITE_TAKEOVER_ON,
    quiet: QUIET,
    stores: ["ebay"],
    holdout: 0,
    siteName: "Compare Empire",
    what: "tech",
    allHref: () => more || "https://www.ebay.com/",
    // One RiftCompare Premium covers every site of the network (owner, 2026-12-17; lib/popup-upsell.ts).
    premium: { href: "/premium", onClick: () => trackPremium("premium_cta", { surface: "popup-upsell" }) },
  };
  return (
    <TakeoverKit
      cfg={cfg}
      load={() =>
        load(region).then((r) => {
          if (r?.ebay.more) more = retag(r.ebay.more);
          return takeoverTiles(r);
        })
      }
    />
  );
}

/** Never for Premium members (owner, 2026-12-13). */
export function SiteTakeover() {
  return (
    <NoPopupsForPremium>
      <Takeover />
    </NoPopupsForPremium>
  );
}
