// node social/reels/pick.mjs <outdir> [--account empire|rift] [--format f] [--day YYYY-MM-DD] [--history file.json]
// Chooses today's story (the week's format rotation, looks.mjs weekPlan) from the account's real data (data-*.mjs),
// today's look (pickLook: never a look used before, per --history), downloads the photos and writes spec.json and
// caption.txt for render.mjs and stage.html. Every number comes from the account's own public data.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import path from 'path';
import { SKINS, season, weekPlan, pickLook, rng } from './looks.mjs';
import * as rift from './data-rift.mjs';
import * as empire from './data-empire.mjs';
import * as tcg from './data-tcg.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };

// The bio link on each profile, and the words that send people to it (owner, 2026-11-29: "really good ways to funnel
// visitors into our website"). Instagram makes no link in a reel or caption clickable, so every reel ends on the bio
// link and the caption names the page; the page itself carries the utm tags (utm_source=instagram).
export const ACCOUNTS = {
  // The account key stays `rift` (its secrets, its rift/<day> folder and looks-rift.json); since 2026-11-29 (owner) it is
  // @tcgprices.app, one account for every card game.
  rift: { data: tcg, color: tcg.BRAND.blue, bio: 'tcgprices.app/ig', logo: () => readFileSync(path.join(here, 'tcg-mark.svg'), 'utf8') },
  empire: { data: empire, color: '#5b3df5', bio: 'compareempire.com/links', logo: () => '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#5B3DF5"/><path d="M14 44V22l9 8 9-12 9 12 9-8v22z" fill="#fff"/><rect x="14" y="47" width="36" height="5" rx="2.5" fill="#fff" opacity=".7"/></svg>' },
};

// The Santa hat on the account's mark, as on the sites (owner: until 27 December).
const hatOn = (day) => day.slice(5) >= '11-20' && day.slice(5) <= '12-27';

export async function chooseStory(account, day, history = [], force) {
  const A = ACCOUNTS[account];
  const sea = season(day);
  // Gift reels only in a gift season; outside one the week rotates the rest.
  const formats = A.data.FORMATS.filter((f) => f !== 'gifts' || ['christmas', 'valentine', 'blackfriday'].includes(sea.id));
  const { order } = weekPlan(account, day, [...new Set(formats)]);
  const tries = force ? [force] : order;
  const seenFormats = new Set();
  for (const f of tries) {
    if (seenFormats.has(f)) continue; seenFormats.add(f);
    // k: which candidate inside the format (a different product on a rerun of the format the same week).
    const k = history.filter((h) => h.format === f).length;
    const st = account === 'rift' ? await A.data.story(f, day, k, history) : await A.data.story(f, day, k);
    if (st) return { story: st, season: sea };
    console.error(`skip ${f}: no honest story in today's data`);
  }
  throw new Error(`${account}: no format had a story today`);
}

