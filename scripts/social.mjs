// Manual helper: reads each store's own home page and notes the Instagram, Facebook and TikTok pages it links to.
// Only the store's website is read (robots.txt respected); social sites themselves are never fetched.
// Output: scripts/social.json = { storeId: { ig, fb, tt, from } }. Also takes links mapped on OpenStreetMap (chains branch file, if present).
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync('data.json', 'utf8'));
let X = {}; try { X = JSON.parse(fs.readFileSync('scripts/stores-extra.json', 'utf8')); } catch {}
const TOKEN = process.env.APIFY_TOKEN;
const UA = 'Mozilla/5.0 (compatible; OfferSouqBot/0.1; +https://hashmianwaar-ship-it.github.io/offer-souq/)';
const robots = {};
// robots.txt path rule: '*' matches anything, a trailing '$' anchors the end
const robotMatch = (p, path) => new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$|\$$/, '$')).test(path);
async function allowed(u) {
  const x = new URL(u);
  if (!(x.host in robots)) {
    let rules = [];
    try { const r = await fetch(x.origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) }); if (r.ok) rules = parseRobots(await r.text()); } catch {}
    robots[x.host] = rules;
  }
  const path = x.pathname + x.search; let best = null;
  for (const r of robots[x.host]) if (robotMatch(r.p, x.pathname + x.search) && (!best || r.p.length > best.p.length)) best = r;
  return !best || best.allow;
}
function parseRobots(txt) {
  const out = []; let on = false, seen = false;
  for (const line of txt.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*(#.*)?$/i.exec(line); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'user-agent') { if (seen) { on = false; seen = false; } on = on || v === '*' || /offersouq/i.test(v); }
    else { seen = true; if (on && v) out.push({ p: v, allow: k === 'allow' }); }
  }
  return out;
}
async function viaPlain(u) { const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(20000) }); return r.ok ? await r.text() : ''; }
async function viaApify(u) {
  if (!TOKEN) return '';
  const q = new URLSearchParams({ url: u, formats: 'html', unwrap: 'true' });
  const r = await fetch('https://apify--web-fetch.apify.actor/?' + q, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(45000) });
  return r.ok ? await r.text() : '';
}

const OUT = 'scripts/social.json';
const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const BAD = /^(sharer|share|dialog|plugins|tr|intent|home|login|hashtag|explore|p|reel|reels|stories|watch|groups|events|pages|profile\.php|people|policy|legal|privacy|help|about|appstore|apple|google)$/i;
function grab(html) {
  const r = {}, cnt = (re, k) => { const c = {}; for (const m of html.matchAll(re)) { const h = decodeURIComponent(m[1]).replace(/\/$/, ''); if (!h || BAD.test(h)) continue; c[h] = (c[h] || 0) + 1; } const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; if (best) r[k] = best[0]; };
  cnt(/https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9_.]{2,30})\/?(?=["'?#\s<])/g, 'ig');
  cnt(/https?:\/\/(?:www\.|m\.|web\.|business\.)?facebook\.com\/([A-Za-z0-9_.\-]{3,60})\/?(?=["'?#\s<])/g, 'fb');
  cnt(/https?:\/\/(?:www\.)?tiktok\.com\/@([A-Za-z0-9_.]{2,30})/g, 'tt');
  return r;
}
const stores = Object.assign({}, D.stores); for (const [id, s] of Object.entries(X)) if (!stores[id] && !s.patch) stores[id] = s;
for (const [id, s] of Object.entries(stores)) {
  const site = s.online || (s.channels || []).map((c) => c.url).find((u) => /^https?:/.test(u || '') && !/instagram|facebook|tiktok/.test(u));
  if (!site || (out[id] && out[id].from === 'site' && out[id].at > new Date(Date.now() - 30 * 864e5).toISOString())) continue;
  let html = '';
  try { if (await allowed(site)) { html = await viaPlain(site).catch(() => ''); if (html.length < 2000 || !/instagram|facebook/.test(html)) html = await viaApify(site).catch(() => html); } } catch {}
  const r = grab(html || '');
  console.log(id, site, JSON.stringify(r));
  if (Object.keys(r).length) out[id] = Object.assign({}, r, { from: 'site', at: new Date().toISOString().slice(0, 10) });
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(Object.keys(out).length, 'stores with social links');
