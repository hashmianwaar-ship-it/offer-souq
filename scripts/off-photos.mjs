// Matches packaged grocery offers to Open Food Facts products and stores the product's front photo
// (CC BY-SA 3.0, credited "Open Food Facts contributors"). Runs after the daily collector.
// Search is limited to 10 requests a minute, so each run checks at most MAX titles, one every 6.5 s,
// and remembers misses for 14 days.
import fs from 'node:fs';
const FILE = new URL('../data.json', import.meta.url);
const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const MAX = Number(process.env.OFF_MAX || 45);
const UA = 'OfferSouq/1.0 (https://github.com/hashmianwaar-ship-it/offer-souq)';
const T = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
const FOOD = new Set(['groc', 'bev', 'baby']);
const STOP = new Set('the and with for of in a an pack x g kg ml l ltr litre liter pcs piece pieces gm gms promo value free new flavor flavour assorted bottle can jar box bag pouch tin'.split(' '));
const words = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w) && !/^\d+(\.\d+)?$/.test(w) && !/^\d+(g|kg|ml|l|s|pcs|x)$/.test(w));
const query = (title) => words(title.replace(/\b(pack of|value pack)\b.*$/i, '').replace(/\d+(\.\d+)?\s*(g|kg|ml|l|ltr|cl|gm|gms|pcs|s)\b/gi, '')).slice(0, 7).join(' ');
D.meta = D.meta || {}; const cache = (D.meta.offCache = D.meta.offCache || {});
for (const [k, v] of Object.entries(cache)) if (v && v.miss && v.at < new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10)) delete cache[k];

function score(title, brand, p) {
  const want = words(title), have = new Set(words(`${p.product_name || ''} ${p.brands || ''}`));
  if (!want.length || !p.image_front_url) return 0;
  const b = words(brand)[0];
  if (b && !have.has(b)) return 0; // brand must match
  return want.filter((w) => have.has(w)).length / want.length;
}
async function lookup(title, brand) {
  const q = query(title); if (q.split(' ').length < 2) return { miss: true, at: T };
  const u = 'https://world.openfoodfacts.org/cgi/search.pl?' + new URLSearchParams({ search_terms: q, search_simple: '1', action: 'process', json: '1', page_size: '8', fields: 'code,product_name,brands,image_front_url,image_front_small_url' });
  let r;
  for (let a = 0; a < 3; a++) { // back off and retry when the shared search service is busy
    r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
    if (r.status !== 503 && r.status !== 429) break;
    await new Promise((ok) => setTimeout(ok, 30000 * (a + 1)));
  }
  if (r.status === 503 || r.status === 429) throw new Error('rate limited');
  const j = await r.json();
  let best = null, bs = 0;
  for (const p of j.products || []) { const s = score(title, brand, p); if (s > bs) { bs = s; best = p; } }
  if (!best || bs < 0.6) return { miss: true, at: T };
  return { img: best.image_front_url, code: best.code, name: String(best.product_name || '').slice(0, 120), score: Math.round(bs * 100) / 100, at: T };
}
const todo = new Map();
for (const o of Object.values(D.offers)) {
  if (o.gone || !(FOOD.has(o.cat) || o.storeId === 'throwmenot') || o.cat === 'fresh') continue;
  const key = query(o.title); if (!key) continue;
  if (key in cache) continue;
  if (!todo.has(key)) todo.set(key, o);
}
let n = 0, hit = 0;
for (const [key, o] of todo) {
  if (n >= MAX) break;
  try { const res = await lookup(o.title, o.brand || ''); cache[key] = res; n++; if (!res.miss) hit++; }
  catch (e) { console.log('stop:', e.message); break; }
  await new Promise((r) => setTimeout(r, 8000));
}
// apply cache to offers
let applied = 0;
for (const o of Object.values(D.offers)) {
  const c = cache[query(o.title)];
  if (c && !c.miss) { o.ofi = { img: c.img, code: c.code, name: c.name }; applied++; } else if (o.ofi) delete o.ofi;
}
fs.writeFileSync(FILE, JSON.stringify(D, null, 1));
console.log(`Open Food Facts: checked ${n} titles, ${hit} matched; ${applied} offers have a product photo; ${todo.size - n} titles left for later runs.`);
