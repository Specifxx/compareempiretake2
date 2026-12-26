// node social/reels/history.mjs <dir on the reels branch> > history.json
// Every earlier reel's look and format, oldest first, for pickLook (never the same look twice) and the format picker.
import { readdirSync, readFileSync, existsSync } from 'fs';
const dir = process.argv[2];
const out = [];
if (existsSync(dir)) for (const d of readdirSync(dir).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort()) {
  try { const s = JSON.parse(readFileSync(`${dir}/${d}/spec.json`, 'utf8')); if (s.lookKey) out.push({ day: d, key: s.lookKey, format: s.format }); } catch {}
}
process.stdout.write(JSON.stringify(out));
