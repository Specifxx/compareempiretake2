// node social/giveaway/post-carousel.mjs <dir> : publishes <dir>/s1.jpg..sN.jpg (served by jsdelivr at this commit) as ONE
// Instagram carousel on the RiftCompare/@tcgprices.app account, caption from <dir>/caption.txt. Child containers
// (is_carousel_item), then a CAROUSEL container, then media_publish. Needs IG_ACCESS_TOKEN_RIFT and IG_USER_ID_RIFT.
// Never posts the same carousel twice (writes <dir>/posted.json, which the workflow commits to the reels branch).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
const dir = process.argv[2];
const token = process.env.IG_ACCESS_TOKEN_RIFT, user = process.env.IG_USER_ID_RIFT, sha = process.env.GITHUB_SHA;
if (!token || !user) { console.log('Instagram token missing: nothing posted.'); process.exit(0); }
if (existsSync(`${dir}/posted.json`)) { console.log('already posted'); process.exit(0); }
const G = token.startsWith('EAA') ? 'https://graph.facebook.com/v21.0' : 'https://graph.instagram.com/v21.0';
const slides = readdirSync(dir).filter((f) => /^s\d+\.jpg$/.test(f)).sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)));
if (slides.length < 2 || slides.length > 10) throw new Error(`need 2-10 slides, found ${slides.length}`);
const caption = readFileSync(`${dir}/caption.txt`, 'utf8').trim();
async function call(path, params, method = 'POST') {
  const body = new URLSearchParams({ ...params, access_token: token });
  const r = method === 'GET' ? await fetch(`${G}/${path}?${body}`) : await fetch(`${G}/${path}`, { method, body });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`${path}: ${JSON.stringify(j.error || j)}`);
  return j;
}
async function ready(id) {
  for (let i = 0; ; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const s = await call(id, { fields: 'status_code,status' }, 'GET');
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED' || i > 40) throw new Error(`container ${id}: ${JSON.stringify(s)}`);
  }
}
const kids = [];
for (const f of slides) {
  const c = await call(`${user}/media`, { image_url: `https://cdn.jsdelivr.net/gh/Specifxx/compareempiretake2@${sha}/${dir}/${f}`, is_carousel_item: 'true' });
  await ready(c.id); kids.push(c.id);
}
const car = await call(`${user}/media`, { media_type: 'CAROUSEL', children: kids.join(','), caption });
await ready(car.id);
const p = await call(`${user}/media_publish`, { creation_id: car.id });
const m = await call(p.id, { fields: 'permalink' }, 'GET');
writeFileSync(`${dir}/posted.json`, JSON.stringify({ id: p.id, permalink: m.permalink, at: new Date().toISOString() }) + '\n');
console.log(`posted ${m.permalink}`);
