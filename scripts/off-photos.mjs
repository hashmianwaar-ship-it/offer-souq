// Matches packaged grocery offers to Open Food Facts products and stores the product's front photo
// (CC BY-SA 3.0, credited "Open Food Facts contributors"). Runs after the daily collector.
// Search is limited to 10 requests a minute, so each run checks at most MAX titles, one every 6.5 s,
// and remembers misses for 14 days.
import fs from 'node:fs';
const FILE = new URL('../data.json', import.meta.url);
const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const MAX = Number(process.env.OFF_MAX || 120);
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
  const fwd = want.filter((w) => have.has(w)).length / want.length;
  return fwd >= 0.6 && back(title, p.product_name) >= 0.85 ? fwd : 0;
}
// how much of the matched product's name is in the offer title (stops "Sprite drink" matching "Sprite candy")
function back(title, name) { const t = new Set(words(title)), n = [...new Set(words(name))]; return n.length ? n.filter((w) => t.has(w)).length / n.length : 0; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(u) {
  for (let a = 0; a < 3; a++) { // back off and retry when the service is busy
    const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
    if (r.status !== 503 && r.status !== 429) return r.ok ? r.json() : null;
    await sleep(20000 * (a + 1));
  }
  throw new Error('rate limited');
}
const nameOf = (p) => p.product_name || p.product_name_en || Object.entries(p).find(([k, v]) => /^product_name_/.test(k) && v)?.[1] || '';
async function lookup(title, brand) {
  const q = query(title); if (q.split(' ').length < 2) return { miss: true, at: T };
  // candidates from the Open Food Facts search service (search.openfoodfacts.org)
  const j = await getJson('https://search.openfoodfacts.org/search?' + new URLSearchParams({ q, langs: 'en', page_size: '12', fields: 'code,product_name,product_name_en,brands' }));
  let best = null, bs = 0;
  for (const h of (j && j.hits) || []) {
    const p = { product_name: nameOf(h), brands: (Array.isArray(h.brands) ? h.brands : [h.brands]).map((x) => String(x || '').replace(/^[a-z]{2}:/, '')).join(' '), image_front_url: 'x' };
    const sc = score(title, brand, p); if (sc > bs) { bs = sc; best = { code: h.code, name: p.product_name }; }
  }
  await sleep(1500);
  if (!best || bs < 0.6) return { miss: true, at: T };
  // the front photo from the product record (15 reads a minute allowed)
  const pr = await getJson(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(best.code)}?fields=image_front_url,product_name`);
  await sleep(4500);
  const img = pr && pr.product && pr.product.image_front_url;
  if (!img) return { miss: true, at: T };
  return { img, code: best.code, name: String(best.name || pr.product.product_name || '').slice(0, 120), score: Math.round(bs * 100) / 100, at: T };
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
}
// apply cache to offers
let applied = 0;
for (const o of Object.values(D.offers)) {
  const c = cache[query(o.title)];
  if (c && !c.miss && back(o.title, c.name) >= 0.85) { o.ofi = { img: c.img, code: c.code, name: c.name }; applied++; } else if (o.ofi) delete o.ofi;
}
fs.writeFileSync(FILE, JSON.stringify(D, null, 1));
console.log(`Open Food Facts: checked ${n} titles, ${hit} matched; ${applied} offers have a product photo; ${todo.size - n} titles left for later runs.`);
