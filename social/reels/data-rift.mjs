// RiftCompare's reel stories (owner, 2026-11-29: the Compare Empire reel pipeline, for @riftcompare). Every number is
// RiftCompare's own public data on Specifixx/TCGEmpire main, the files the site itself reads:
//   data/public/family/family-feed.json   today's store deals per market (deals, gifts)
//   data/price-history/sealed/<day>.json  cheapest in-stock price per sealed product per market, daily (trend)
//   data/public/sealed-listings.json      every store's listing of every sealed product (stores)
//   data/price-history/cards/<day>.json   cheapest in-stock price per card in US cents, daily (movers)
//   data/public/cards.json                card names, sets and images
// A story that the day's data can't back honestly returns null, and the reel takes the week's next format.
import { readFileSync } from 'fs';

const RAW = 'https://raw.githubusercontent.com/Specifxx/TCGEmpire/main';
// RIFT_DATA_DIR: a local TCGEmpire checkout, for tests and local renders.
export async function load(rel) {
  if (process.env.RIFT_DATA_DIR) { try { return JSON.parse(readFileSync(`${process.env.RIFT_DATA_DIR}/${rel}`, 'utf8')); } catch { return null; } }
  return fetch(`${RAW}/${rel}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

export const BRAND = { id: 'rift', name: 'RiftCompare', host: 'riftcompare.com', game: 'Riftbound', green: '#1ea65c', greenLight: '#34d17e', greenDark: '#13874a',
  tags: '#riftbound #riftboundtcg #leagueoflegends #tcg #riftcompare', fine: "RiftCompare is fan-made and isn't endorsed by Riot Games." };
export const FORMATS = ['deals', 'trend', 'stores', 'movers', 'gifts'];

const SET_NAMES = { LGC: 'Legacy', RAD: 'Radiance', VEN: 'Vendetta', UNL: 'Unleashed', SFD: 'Spirit Forged', OGN: 'Origins', OGS: 'Proving Grounds' };
// Products one price can stand for: the box, the pack, the bundle. "Showdown Decks" and the like are several products
// under one group, so they never get a trend or a store ranking.
const ONE_PRODUCT = ['Booster Box', 'Booster Pack', 'Bundle', 'Booster Case'];
const SYM = { USD: '$', AUD: 'A$', GBP: '£', CAD: 'C$', EUR: '€', SGD: 'S$', NZD: 'NZ$' };
const CUR = { US: 'USD', AU: 'AUD', UK: 'GBP', CA: 'CAD', EU: 'EUR', SG: 'SGD' };
export const money = (c, cur) => (SYM[cur] || '') + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const sydneyDay = (offset, day) => new Date(Date.parse(day) - offset * 86400000).toISOString().slice(0, 10);

// Deals: the feed's store deals (15-60% under the median store price; more is usually a mismatch), one market.
export function dealsFrom(feed, { capCents } = {}) {
  const ok = (feed?.items || []).filter((i) => i.kind === 'deal' && i.image && i.refCents > i.cents && i.savingPct >= 15 && i.savingPct <= 60 && (!capCents || i.cents <= capCents[i.region]));
  const by = {};
  for (const i of ok) (by[i.region] ||= []).push(i);
  const region = ['US', 'AU', 'UK', 'CA', 'EU'].find((r) => (by[r] || []).length >= 3) || Object.keys(by).sort((a, b) => by[b].length - by[a].length)[0];
  if (!region || by[region].length < 2) return null;
  const seen = new Set();
  const deals = by[region].sort((a, b) => b.savingPct - a.savingPct).filter((i) => !seen.has(i.title) && seen.add(i.title)).slice(0, 3)
    .map((d) => ({ title: d.title, cents: d.cents, refCents: d.refCents, currency: d.currency, store: d.store, savingPct: d.savingPct, imgUrl: d.image, refLabel: d.refLabel || 'median store price' }));
  return { region, deals };
}

// Trend: one sealed product's cheapest in-stock US price over the last 30 days (Sydney days), 20+ days of data.
export function trendFrom(days, day, pickIndex = 0) {
  const series = {};
  for (const f of days) if (f) for (const [g, m] of Object.entries(f.prices || {})) if (m.US) (series[g] ||= []).push([f.day, m.US]);
  const cands = Object.entries(series).filter(([g, pts]) => {
    const [code, type] = g.split('|');
    return SET_NAMES[code] && ONE_PRODUCT.includes(type) && pts.length >= 20 && pts.at(-1)[0] >= sydneyDay(1, day);
  }).map(([g, pts]) => {
    pts.sort((a, b) => a[0].localeCompare(b[0]));
    const first = pts[0][1], now = pts.at(-1)[1], low = Math.min(...pts.map((p) => p[1])), high = Math.max(...pts.map((p) => p[1]));
    // A jump of more than 2x either way is a listing changing, not the market: no story.
    if (high > low * 2.2) return null;
    // So is one day's move of more than 25%: usually the cheapest store selling out, not prices moving.
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i][1] - pts[i - 1][1]) > pts[i - 1][1] * 0.25) return null;
    return { group: g, pts, first, now, low, high, move: Math.abs(now - first) / first };
  }).filter(Boolean).sort((a, b) => b.move - a.move);
  if (!cands.length) return null;
  const c = cands[pickIndex % Math.min(3, cands.length)];
  const [code, type] = c.group.split('|');
  const pct = Math.round(((c.now - c.first) / c.first) * 100);
  return { product: `${SET_NAMES[code]} ${type}`, currency: 'USD', points: c.pts.map(([d, v]) => ({ label: d.slice(5), value: v })), now: c.now, first: c.first, low: c.low, high: c.high, pct, from: c.pts[0][0], to: c.pts.at(-1)[0] };
}

// Stores: one sealed product's in-stock US store prices today, cheapest store per retailer, listings under 60% or over
// 250% of the median dropped (a mismatched listing), 6+ stores.
export function storesFrom(listings, pickIndex = 0) {
  const by = {};
  for (const l of listings || []) {
    if (l.country !== 'US' || !l.inStock || !SET_NAMES[l.setCode] || !ONE_PRODUCT.includes(l.productType)) continue;
    const g = (by[l.groupKey] ||= {});
    if (!g[l.retailerName] || g[l.retailerName].priceCents > l.priceCents) g[l.retailerName] = l;
  }
  const cands = Object.entries(by).map(([key, stores]) => {
    let rows = Object.values(stores);
    const med = median(rows.map((r) => r.priceCents));
    rows = rows.filter((r) => r.priceCents >= med * 0.6 && r.priceCents <= med * 2.5).sort((a, b) => a.priceCents - b.priceCents);
    return { key, rows, med };
  }).filter((c) => c.rows.length >= 6).sort((a, b) => b.rows.length - a.rows.length);
  if (!cands.length) return null;
  const c = cands[pickIndex % Math.min(4, cands.length)];
  const [code, type] = c.key.split('|');
  const lo = c.rows[0], hi = c.rows.at(-1);
  return { product: `${SET_NAMES[code]} ${type}`, currency: 'USD', storeCount: c.rows.length, median: median(c.rows.map((r) => r.priceCents)), cheapest: lo.priceCents, dearest: hi.priceCents, cheapestStore: lo.retailerName,
    imgUrl: c.rows.find((r) => r.imageUrl)?.imageUrl || null,
    // The five cheapest and the dearest: the spread the reel is about, every bar a real store's price.
    rows: [...c.rows.slice(0, 5), hi].map((r) => ({ label: r.retailerName, value: r.priceCents })) };
}

// Movers: singles up the most over 7 days, on the site's own basis (cheapest in-stock price across its markets, US
// cents). Clean moves only: US$5+ both days, 10%+, never more than double or under half (a listing, not a market).
export function moversFrom(now, before, cards) {
  if (!now || !before) return null;
  const meta = new Map((cards || []).map((c) => [c.id, c]));
  const moves = [];
  for (const [id, v] of Object.entries(now.prices || {})) {
    const w = before.prices?.[id]; const c = meta.get(id);
    if (!w || !c || !c.imageUrl || v < 500 || w < 500) continue;
    const pct = Math.round(((v - w) / w) * 100);
    if (pct < 10 || v > w * 2) continue;
    moves.push({ title: c.name, set: c.setName, rarity: c.rarity, cents: v, refCents: w, pct, imgUrl: c.imageUrl, currency: 'USD' });
  }
  const seen = new Set();
  const top = moves.sort((a, b) => b.pct - a.pct || b.cents - a.cents).filter((m) => !seen.has(m.title) && seen.add(m.title)).slice(0, 5);
  return top.length >= 3 ? { moves: top, from: before.day, to: now.day } : null;
}

const GIFT_CAP = { US: 5000, AU: 8000, UK: 4000, CA: 7000, EU: 5000, SG: 7000 };

// One story: what the reel says, in data. `look`-independent; the stage decides how it is drawn.
export async function story(format, day, k = 0) {
  if (format === 'deals' || format === 'gifts') {
    const feed = await load('data/public/family/family-feed.json');
    const got = dealsFrom(feed, format === 'gifts' ? { capCents: GIFT_CAP } : {});
    if (!got) return null;
    const cur = got.deals[0].currency, best = Math.max(...got.deals.map((d) => d.savingPct));
    return { format, region: got.region, items: got.deals,
      big: format === 'gifts' ? `Under ${money(GIFT_CAP[got.region], CUR[got.region])}` : `${best}% off`,
      head: format === 'gifts' ? `${BRAND.game} gifts` : 'Same box. Less.',
      sub: format === 'gifts' ? `${got.deals.length} in-stock gifts, cheapest store first` : `${got.deals.length} real ${BRAND.game} deals in today's ${got.region} stores`,
      chart: { kind: 'deals', unit: 'money', currency: cur, items: got.deals.map((d) => ({ label: short(d.title), value: d.cents, ref: d.refCents, pct: d.savingPct })) },
      captionLines: got.deals.map((d, i) => `${i + 1}. ${d.title}: ${money(d.cents, d.currency)} at ${d.store} (median store price ${money(d.refCents, d.currency)})`),
      basis: `${got.region} store prices` };
  }
  if (format === 'trend') {
    const files = await Promise.all(Array.from({ length: 31 }, (_, i) => load(`data/price-history/sealed/${sydneyDay(30 - i, day)}.json`)));
    const t = trendFrom(files, day, k);
    if (!t) return null;
    const dir = t.pct > 0 ? 'up' : t.pct < 0 ? 'down' : 'flat';
    return { format, region: 'US', product: t.product,
      big: money(t.now, 'USD'), head: t.product, sub: `Cheapest US store, last 30 days: ${dir === 'flat' ? 'no change' : `${dir} ${Math.abs(t.pct)}%`}`,
      stats: [{ k: '30 days ago', v: money(t.first, 'USD') }, { k: 'Low', v: money(t.low, 'USD') }, { k: 'High', v: money(t.high, 'USD') }],
      chart: { kind: 'trend', unit: 'money', currency: 'USD', items: t.points },
      captionLines: [`${t.product}: ${money(t.now, 'USD')} today at the cheapest US store, ${money(t.first, 'USD')} on ${t.from}.`, `30-day low ${money(t.low, 'USD')}, high ${money(t.high, 'USD')}.`],
      basis: 'cheapest in-stock US store price per day' };
  }
  if (format === 'stores') {
    const s = storesFrom(await load('data/public/sealed-listings.json'), k);
    if (!s) return null;
    const gap = s.dearest - s.cheapest;
    return { format, region: 'US', product: s.product, imgUrl: s.imgUrl,
      big: `${money(gap, 'USD')} apart`, head: `Same ${s.product}.`, sub: `${s.storeCount} US stores have it in stock. The price depends on where you look.`,
      stats: [{ k: 'Cheapest', v: `${money(s.cheapest, 'USD')}` }, { k: 'Median', v: money(s.median, 'USD') }, { k: 'Dearest', v: money(s.dearest, 'USD') }],
      chart: { kind: 'stores', unit: 'money', currency: 'USD', items: s.rows },
      captionLines: [`${s.product}, in stock at ${s.storeCount} US stores today: ${money(s.cheapest, 'USD')} at ${s.cheapestStore}, median ${money(s.median, 'USD')}, up to ${money(s.dearest, 'USD')}.`],
      basis: 'US store prices' };
  }
  if (format === 'movers') {
    const [now, before, cards] = await Promise.all([load(`data/price-history/cards/${sydneyDay(0, day)}.json`).then((x) => x || load(`data/price-history/cards/${sydneyDay(1, day)}.json`)), load(`data/price-history/cards/${sydneyDay(7, day)}.json`), load('data/public/cards.json')]);
    const m = moversFrom(now, before, cards);
    if (!m) return null;
    return { format, region: 'US', items: m.moves.slice(0, 3).map((x) => ({ ...x, title: x.title, store: x.set, savingPct: x.pct })),
      big: `+${m.moves[0].pct}%`, head: 'Up this week', sub: `${BRAND.game} singles rising most since ${m.from.slice(5).replace('-', '/')}`,
      chart: { kind: 'movers', unit: 'pct', items: m.moves.map((x) => ({ label: short(x.title, 14), value: x.pct })) },
      captionLines: m.moves.map((x, i) => `${i + 1}. ${x.title} (${x.set}): ${money(x.cents, 'USD')}, up ${x.pct}% from ${money(x.refCents, 'USD')}`),
      basis: 'cheapest in-stock price across our markets, in US$' };
  }
  return null;
}
export function short(s, n = 16) { s = s.replace(/^Riftbound( TCG)?:?\s*/i, '').replace(/\s*\(.*?\)\s*/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
