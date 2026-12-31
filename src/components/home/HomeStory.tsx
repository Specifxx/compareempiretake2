import { getProduct, getSeries, getSummaries, type PhoneSummary } from "@/lib/catalog";
import { rankSummaries } from "@/lib/home-demand";
import { sized } from "@/lib/image-size";
import { pickStory, storyLine, storyRows, tryWords, type Story } from "@/lib/price-story";
import { money, REGIONS, type RegionId } from "@/lib/region";
import { RETAILERS } from "@/lib/retailers";
import { SITE_NAME } from "@/lib/site";
import { storeRows } from "@/lib/store-rows";
import { storyFinds, storyQuery } from "@/lib/story-words";
import type { CategoryId, Phone } from "@/lib/types";
import { PriceStory } from "./PriceStory";

/** Products read before the scene settles for one whose price never moved. */
const TRIES = 6;
const DAYS = 90;
const DAY = 864e5;

/** The option most stores have in stock today, at their own outright price: never a plan, never a pre-order. */
function bestOption(p: Phone) {
  return p.variants
    .map((v) => ({ v, open: storeRows(v.offers.filter((o) => !o.preorder)) }))
    .sort((a, b) => b.open.length - a.open.length)[0];
}

/** A name without its maker's part number (UE75M70HAKXXU): nobody types that. */
const spoken = (name: string) => name.replace(/\b(?=\w*\d)(?=\w*[A-Z])\w{8,}\b/g, "");

function storyOf(p: Phone, region: RegionId, all: PhoneSummary[]): Story | null {
  const cash = (n: number) => money(n, region);
  const best = bestOption(p);
  const rows = best && storyRows(best.open.map((o) => ({ store: RETAILERS[o.retailer].name, cents: o.price })), cash);
  if (!rows) return null;
  const query = storyQuery(spoken(p.name), all.map((x) => x.name));
  const seen = new Map(getSeries(p)[best.v.id] ?? []);
  const last = Math.max(...[...seen.keys()].map((d) => Date.parse(d)));
  const name = best.v.label && best.v.label !== "Standard" ? `${p.name}, ${best.v.label}` : p.name;
  const others = storyFinds(query, all.map((x) => ({ x, name: x.name }))).filter(({ x }) => x.slug !== p.slug && x.inStock);
  return {
    name,
    img: p.image ? sized(p.image, 100) : null,
    href: all.find((x) => x.slug === p.slug)!.href,
    query,
    hits: [{ name, img: p.image ? sized(p.image, 100) : null, price: rows[0].price }, ...others.slice(0, 4).map(({ x }) => ({ name: x.name, img: x.image ? sized(x.image, 100) : null, price: cash(x.bestPrice) }))],
    rows,
    stores: best.open.length,
    place: region === "us" || region === "uk" ? `the ${region.toUpperCase()}` : REGIONS[region].name,
    line: seen.size ? storyLine(Array.from({ length: DAYS }, (_, i) => seen.get(new Date(last - (DAYS - 1 - i) * DAY).toISOString().slice(0, 10)) ?? null), cash) : null,
  };
}

/** The scroll story under the hero (owner, 2026-12-29): what the site does, on one real product. `categories` are the page's own. */
export function HomeStory({ region, categories, className }: { region: RegionId; categories: CategoryId[]; className?: string }) {
  const lists = new Map(categories.map((c) => [c, getSummaries(c, region)]));
  const wanted = rankSummaries([...lists.values()].flat().filter((p) => p.image && p.retailerCount >= 4));
  const found: Story[] = [];
  for (const s of wanted) {
    const p = getProduct(s.category, s.slug, region);
    const story = p && storyOf(p, region, lists.get(s.category)!);
    if (story && found.push(story) >= TRIES) break;
  }
  const story = pickStory(found);
  if (!story) return null;
  return (
    <div className={className}>
      <PriceStory stories={{ [region]: story }} only={region} first={region} site={SITE_NAME} hint="Type a brand or a model. Today's prices show before you press Enter." />
    </div>
  );
}

/** The searches to try under the hero's box: names every market's stores sell. */
export const heroTries = () => tryWords(["iPhone", "MacBook Air", "LEGO", "Sony"]);
