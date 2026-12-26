// Compare Empire's reel stories (@compareempire, owner 2026-11-08): one site a day in rotation, from each site's
// public family feed (same schema on every site: title, cents, refCents, refLabel, savingPct, store, image, url).
// Formats: the day's site's deals, its gift ideas in a gift season, and a market insight across every site's feed.
import { dealsFrom, money } from './data-rift.mjs';
const RAW = 'https://raw.githubusercontent.com/Specifxx';
export const SITES = [
  { id: 'dex', name: 'DexCompare', topic: 'Pokémon', host: 'dexcompare.io', accent: '#ffcb05', feed: `${RAW}/CompareEmpire/main/apps/dexcompare-sealed/data/public/family/family-feed.json`, tags: '#pokemontcg #pokemoncards #pokemon #tcgdeals' },
  { id: 'rift', name: 'RiftCompare', topic: 'Riftbound', host: 'riftcompare.com', accent: '#1ea65c', feed: `${RAW}/TCGEmpire/main/data/public/family/family-feed.json`, tags: '#riftbound #riftboundtcg #leagueoflegends #tcgdeals', fine: "RiftCompare is fan-made and isn't endorsed by Riot Games." },
  { id: 'mtg', name: 'MTG Compare', topic: 'Magic', host: 'mtgcompare.app', accent: '#e8743b', feed: `${RAW}/mtgcompare/main/data/public/family/family-feed.json`, tags: '#mtg #magicthegathering #mtgsealed #tcgdeals' },
  { id: 'empire', name: 'Compare Empire', topic: 'Tech', host: 'compareempire.com', accent: '#8b74ff', feed: `${RAW}/compareempiretake2/claude/admiring-newton-5xtu2p/data/family/family-feed.json`, tags: '#techdeals #deals #tech', thing: 'Same TV.' },
  { id: 'op', name: 'OP Compare', topic: 'One Piece', host: 'opcompare.app', accent: '#e0454a', feed: `${RAW}/OpCompare/snapshot/family-feed.json`, tags: '#onepiecetcg #onepiececardgame #onepiece #tcgdeals' },
  { id: 'lorcana', name: 'Lorcana Compare', topic: 'Disney Lorcana', host: 'lorcanacompare.com', accent: '#7aa7ff', feed: `${RAW}/lorcanacompare/main/data/public/family/family-feed.json`, tags: '#disneylorcana #lorcana #tcgdeals' },
  { id: 'wargame', name: 'WargameCompare', topic: 'Wargames', host: 'wargamecompare.com', accent: '#d65c5c', feed: `${RAW}/wargamecompare/main/data/family/family-feed.json`, tags: '#miniatures #tabletopgaming #wargaming #hobbydeals', thing: 'Same kit.' },
  { id: 'ygo', name: 'YGO Compare', topic: 'Yu-Gi-Oh!', host: 'ygocompare.com', accent: '#a978ff', feed: `${RAW}/ygocompare/main/data/public/family/family-feed.json`, tags: '#yugioh #yugiohtcg #tcgdeals' },
  { id: 'figure', name: 'FigureCompare', topic: 'Anime figures', host: 'figurecompare.com', accent: '#ff4f86', feed: `${RAW}/figurecompare/main/data/family/family-feed.json`, tags: '#animefigures #nendoroid #figma #figurecollection', thing: 'Same figure.' },
  { id: 'gundam', name: 'Gundam Compare', topic: 'Gundam', host: 'gundamcompare.com', accent: '#4f8cff', feed: `${RAW}/GundamCompare/main/data/public/family/family-feed.json`, tags: '#gundam #gunpla #gundamcardgame #tcgdeals' },
  { id: 'cam', name: 'CamCompare', topic: 'Cameras', host: 'camcompare.app', accent: '#2fbf8f', feed: `${RAW}/Camcompare/main/data/family/family-feed.json`, tags: '#camera #photography #cameragear #techdeals', thing: 'Same camera.' },
  { id: 'cyberpunk', name: 'Cyberpunk Compare', topic: 'Cyberpunk TCG', host: 'cyberpunkcompare.com', accent: '#f2e600', feed: `${RAW}/cyberpunkcompare/main/data/public/family/family-feed.json`, tags: '#cyberpunktcg #tcg #tcgdeals' },
  // BandaiCompare merged into TCG Prices (owner, 2026-11-26): its slot is TCG Prices, every card game's sealed product.
  { id: 'tcgprices', name: 'TCG Prices', topic: 'Sealed TCG', host: 'tcgprices.app', accent: '#2457e0', feed: `${RAW}/tcgcompare/main/data/public/family/family-feed.json`, tags: '#tcg #tradingcards #sealed #tcgdeals' },
];
export const BRAND = { id: 'empire', name: 'Compare Empire', host: 'compareempire.com', tags: '#compareempire', fine: 'Independent; not affiliated with any brand shown.' };
export const FORMATS = ['deals', 'deals', 'insight', 'gifts'];
const CUR = { US: 'USD', AU: 'AUD', UK: 'GBP', CA: 'CAD', EU: 'EUR', SG: 'SGD' };
const GIFT_CAP = { US: 5000, AU: 8000, UK: 4000, CA: 7000, EU: 5000, SG: 7000 };
const feedOf = (s) => fetch(s.feed).then((r) => (r.ok ? r.json() : null)).catch(() => null);

