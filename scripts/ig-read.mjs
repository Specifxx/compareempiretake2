// One-off, read-only: @tcgprices.app's own post and account figures. Writes out.json, which the job encrypts before logging.
import { writeFileSync } from 'fs';
const t = process.env.IG_ACCESS_TOKEN;
const G = t.startsWith('EAA') ? 'https://graph.facebook.com/v21.0' : 'https://graph.instagram.com/v21.0';
const u = process.env.IG_USER_ID || 'me';
const get = async (p, q = {}) => {
  const j = await (await fetch(`${G}/${p}?${new URLSearchParams({ ...q, access_token: t })}`)).json();
  if (j.paging) j.paging = { after: j.paging.next ? j.paging.cursors?.after : undefined };
  return j;
};
const out = { me: await get(u, { fields: 'username,followers_count,follows_count,media_count' }), media: [], account: {} };
let after;
for (let i = 0; i < 10; i++) {
  const j = await get(`${u}/media`, { limit: '50', fields: 'id,timestamp,media_type,media_product_type,like_count,comments_count,permalink,caption', ...(after ? { after } : {}) });
  if (j.error) { out.mediaError = j.error; break; }
  out.media.push(...j.data); after = j.paging?.after; if (!after) break;
}
for (let i = 0; i < out.media.length; i += 8) await Promise.all(out.media.slice(i, i + 8).map(async (m) => {
  const j = await get(`${m.id}/insights`, { metric: 'reach,views,saved,shares' });
  m.ins = j.data ? Object.fromEntries(j.data.map((d) => [d.name, d.values?.[0]?.value])) : j.error?.message;
}));
const day = 86400, end = Math.floor(Date.parse('2026-12-25T00:00:00Z') / 1000);
for (let w = 0; w < 14; w++) {
  const until = end - w * 7 * day, since = until - 7 * day, k = new Date(since * 1000).toISOString().slice(0, 10);
  const [tot, daily, fol] = await Promise.all([
    get(`${u}/insights`, { metric: 'reach,views,profile_views,website_clicks,profile_links_taps,total_interactions', period: 'day', metric_type: 'total_value', since, until }),
    get(`${u}/insights`, { metric: 'reach', period: 'day', since, until }),
    get(`${u}/insights`, { metric: 'follows_and_unfollows', period: 'day', metric_type: 'total_value', breakdown: 'follow_type', since, until }),
  ]);
  out.account[k] = { tot: tot.data?.map((d) => [d.name, d.total_value?.value]) || tot.error, daily: daily.data?.[0]?.values || daily.error, fol: fol.data?.[0]?.total_value || fol.error };
}
writeFileSync('out.json', JSON.stringify(out));
