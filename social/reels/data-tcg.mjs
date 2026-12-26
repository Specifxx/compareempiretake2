// TCG Prices' reel stories (@tcgprices.app, owner 2026-11-29: the @riftcompare account became one account for every
// card game, as DexCompare and MTG Compare are the biggest sites). Deals and gifts rotate the card sites' own family
// feeds by date (data-empire.mjs, card side only: two-sides rule), the insight counts deals across every card game, and
// the store spread rotates the games too, from TCG Prices' own published store prices (Specifxx/tcgcompare main:
// data/public/catalog.json, stores.json, prices/<set>.json). Every link a reel names is tcgprices.app.
import { readFileSync } from 'fs';
import * as empire from './data-empire.mjs';
import { money } from './data-rift.mjs';

const RAW = 'https://raw.githubusercontent.com/Specifxx/tcgcompare/main';
// TCG_DATA_DIR: a local tcgcompare checkout, for tests and local renders.
async function load(rel) {
  if (process.env.TCG_DATA_DIR) { try { return JSON.parse(readFileSync(`${process.env.TCG_DATA_DIR}/${rel}`, 'utf8')); } catch { return null; } }
  return fetch(`${RAW}/${rel}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

export const BRAND = {
  id: 'tcg', name: 'TCG Prices', host: 'tcgprices.app', blue: '#2457e0', blueLight: '#7aa2ff',
  tags: '#tcg #tradingcards #pokemontcg #mtg #onepiecetcg #riftbound #tcgdeals #tcgprices',
  fine: "Independent; not affiliated with any game's publisher.",
};
// Rotated by the week's plan (looks.mjs weekPlan); gifts only in a gift season (pick.mjs).
export const FORMATS = ['deals', 'insight', 'gifts', 'stores'];
// One turn order for every game reel (deals, gifts and the store spread), counted over the account's history, so each
// game gets its reel in turn whatever the format (owner, 2026-11-29: "content on all of our other compare sites"):
// Pokémon and Magic twice in eight, One Piece, Yu-Gi-Oh!, Riftbound and Lorcana once. Card games only (Gundam Compare
// also sells model kits). site: the family-feed site (data-empire.mjs), line: TCG Prices' game id.
export const GAMES = [
  { site: 'dex', line: 'pkm', topic: 'Pokémon', tags: '#pokemontcg #pokemoncards #pokemon' },
  { site: 'mtg', line: 'mtg', topic: 'Magic', tags: '#mtg #magicthegathering #mtgsealed' },
  { site: 'op', line: 'op', topic: 'One Piece', tags: '#onepiecetcg #onepiececardgame' },
  { site: 'ygo', line: 'ygo', topic: 'Yu-Gi-Oh!', tags: '#yugioh #yugiohtcg' },
  { site: 'dex', line: 'pkm', topic: 'Pokémon', tags: '#pokemontcg #pokemoncards #pokemon' },
  { site: 'rift', line: 'rb', topic: 'Riftbound', tags: '#riftbound #riftboundtcg' },
  { site: 'mtg', line: 'mtg', topic: 'Magic', tags: '#mtg #magicthegathering #mtgsealed' },
  { site: 'lorcana', line: 'lor', topic: 'Disney Lorcana', tags: '#disneylorcana #lorcana' },
];
export const DEAL_SITES = [...new Set(GAMES.map((g) => g.site))];
const GAME_FORMATS = ['deals', 'gifts', 'stores'];
// This reel's place in the turn order: how many game reels the account has posted.
export const turn = (history = []) => history.filter((h) => GAME_FORMATS.includes(h.format)).length;
const fromTurn = (t) => [...GAMES.slice(t % GAMES.length), ...GAMES.slice(0, t % GAMES.length)];
// The count across games: each card site once. TCG Prices also lists its sisters' products, so it is left out.
export const INSIGHT_SITES = ['dex', 'mtg', 'rift', 'op', 'ygo', 'lorcana', 'gundam', 'cyberpunk'];

const ONE_PRODUCT = ['Booster Box', 'Booster Bundle', 'Bundle', 'Elite Trainer Box', 'Booster Display', 'Play Booster Box', 'Collector Booster Box'];
const median = (xs) => { const v = [...xs].sort((a, b) => a - b); const m = v.length >> 1; return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2); };

// Stores: one sealed product of one game, its in-stock US store prices today (one row per store, TCGplayer and other
// marketplaces out), listings under 60% or over 250% of the median dropped, 6+ stores; the product most stores carry,
// from sets out in the last 18 months. Pure, for tests.
export function storesFrom({ catalog, stores, prices }, line, day, pickIndex = 0) {
  const us = new Map((stores || []).filter((x) => x.market === 'US').map((x) => [x.key, x.name]));
  const cutoff = new Date(Date.parse(day) - 548 * 86400000).toISOString().slice(0, 10);
  const sets = new Map((catalog?.sets || []).filter((x) => x.line === line && x.releasedOn && x.releasedOn <= day && x.releasedOn >= cutoff).map((x) => [x.id, x]));
  const cands = [];
  for (const p of catalog?.products || []) {
    if (!sets.has(p.setId) || !ONE_PRODUCT.includes(p.sealedType) || !p.image) continue;
    const by = {};
    for (const [key, cents, inStock] of prices?.[p.setId]?.[p.id]?.o || []) {
      const name = us.get(key);
      if (!name || !inStock || !(cents > 0)) continue;
      if (!by[name] || by[name] > cents) by[name] = cents;
    }
    let rows = Object.entries(by).map(([label, value]) => ({ label, value }));
    if (rows.length < 6) continue;
    const med = median(rows.map((r) => r.value));
    rows = rows.filter((r) => r.value >= med * 0.6 && r.value <= med * 2.5).sort((a, b) => a.value - b.value);
    if (rows.length >= 6) cands.push({ p, rows });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => b.rows.length - a.rows.length || a.p.id - b.p.id);
  const c = cands[pickIndex % Math.min(4, cands.length)];
  const lo = c.rows[0], hi = c.rows.at(-1);
  return { product: c.p.name, type: c.p.sealedType, storeCount: c.rows.length, median: median(c.rows.map((r) => r.value)), cheapest: lo.value, dearest: hi.value, cheapestStore: lo.label,
    imgUrl: c.p.image.replace(/_200w\.jpg$/, '_in_1000x1000.jpg'),
    rows: [...c.rows.slice(0, 5), hi] };
}

async function storesStory(day, k, t) {
  const [catalog, stores] = await Promise.all([load('data/public/catalog.json'), load('data/public/stores.json')]);
  if (!catalog || !stores) return null;
  // Start at this turn's game and try the next ones if a game has no product with six stores today.
  for (const g of fromTurn(t)) {
    const cutoff = new Date(Date.parse(day) - 548 * 86400000).toISOString().slice(0, 10);
    const ids = catalog.sets.filter((x) => x.line === g.line && x.releasedOn && x.releasedOn <= day && x.releasedOn >= cutoff).map((x) => x.id);
    const prices = Object.fromEntries((await Promise.all(ids.map(async (id) => [id, await load(`data/public/prices/${id}.json`)]))).filter(([, v]) => v));
    const s = storesFrom({ catalog, stores, prices }, g.line, day, k);
    if (!s) continue;
    const gap = s.dearest - s.cheapest;
    return { format: 'stores', region: 'US', product: s.product, imgUrl: s.imgUrl, topic: g.topic,
      big: `${money(gap, 'USD')} apart`, head: /bundle/i.test(s.type) ? 'Same bundle.' : /trainer/i.test(s.type) ? 'Same ETB.' : 'Same box.', sub: `${s.storeCount} US stores have this ${g.topic} ${/bundle/i.test(s.type) ? 'bundle' : /trainer/i.test(s.type) ? 'Elite Trainer Box' : 'box'} in stock. The price depends on where you look.`,
      stats: [{ k: 'Cheapest', v: money(s.cheapest, 'USD') }, { k: 'Median', v: money(s.median, 'USD') }, { k: 'Dearest', v: money(s.dearest, 'USD') }],
      chart: { kind: 'stores', unit: 'money', currency: 'USD', items: s.rows },
      captionLines: [`${s.product}, in stock at ${s.storeCount} US stores today: ${money(s.cheapest, 'USD')} at ${s.cheapestStore}, median ${money(s.median, 'USD')}, up to ${money(s.dearest, 'USD')}.`],
      basis: 'US store prices', tags: g.tags, site: empire.SITES.find((x) => x.id === g.site) };
  }
  return null;
}

// history: the account's posted reels ({ format }), for the turn order.
export async function story(format, day, k = 0, history = []) {
  const t = turn(history);
  const st = format === 'stores' ? await storesStory(day, k, t)
    : format === 'insight' ? await empire.story(format, day, k, INSIGHT_SITES)
    : await empire.story(format, day, 0, [...new Set(fromTurn(t).map((g) => g.site))]);
  if (!st) return null;
  // The game stays in the story; the link is always ours.
  return { ...st, host: BRAND.host, tags: format === 'insight' ? '' : `${st.tags || ''}`.trim() };
}