// The day's site: rotation by date over SITES (the same order the old picker used), the first one with a story.
// ids: only these sites, in this order, no date offset (the TCG Prices account sets its own turn order, data-tcg.mjs).
export async function story(format, day, k = 0, ids = null) {
  const n = ids ? 0 : Math.floor(Date.parse(day) / 86400000);
  const SITES_ = ids ? ids.map((id) => SITES.find((s) => s.id === id)).filter(Boolean) : SITES;
  if (format === 'insight') {
    // Across every site: how many of today's store deals are 15-60% under the median store price, per site.
    const rows = [];
    for (const s of SITES_) {
      const f = await feedOf(s);
      const ok = (f?.items || []).filter((i) => i.kind === 'deal' && i.refCents > i.cents && i.savingPct >= 15 && i.savingPct <= 60);
      if (ok.length) rows.push({ label: s.topic, value: ok.length, best: Math.max(...ok.map((i) => i.savingPct)), site: s.name });
    }
    if (rows.length < 4) return null;
    rows.sort((a, b) => b.value - a.value);
    const total = rows.reduce((a, r) => a + r.value, 0), top = rows[0];
    return { format, site: null, hook: `${total} store deals worth a look today`, big: String(total), head: 'deals worth a look today', sub: `Store prices 15% or more under the median, across ${rows.length} of our sites`,
      stats: [{ k: 'Most deals', v: top.label }, { k: 'Biggest saving', v: `${Math.max(...rows.map((r) => r.best))}%` }, { k: 'Sites', v: String(rows.length) }],
      // Top five sites and the rest as one slice: the slices add up to the big number.
      chart: { kind: 'insight', unit: 'count', items: [...rows.slice(0, 5).map((r) => ({ label: r.label, value: r.value })), ...(rows.length > 5 ? [{ label: 'Others', value: rows.slice(5).reduce((a, r) => a + r.value, 0) }] : [])] },
      captionLines: rows.map((r) => `${r.label} (${r.site}): ${r.value} deals, up to ${r.best}% under the median store price`),
      basis: "each site's own store prices", host: 'compareempire.com', tags: '#deals #pricecomparison #tcgdeals #techdeals' };
  }
  for (let i = 0; i < SITES_.length; i++) {
    const site = SITES_[(n + k + i) % SITES_.length];
    const got = dealsFrom(await feedOf(site), format === 'gifts' ? { capCents: GIFT_CAP } : {});
    if (!got) continue;
    const cur = got.deals[0].currency, best = Math.max(...got.deals.map((d) => d.savingPct));
    return { format, site, region: got.region, items: got.deals,
      big: format === 'gifts' ? `Under ${money(GIFT_CAP[got.region], CUR[got.region])}` : `${best}% off`,
      head: format === 'gifts' ? `${site.topic} gifts` : (site.thing || 'Same box.'),
      sub: format === 'gifts' ? `${got.deals.length} in-stock ${site.topic} gifts, cheapest store first` : `${got.deals.length} real ${site.topic} deals in today's ${got.region} stores`,
      chart: { kind: 'deals', unit: 'money', currency: cur, items: got.deals.map((d) => ({ label: d.title.slice(0, 15), value: d.cents, ref: d.refCents, pct: d.savingPct })) },
      captionLines: got.deals.map((d, j) => `${j + 1}. ${d.title}: ${money(d.cents, d.currency)} at ${d.store} (${d.refLabel} ${money(d.refCents, d.currency)})`),
      basis: `${got.region} store prices`, host: site.host, tags: site.tags, fine: site.fine };
  }
  return null;
}
