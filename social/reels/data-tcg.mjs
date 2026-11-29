// TCG Prices' reel stories (@tcgprices.app, owner 2026-11-29: the @riftcompare account became one account for every
// card game, as DexCompare and MTG Compare are the biggest sites). Deals and gifts rotate the card sites' own family
// feeds by date (data-empire.mjs, card side only: two-sides rule), the insight counts deals across every card game, and
// the store spread is Riftbound's (data-rift.mjs, the only card site with every store's listing published). Every link
// a reel names is tcgprices.app.
import * as empire from './data-empire.mjs';
import * as rift from './data-rift.mjs';

export const BRAND = {
  id: 'tcg', name: 'TCG Prices', host: 'tcgprices.app', blue: '#2457e0', blueLight: '#7aa2ff',
  tags: '#tcg #tradingcards #pokemontcg #mtg #onepiecetcg #riftbound #tcgdeals #tcgprices',
  fine: "Independent; not affiliated with any game's publisher.",
};
// Rotated by the week's plan (looks.mjs weekPlan); gifts only in a gift season (pick.mjs).
export const FORMATS = ['deals', 'insight', 'gifts', 'stores'];
// Card games only (Gundam Compare also sells model kits), weighted by each site's size: Pokémon three days in nine,
// Magic two, the rest one.
export const DEAL_SITES = ['dex', 'mtg', 'rift', 'dex', 'op', 'ygo', 'dex', 'mtg', 'lorcana'];
// The count across games: each card site once. TCG Prices also lists its sisters' products, so it is left out.
export const INSIGHT_SITES = ['dex', 'mtg', 'rift', 'op', 'ygo', 'lorcana', 'gundam', 'cyberpunk'];

export async function story(format, day, k = 0) {
  const st = format === 'stores' ? await rift.story('stores', day, k)
    : await empire.story(format, day, k, format === 'insight' ? INSIGHT_SITES : DEAL_SITES);
  if (!st) return null;
  // The game stays in the story; the link is always ours.
  return { ...st, host: BRAND.host, tags: `${st.tags || ''}`.trim() };
}
