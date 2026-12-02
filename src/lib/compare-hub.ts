// Compare-page directory for the Compare Empire hub (/compare-prices).
//
// Planned URLs only, from ~/workspace/goals/compare-empire-growth/files/empire-seo-landing-pages-plan-2026-12-02.md
// section 2. Do not invent URLs: a site gets a compareUrl here only when the plan names its slug AND a
// domain is verified (plan section 1 table, or this repo's own lib/family-network.ts FAMILY_SITES).
// Sites whose compare pages are being built on sibling branches link to their planned URL; the hub page
// should only be deployed once those pages exist (plan section 5: hub is last for this reason).
//
// Status 2 Dec 2026 (verified by the hub branch worker):
// - DexCompare is the only live one: dexcompare.io/au/compare-pokemon-card-prices (US canonical).
// - BrickCompare has NO confirmed domain (plan section 6; the brickcompare app/com domains are a
//   separate live US-only competitor), so it has compareUrl: null and is listed with no link.
// - TCG Prices (tcgprices.app) is not live yet (plan section 1), so it is marked notLive.
// - MTG slug is compare-magic-sealed-prices, the safer slug from the plan's naming caveat ("card prices"
//   on that site already means singles). Bill to confirm before deploy.
// - YGO region pattern is TBC in the plan; the region-less slug is used here, matching OP's pattern.
// - CamCompare URL uses this repo's own registry value (https://www.camcompare.app); the plan lists its
//   domain as TBC, so confirm before deploy.

export type CompareCluster = "cards" | "hobby" | "tech";

export interface CompareDirectoryEntry {
  /** Site name, exactly as the plan / registry spells it. */
  name: string;
  /** What a reader gets there, region-neutral (same wording as FAMILY_SITES labels where one exists). */
  label: string;
  cluster: CompareCluster;
  /** The site's new compare landing page (planned URL from the plan), or null when no URL can be stated. */
  compareUrl: string | null;
  /** Short honest note shown under the link, only when the plan flags something material. */
  note?: string;
}

export const COMPARE_DIRECTORY: readonly CompareDirectoryEntry[] = [
  // Card games
  { name: "DexCompare", label: "Pokémon TCG sealed prices", cluster: "cards", compareUrl: "https://dexcompare.io/au/compare-pokemon-card-prices" },
  { name: "RiftCompare", label: "Riftbound card prices", cluster: "cards", compareUrl: "https://riftcompare.com/au/compare-riftbound-card-prices" },
  { name: "MTG Compare", label: "Magic: The Gathering sealed prices", cluster: "cards", compareUrl: "https://mtgcompare.app/au/compare-magic-sealed-prices" },
  { name: "OP Compare", label: "One Piece card prices", cluster: "cards", compareUrl: "https://opcompare.app/compare-one-piece-card-prices" },
  { name: "YGO Compare", label: "Yu-Gi-Oh! card prices", cluster: "cards", compareUrl: "https://ygocompare.com/compare-yugioh-card-prices" },
  { name: "Lorcana Compare", label: "Disney Lorcana card prices", cluster: "cards", compareUrl: "https://lorcanacompare.com/compare-lorcana-card-prices" },
  { name: "Gundam Compare", label: "Gundam card and Gunpla prices", cluster: "cards", compareUrl: "https://gundamcompare.com/compare-gundam-card-prices" },
  {
    name: "BandaiCompare",
    label: "Union Arena, Dragon Ball Fusion World and Digimon sealed prices",
    cluster: "cards",
    compareUrl: "https://bandaicompare.com/compare-bandai-card-prices",
  },
  { name: "Cyberpunk Compare", label: "Cyberpunk TCG prices", cluster: "cards", compareUrl: "https://cyberpunkcompare.com/compare-cyberpunk-card-prices" },
  { name: "SportsCardCompare", label: "Sealed sports card box prices", cluster: "cards", compareUrl: "https://sportscardcompare.com/compare-sports-card-prices" },
  {
    name: "TCG Prices",
    label: "Sealed trading card game prices across games",
    cluster: "cards",
    compareUrl: "https://tcgprices.app/compare-trading-card-game-prices",
    note: "Site not live yet.",
  },
  // Hobby
  { name: "WargameCompare", label: "Miniature wargame prices", cluster: "hobby", compareUrl: "https://wargamecompare.com/compare-warhammer-prices" },
  { name: "FigureCompare", label: "Anime figure prices", cluster: "hobby", compareUrl: "https://figurecompare.com/compare-funko-pop-prices" },
  {
    name: "BrickCompare",
    label: "Sealed LEGO set prices",
    cluster: "hobby",
    compareUrl: null,
    note: "Compare page coming once the site's domain is confirmed.",
  },
  // Tech and everything else
  { name: "ScentCompare", label: "Perfume and cologne prices", cluster: "tech", compareUrl: "https://scentcompare.app/compare-perfume-prices" },
  { name: "Kaeyoung", label: "Korean skincare prices", cluster: "tech", compareUrl: "https://kaeyoung.com/compare-korean-skincare-prices" },
  { name: "CamCompare", label: "Camera and lens prices", cluster: "tech", compareUrl: "https://www.camcompare.app/compare-camera-prices" },
  { name: "MotorCompare", label: "Car parts prices", cluster: "tech", compareUrl: "https://motorcompare.app/compare-car-parts-prices" },
];

export const CLUSTER_NAMES: Record<CompareCluster, string> = { cards: "Card games", hobby: "Hobby", tech: "Tech and more" };
