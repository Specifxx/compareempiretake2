// The reel's look (owner, 2026-11-29: "every thumbnail should be a little different … we're not using the same one
// ever", much bigger text, a small real chart on the cover, seasonal themes). A look is a skin (fonts and colours), a
// palette inside it, a cover layout, a chart type and a deal-scene layout. Two rules:
//  1. What the reel is ABOUT rotates by week: each account's formats are shuffled per ISO week (seeded, so a rerun of
//     the same day picks the same), one per day, with no format on two days in a row (weekPlan).
//  2. How it LOOKS never repeats: pickLook takes the looks already posted (history: the lookKey of every earlier reel
//     on the reels branch) and never reuses one, and never reuses the previous day's skin, cover layout or chart.
// Every number a chart draws is a real number from the day's data (social/reels/data-*.mjs); a look only decides how.

export const SKINS = {
  // Editorial: newsprint, serif headline, one ink colour.
  paper: { fonts: { head: 'Serif', body: 'InterV', num: 'Serif' }, palettes: [
    { bg: '#f4efe6', ink: '#16140f', soft: '#5d574b', line: '#d8cfbf', card: '#fffaf1', hi: '#d43a2f' },
    { bg: '#efe9dd', ink: '#10161f', soft: '#4c5563', line: '#cfc6b4', card: '#fbf7ee', hi: '#1f4fd1' },
    { bg: '#f6f1e3', ink: '#151515', soft: '#585248', line: '#ddd3bd', card: '#fffdf6', hi: '#0f7a4a' },
  ] },
  // Poster: one loud flat colour, condensed black type.
  poster: { fonts: { head: 'Anton', body: 'InterV', num: 'Anton' }, palettes: [
    { bg: '#ffd23f', ink: '#111111', soft: '#3b3416', line: '#111111', card: '#fff6d6', hi: '#e2362f' },
    { bg: '#ff6b4a', ink: '#120b08', soft: '#3d1b12', line: '#120b08', card: '#ffe3da', hi: '#111111' },
    { bg: '#9fe7ff', ink: '#06141c', soft: '#183644', line: '#06141c', card: '#e9f9ff', hi: '#e2362f' },
  ] },
  // Market terminal: dark grid, monospace figures, a ticker feel for the insight reels.
  terminal: { fonts: { head: 'Mono', body: 'Mono', num: 'Mono' }, palettes: [
    { bg: '#0a0f0c', ink: '#e9f5ee', soft: '#7f9a8a', line: '#1f2d25', card: '#101a14', hi: '#39e58c' },
    { bg: '#0b0b10', ink: '#f2f0ff', soft: '#8b88a6', line: '#24223a', card: '#13121c', hi: '#ffb020' },
    { bg: '#071019', ink: '#e8f3ff', soft: '#7d93aa', line: '#1a2a3a', card: '#0d1824', hi: '#4fc3ff' },
  ] },
  // Clean: white, heavy grotesque, rounded cards.
  clean: { fonts: { head: 'Archivo', body: 'InterV', num: 'Archivo' }, palettes: [
    { bg: '#ffffff', ink: '#0e1116', soft: '#5a6270', line: '#e6e8ec', card: '#f4f6f8', hi: '#1f6feb' },
    { bg: '#f7f7f2', ink: '#101010', soft: '#5c5c55', line: '#e4e4dc', card: '#ffffff', hi: '#ff5a1f' },
    { bg: '#f3f6ff', ink: '#0b1026', soft: '#525a7a', line: '#dde3f5', card: '#ffffff', hi: '#7a3cff' },
  ] },
  // Night: flat dark colour, brand accent, friendly grotesque (no glow, no grain).
  night: { fonts: { head: 'Brico', body: 'InterV', num: 'Brico' }, palettes: [
    { bg: '#111318', ink: '#ffffff', soft: '#9aa1ae', line: '#262a33', card: '#1a1d24', hi: '#ffd23f' },
    { bg: '#14122a', ink: '#ffffff', soft: '#a39fc6', line: '#2a2748', card: '#1d1a39', hi: '#ff7ab6' },
    { bg: '#0f1d1a', ink: '#ffffff', soft: '#97b3aa', line: '#21352f', card: '#152925', hi: '#ffcf5a' },
  ] },
  // Sticker: pastel page, thick outlines, tilted price tags.
  sticker: { fonts: { head: 'Bebas', body: 'InterV', num: 'Bebas' }, palettes: [
    { bg: '#ffe8f1', ink: '#151515', soft: '#4a3b42', line: '#151515', card: '#ffffff', hi: '#ff3d7f' },
    { bg: '#e9f7e1', ink: '#151515', soft: '#3d4a37', line: '#151515', card: '#ffffff', hi: '#ff8a00' },
    { bg: '#eae6ff', ink: '#151515', soft: '#433d5c', line: '#151515', card: '#ffffff', hi: '#00b38f' },
  ] },
};
export const COVERS = ['stack', 'split', 'frame', 'headline'];
export const SCENES = ['plate', 'bleed', 'ticket'];
// Which charts can honestly draw each format's numbers. A pie only where the numbers are parts of one whole.
export const CHARTS = {
  deals: ['pairs', 'columns', 'lollipop'],
  gifts: ['columns', 'pairs', 'lollipop'],
  trend: ['line', 'area', 'steps'],
  stores: ['hbars', 'columns', 'dots'],
  movers: ['columns', 'hbars', 'lollipop'],
  insight: ['donut', 'columns', 'hbars'],
};

