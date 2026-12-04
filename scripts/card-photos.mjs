// Venue photos for card offers and service offers: opens each offer's own page (only pages that belong to one
// merchant, not shared list pages) and keeps the merchant photo shown there. Respects robots.txt.
// Cache: scripts/card-photos.json (url -> {img, at}); misses are retried after 7 days. Then patches card-offers.json.
import fs from 'node:fs';
const CF = 'scripts/card-photos.json', JF = 'card-offers.json';
const UA = 'Mozilla/5.0 (compatible; OfferSouqBot/0.1; +https://hashmianwaar-ship-it.github.io/offer-souq/)';
const T = new Date().toISOString().slice(0, 10), MAX = Number(process.env.PHOTO_MAX || 120), BUDGET = Number(process.env.PHOTO_MINUTES || 8) * 60e3;
const cache = fs.existsSync(CF) ? JSON.parse(fs.readFileSync(CF, 'utf8')) : {};
for (const [k, v] of Object.entries(cache)) if (!v.img && v.at < new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)) delete cache[k];
const J = JSON.parse(fs.readFileSync(JF, 'utf8'));
const robots = {};
// robots.txt path rule: '*' matches anything, a trailing '$' anchors the end
const robotMatch = (p, path) => new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$|\$$/, '$')).test(path);
async function allowed(u) {
  const x = new URL(u);
  if (!(x.host in robots)) {
    const rules = []; let on = false, seen = false;
    try {
      const r = await fetch(x.origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
      if (r.ok) for (const line of (await r.text()).split(/\r?\n/)) {
        const m = /^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*(#.*)?$/i.exec(line); if (!m) continue;
        const k = m[1].toLowerCase(), v = m[2];
        if (k === 'user-agent') { if (seen) { on = false; seen = false; } on = on || v === '*'; } else { seen = true; if (on && v) rules.push({ p: v, allow: k === 'allow' }); }
      }
    } catch {}
    robots[x.host] = rules;
  }
  let best = null; for (const r of robots[x.host]) if (robotMatch(r.p, x.pathname + x.search) && (!best || r.p.length > best.p.length)) best = r;
  return !best || best.allow;
}
const BAD = /logo|favicon|icon|sprite|placeholder|default|banner-generic|share-image|og-default|cropped-images|\.svg/i;
function pick(html, base) {
  const abs = (u) => { try { return new URL(u.replace(/&amp;/g, '&'), base).href; } catch { return ''; } };
  const og = /<meta[^>]+(?:property|name)=["']og:image["'][^>]*content=["']([^"']+)["']/i.exec(html) || /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']og:image["']/i.exec(html);
  const imgs = [...html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
  const merchant = imgs.find((u) => /merchant|offers?\/|deals?\/|partner|venue|outlet|restaurant/i.test(u) && /\.(jpe?g|png|webp)/i.test(u) && !BAD.test(u));
  for (const u of [merchant, og && og[1]]) if (u && !BAD.test(u)) return abs(u);
  return '';
}
const offers = Object.values(J.offers || {});
const uses = {}; for (const o of offers) if (o.url) uses[o.url] = (uses[o.url] || 0) + 1;
let looked = 0, found = 0; const t0 = Date.now();
for (const o of offers) {
  if (o.img || !o.url || uses[o.url] > 1 || !/^https:/.test(o.url)) continue;
  const c = cache[o.url]; if (c) { if (c.img) o.img = c.img; continue; }
  if (looked >= MAX || Date.now() - t0 > BUDGET) continue; looked++;
  let img = '';
  try {
    if (await allowed(o.url)) {
      try { const r = await fetch(o.url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(20000) }); if (r.ok) img = pick(await r.text(), o.url); } catch {}
      if (!img && process.env.APIFY_TOKEN) { // some bank sites refuse plain requests from cloud servers
        const q = new URLSearchParams({ url: o.url, formats: 'html', unwrap: 'true' });
        const r = await fetch('https://apify--web-fetch.apify.actor/?' + q, { headers: { Authorization: 'Bearer ' + process.env.APIFY_TOKEN }, signal: AbortSignal.timeout(60000) });
        if (r.ok) img = pick(await r.text(), o.url);
      }
    }
  } catch {}
  cache[o.url] = img ? { img, at: T } : { at: T };
  if (img) { o.img = img; found++; }
  await new Promise((r) => setTimeout(r, 500));
}
fs.writeFileSync(CF, JSON.stringify(cache, null, 0));
fs.writeFileSync(JF, JSON.stringify(J, null, 0));
console.log(`venue photos: looked up ${looked}, found ${found}; offers with a photo ${offers.filter((o) => o.img).length} of ${offers.length}`);
