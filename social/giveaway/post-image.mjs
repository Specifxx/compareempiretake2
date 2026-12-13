// node social/giveaway/post-image.mjs <slug> : publishes social/giveaway/<day>/<slug>.png (served by jsdelivr at
// this commit) as one Instagram feed photo on the RiftCompare/@tcgprices.app account, caption from captions.json.
// Needs IG_ACCESS_TOKEN_RIFT and IG_USER_ID_RIFT. Never posts the same slug twice (writes posted-<slug>.json).
import { readFileSync, writeFileSync, existsSync } from 'fs';
const [slug] = process.argv.slice(2);
const dir = 'social/giveaway/2026-12-14';
const token = process.env.IG_ACCESS_TOKEN_RIFT, user = process.env.IG_USER_ID_RIFT, sha = process.env.GITHUB_SHA;
if (!token || !user) { console.log('Instagram token missing: nothing posted.'); process.exit(0); }
if (existsSync(`${dir}/posted-${slug}.json`)) { console.log('already posted', slug); process.exit(0); }
const G = token.startsWith('EAA') ? 'https://graph.facebook.com/v21.0' : 'https://graph.instagram.com/v21.0';
const captions = JSON.parse(readFileSync(`${dir}/captions.json`, 'utf8'));
const image_url = `https://cdn.jsdelivr.net/gh/Specifxx/compareempiretake2@${sha}/${dir}/${slug}.png`;
async function call(path, params, method = 'POST') {
  const body = new URLSearchParams({ ...params, access_token: token });
  const r = method === 'GET' ? await fetch(`${G}/${path}?${body}`) : await fetch(`${G}/${path}`, { method, body });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`${path}: ${JSON.stringify(j.error || j)}`);
  return j;
}
const c = await call(`${user}/media`, { image_url, caption: captions[slug] });
for (let i = 0; ; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const s = await call(c.id, { fields: 'status_code,status' }, 'GET');
  if (s.status_code === 'FINISHED') break;
  if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED' || i > 30) throw new Error(`container ${c.id}: ${JSON.stringify(s)}`);
}
const p = await call(`${user}/media_publish`, { creation_id: c.id });
writeFileSync(`${dir}/posted-${slug}.json`, JSON.stringify({ id: p.id, at: new Date().toISOString() }) + '\n');
console.log('posted', slug, p.id);