// Seasons (Sydney dates). A season changes the kicker and a little decoration, never a claim: a Christmas reel says
// "gift ideas under $50", not that a store is having a sale.
export function season(day) {
  const [, m, d] = day.split('-').map(Number);
  if ((m === 11 && d >= 20) || (m === 12 && d === 1)) return { id: 'blackfriday', kicker: 'Black Friday week', deco: 'tag' };
  if (m === 12 && d >= 2 && d <= 25) return { id: 'christmas', kicker: d >= 18 ? 'Last-minute gifts' : 'Christmas gift ideas', deco: 'snow' };
  if ((m === 12 && d >= 26) || (m === 1 && d <= 4)) return { id: 'boxing', kicker: m === 12 && d <= 28 ? 'Boxing Day' : 'New Year sales week', deco: 'tag' };
  if (m === 1 && d >= 5 && d <= 18) return { id: 'newyear', kicker: 'New year, new set', deco: 'none' };
  if (m === 2 && d >= 7 && d <= 14) return { id: 'valentine', kicker: 'Gift ideas', deco: 'none' };
  return { id: 'none', kicker: '', deco: 'none' };
}

// Small deterministic random numbers: the same day and account always give the same reel.
export function rng(seedText) {
  let h = 2166136261;
  for (const c of seedText) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function isoWeek(day) {
  const d = new Date(day + 'T00:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3);
  const y = d.getUTCFullYear();
  const w1 = new Date(Date.UTC(y, 0, 4));
  return { year: y, week: 1 + Math.round(((d - w1) / 86400000 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7), dow };
}

// The week's running order of formats: seeded by account and ISO week, seven slots, the list cycled to fill the week,
// never the same format twice in a row (also across the Sunday/Monday join, checked against last week's Sunday).
export function weekPlan(account, day, formats) {
  const plan = (y, w) => {
    const r = rng(`${account}:${y}:${w}`);
    let out = [];
    while (out.length < 7) out = out.concat(shuffle(formats, r));
    out = out.slice(0, 7);
    for (let i = 1; i < 7; i++) if (out[i] === out[i - 1]) { const j = out.findIndex((f, k) => k > i && f !== out[i - 1] && f !== out[k - 1]); if (j > 0) [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  };
  const { year, week, dow } = isoWeek(day);
  const p = plan(year, week);
  if (formats.length > 1) {
    const prev = new Date(Date.parse(day) - (dow + 1) * 86400000).toISOString().slice(0, 10);
    const pw = isoWeek(prev);
    const lastSun = plan(pw.year, pw.week)[6];
    if (p[0] === lastSun) { const j = p.findIndex((f, k) => k > 0 && f !== lastSun && f !== p[k - 1] && (k === 6 || f !== p[k + 1])); if (j > 0) [p[0], p[j]] = [p[j], p[0]]; }
  }
  return { today: p[dow], order: p.slice(dow).concat(p.slice(0, dow)) };
}

export const lookKey = (l) => `${l.skin}.${l.palette}|${l.cover}|${l.chart}|${l.scene}`;

// history: [{ day, key }] of earlier reels for this account, newest last.
export function pickLook({ account, day, format, history = [] }) {
  const r = rng(`${account}:${day}:${format}:look`);
  const used = new Set(history.map((h) => h.key));
  const last = history.length ? history[history.length - 1].key.split('|') : [];
  const [lastSkin, lastCover, lastChart] = [last[0]?.split('.')[0], last[1], last[2]];
  const charts = CHARTS[format] || CHARTS.deals;
  const all = [];
  for (const skin of Object.keys(SKINS)) for (let p = 0; p < SKINS[skin].palettes.length; p++) for (const cover of COVERS) for (const chart of charts) for (const scene of SCENES) all.push({ skin, palette: p, cover, chart, scene });
  const fresh = all.filter((l) => !used.has(lookKey(l)) && l.skin !== lastSkin && l.cover !== lastCover && l.chart !== lastChart);
  const pool = fresh.length ? fresh : all.filter((l) => l.skin !== lastSkin);
  const look = pool[Math.floor(r() * pool.length)];
  // A chart recap scene in the video on some days only ("sometimes you have a graph, sometimes you don't"); the cover
  // always carries its small chart. The decoration angle and the accent shape change every day as well.
  return { ...look, chartScene: r() < 0.5, tilt: Math.round((r() * 2 - 1) * 6), shape: Math.floor(r() * 4), key: lookKey(look) };
}