async function main() {
  const out = process.argv[2];
  const account = arg('account', 'empire'), day = arg('day', new Date().toISOString().slice(0, 10));
  const histFile = arg('history');
  const history = histFile && existsSync(histFile) ? JSON.parse(readFileSync(histFile, 'utf8')) : [];
  const A = ACCOUNTS[account];
  const { story, season: sea } = await chooseStory(account, day, history, arg('format'));
  const look = pickLook({ account, day, format: story.format, history });
  const skin = SKINS[look.skin];
  const palette = { ...skin.palettes[look.palette] };
  // TCG Prices' colour is its blue: the accent stays the brand blue, in a shade that reads on the page.
  const brandColor = account === 'rift' ? (palette.bg && parseInt(palette.bg.slice(1, 3), 16) < 90 ? tcg.BRAND.blueLight : tcg.BRAND.blue) : (story.site?.accent || A.color);
  if (account === 'rift') palette.hi = brandColor;

  mkdirSync(path.join(out, 'img'), { recursive: true });
  const fetchImg = async (url, name) => {
    if (!url) return null;
    const big = url.replace(/_200w\.jpg$/, '_in_1000x1000.jpg').replace(/([?&]width=)\d+/, '$1900');
    const buf = await fetch(big).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
      || await fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    if (!buf) return null;
    writeFileSync(path.join(out, 'img', name), Buffer.from(buf));
    return `img/${name}`;
  };
  if (story.items) {
    const kept = [];
    for (const [i, d] of story.items.entries()) { const f = await fetchImg(d.imgUrl, `${i}.jpg`); if (f) kept.push({ ...d, imgFile: f }); }
    if (kept.length < 2 && !process.env.REEL_NO_IMAGES) throw new Error('photos missing');
    story.items = kept.length >= 2 ? kept : story.items.map((d) => ({ ...d, imgFile: null }));
  }
  if (story.imgUrl) { const f = await fetchImg(story.imgUrl, 'hero.jpg'); if (f) story.imgFile = f; }

  const date = new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const name = account === 'rift' ? 'TCG Prices' : (story.site?.name || 'Compare Empire');
  const host = story.host || (account === 'rift' ? 'tcgprices.app' : 'compareempire.com');
  const spec = {
    account, day, format: story.format, lookKey: look.key, look, fonts: skin.fonts, palette, season: sea, dateLabel: date,
    seed: Math.floor(rng(`${account}:${day}:seed`)() * 100000),
    brand: { name: account === 'rift' ? 'TCG Prices' : 'Compare Empire', color: brandColor, logo: A.logo(), hat: account === 'rift' && hatOn(day) },
    host, story,
    endHead: account === 'rift' ? 'Every store. One list.' : name,
    endLine: account === 'rift' ? 'Pokémon, Magic, One Piece, Riftbound and more: the cheapest store, checked every day.' : `${host}: every store, compared daily.`,
    fine: `${story.basis}, ${date}, before shipping. Prices change. ${story.fine || (account === 'rift' ? tcg.BRAND.fine : empire.BRAND.fine)}`,
    coverAt: 1.9,
  };
  writeFileSync(path.join(out, 'spec.json'), JSON.stringify(spec, null, 1));
  writeFileSync(path.join(out, 'caption.txt'), caption(spec, A));
  console.log(`picked ${account} ${story.format}${story.site ? ' ' + story.site.id : ''} ${look.key}`);
}

// The caption: the hook, the real numbers, one clear next step, the date the prices were read.
export function caption(spec, A) {
  const st = spec.story, s = spec.season;
  const hook = `${s.kicker ? s.kicker + ': ' : ''}${st.hook || `${st.big}. ${st.head}`}`.replace(/\.\.$/, '.');
  const cta = spec.account === 'rift'
    ? `👉 Tap the link in our bio (${A.bio}) for today's cheapest store on every box, in every game. Free, no sign-up.${st.site?.host ? `\n📍 Every ${st.site.topic} price, every day: ${st.site.host}` : ''}\n➕ Follow @tcgprices.app for a new price check every day.`
    : `👉 Every store compared on ${spec.host}: tap the link in our bio.`;
  // Cardboard Hero (CA) code, issued 2026-11-24, 5% off, sale items excluded; the owner wants it seen (2026-12-01).
  // Stops on its own on 2026-12-24, the re-check date, so a lapsed code is never promoted.
  const codeLine = spec.account === 'rift' && Date.now() < Date.UTC(2026, 11, 24)
    ? '\n🍁 #ad Canada: 5% off at Cardboard Hero with code COMPEMP5 (sale items excluded; we earn a commission).' : '';
  const ask = spec.account === 'rift' ? '💬 Which game or box should we price next? Comment it.' : '💬 What should we compare next? Comment it.';
  const tags = spec.account === 'rift' ? `${st.tags || ''} ${tcg.BRAND.tags}`.trim().split(' ').filter((t, i, a) => a.indexOf(t) === i).join(' ') : `${st.tags || ''} ${empire.BRAND.tags}`.trim();
  return `${hook}\n${st.sub.replace(/\.$/, "")}:\n\n${st.captionLines.join('\n')}\n\n${cta}${codeLine}\n${ask}\n\nChecked ${spec.dateLabel} (${st.basis}), before shipping; prices move fast.\n\n${tags}`;
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
