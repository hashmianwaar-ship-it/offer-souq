// Fills in the store's own product photo for offers that came without one, from the product page's
// og:image / product image tag. Tries a plain request first, then the Apify fetcher. Respects robots.txt.
// Remembers results per product URL (misses for 7 days). Runs after the daily collector.
import fs from 'node:fs';
const FILE = new URL('../data.json', import.meta.url);
const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const MAX = Number(process.env.PHOTO_MAX || 150), TOKEN = process.env.APIFY_TOKEN;
const UA = 'Mozilla/5.0 (compatible; OfferSouqBot/0.1; +https://hashmianwaar-ship-it.github.io/offer-souq/)';
const T = new Date().toISOString().slice(0, 10);
D.meta = D.meta || {}; const cache = (D.meta.imgCache = D.meta.imgCache || {});
for (const [k, v] of Object.entries(cache)) if (v.miss && v.at < new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)) delete cache[k];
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
const pick = (html, base) => {
  const m = /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/i.exec(html) || /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']og:image["']/i.exec(html)
    || /"image"\s*:\s*\[?\s*"(https:[^"]+\.(?:jpe?g|png|webp)[^"]*)"/i.exec(html);
  if (!m) return '';
  try { const u = new URL(m[1].replace(/&amp;/g, '&'), base).href; return /logo|placeholder|default/i.test(u) ? '' : u; } catch { return ''; }
};
async function viaPlain(u) { const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(20000) }); return r.ok ? await r.text() : ''; }
async function viaApify(u) {
  if (!TOKEN) return '';
  const q = new URLSearchParams({ url: u, formats: 'html', unwrap: 'true' });
  const r = await fetch('https://apify--web-fetch.apify.actor/?' + q, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(45000) });
  return r.ok ? await r.text() : '';
}
let done = 0, found = 0; const t0 = Date.now(), BUDGET = Number(process.env.PHOTO_MINUTES || 10) * 60e3;
const hostFail = {}; // a host whose pages give no photo 3 times running is skipped for this run
const save = () => fs.writeFileSync(FILE, JSON.stringify(D));
const todo = Object.values(D.offers).filter((o) => !o.img && o.url && /^https:/.test(o.url));
for (const o of todo) {
  const c = cache[o.url];
  if (c) { if (c.img) o.img = c.img; continue; }
  const host = new URL(o.url).host;
  if (done >= MAX || Date.now() - t0 > BUDGET || (hostFail[host] || 0) >= 3) continue; done++;
  let img = '';
  try {
    if (await allowed(o.url)) {
      img = pick(await viaPlain(o.url).catch(() => ''), o.url);
      if (!img && (hostFail[host] || 0) < 2) img = pick(await viaApify(o.url).catch(() => ''), o.url);
    }
  } catch {}
  cache[o.url] = img ? { img, at: T } : { miss: true, at: T };
  if (img) { o.img = img; found++; hostFail[host] = 0; } else hostFail[host] = (hostFail[host] || 0) + 1;
  if (done % 20 === 0) save();
}
save();
console.log(Object.entries(hostFail).map(([h, n]) => h + ':' + n).join(' '));
console.log(`store photos: looked up ${done}, found ${found}, offers still without photo ${Object.values(D.offers).filter((o) => !o.img).length}`);
