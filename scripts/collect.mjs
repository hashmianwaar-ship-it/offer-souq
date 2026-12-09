// Daily offer refresh for the public site. Runs in GitHub Actions (see .github/workflows/refresh.yml).
// Reads each store page listed in data.json "sources" through Apify Web Fetch, keeps only products the
// store shows at a reduced price, records price drops, ends offers the store no longer lists, and writes
// data.json back. Needs the APIFY_TOKEN secret. Respects each site's robots.txt.
import fs from 'node:fs';
import { robotsRules, robotsAllows, PARSERS, parserFor, catFor, unitOf, brandOf, hashId } from './parsers.mjs';

const TOKEN = process.env.APIFY_TOKEN;
if (!TOKEN) { console.error('APIFY_TOKEN is not set. Add it under Settings → Secrets and variables → Actions.'); process.exit(1); }
const FILE = new URL('../data.json', import.meta.url);
const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const pad = (n) => String(n).padStart(2, '0');
const dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const now = new Date(Date.now() + 4 * 3600e3); // UAE time (UTC+4)
const T = dstr(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())));
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ENDPOINT = process.env.APIFY_FETCH_URL || 'https://apify--web-fetch.apify.actor/';

// Files that need no browser (Shopify product JSON, robots.txt) are fetched directly first, to save Apify usage; Apify is
// the fallback. When the Apify allowance is used up (HTTP 402/403), only those direct fetches keep working.
let APIFY_OFF = false;
async function direct(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; OfferSouqBot/1.0; +https://hashmianwaar-ship-it.github.io/offer-souq/)', Accept: '*/*' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} (direct fetch)`);
  return await r.text();
}
const RAW = /(\.json(\?|$)|\/robots\.txt$)/i;
async function fetchPage(url, format, wait) {
  if (format === 'text' && !wait && RAW.test(url)) { try { const t = await direct(url); if (t && t.length > 20 && !/^\s*<!doctype html|<html/i.test(t.slice(0, 200)) || /robots\.txt$/i.test(url)) return t; } catch {} }
  if (APIFY_OFF) { if (format === 'text') return direct(url); throw new Error('Apify allowance used up; this page needs rendering'); }
  const q = new URLSearchParams({ url, formats: format, unwrap: 'true' });
  if (wait) q.set('wait', String(wait)); // render in a browser for pages that load products with scripts
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await fetch(ENDPOINT + '?' + q, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(150000) });
    if (r.ok) return await r.text();
    if (r.status === 402 || r.status === 403) { APIFY_OFF = true; console.log('! Apify allowance used up: falling back to direct fetches'); return fetchPage(url, format, wait); }
    if (attempt === 2 || r.status < 500) throw new Error(`Apify answered HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
    await new Promise((res) => setTimeout(res, 3000));
  }
}
const robots = {};
async function allowed(url) {
  const u = new URL(url);
  if (!(u.host in robots)) { try { robots[u.host] = robotsRules(await fetchPage(u.origin + '/robots.txt', 'text')); } catch { robots[u.host] = []; } }
  return robotsAllows(robots[u.host], u.pathname + u.search);
}

const promoOf = (it) => (it.was ? `${Math.round((1 - it.now / it.was) * 100)}% OFF` : `${it.pct}% OFF`) + (it.promo ? ` · ${it.promo}` : '');
const results = [];
// Everyday shelf prices (prices.json): grocery products at their normal price, so the comparison and best basket can
// price staples that are not on offer this week. Never shown as deals. Sources with "prices": true only feed this file.
const PFILE = new URL('../prices.json', import.meta.url);
const PR = (() => { try { return JSON.parse(fs.readFileSync(PFILE, 'utf8')); } catch { return { items: {} }; } })();
PR.items = PR.items || {};
const GROC = new Set(['groc', 'fresh', 'bev', 'house', 'baby']);  // categories whose regular prices feed the comparison and basket
const ONLY = (process.env.ONLY || '').split(',').map((x) => x.trim()).filter(Boolean); // manual runs: only these source ids (prefixes)
const STARTED = Date.now(), BUDGET = 38 * 60e3; // stop starting new pages after 38 minutes so the run always saves
async function doSource(id, src) {
  const row = { id, title: src.title };
  if (Date.now() - STARTED > BUDGET) { Object.assign(row, { ok: false, err: 'skipped: time budget used up (offers kept from last run)' }); console.log(`… ${row.title}: ${row.err}`); results.push(row); return; }
  try {
    const st = D.stores[src.storeId]; if (!st) throw new Error('store missing');
    if (!(await allowed(src.url))) throw new Error("robots.txt does not allow this page");
    const P = PARSERS[src.parser] || PARSERS[parserFor(src.url)];
    let all = P.fn(await fetchPage(src.url, P.fmt, src.wait), src.url);
    if (src.only) { const rx = new RegExp(src.only, 'i'); all = all.filter((x) => rx.test(x.title + ' ' + (x.kind || ''))); } // e.g. only abayas from a store that also sells homeware
    // A store's own product feed (Shopify products.json) answering with no products, or none on offer, means the sale is over:
    // end its offers now rather than keeping them for two more days. A web page with nothing found may just have changed layout.
    const feed = /products\.json/.test(src.url);
    const saleOver = (why) => {
      let gone = 0; for (const [, o] of Object.entries(D.offers)) if (o.flyerId === id && !o.gone && o.end >= T) { o.gone = true; o.end = addDays(T, -1); gone++; }
      const f = D.flyers[id]; if (f) Object.assign(f, { seen: T, end: addDays(T, -1), count: 0 });
      Object.assign(row, { ok: true, found: 0, added: 0, changed: 0, drops: 0, gone, note: why });
    };
    if (!all.length && feed) { saleOver('feed empty: sale over'); console.log(`✓ ${row.title}: sale over (feed empty), ${row.gone} ended`); results.push(row); return; }
    if (!all.length) throw new Error('no products found (layout may have changed)');
    if (src.prices || GROC.has(src.cat)) {
      const reg = all.filter((x) => x.now > 0 && !(x.was && x.was > x.now) && !(x.pct > 0) && !x.bb).slice(0, 150);
      if (reg.length || src.prices) PR.items[id] = { storeId: src.storeId, seen: T, list: reg.map((x) => ({ t: x.title, now: x.now, unit: unitOf(x.title), url: x.url || '' })) };
    }
    if (src.prices) { Object.assign(row, { ok: true, found: 0, prices: (PR.items[id]?.list || []).length, added: 0, changed: 0, drops: 0, gone: 0 }); console.log(`✓ ${row.title}: ${row.prices} shelf prices`); results.push(row); return; }
    const items = all.filter((x) => (x.was && x.was > x.now) || x.pct > 0).slice(0, 120);
    if (!items.length && feed) { saleOver('no discounted products left'); console.log(`✓ ${row.title}: sale over (${all.length} products, none discounted), ${row.gone} ended`); results.push(row); return; }
    if (!items.length && PR.items[id]?.seen === T) { Object.assign(row, { ok: true, found: 0, prices: PR.items[id].list.length, added: 0, changed: 0, drops: 0, gone: 0, note: 'no offers today; shelf prices saved' }); console.log(`✓ ${row.title}: no offers today, ${row.prices} shelf prices`); results.push(row); return; }
    if (!items.length) throw new Error(`read ${all.length} products, none on offer`);
    const mine = Object.entries(D.offers).filter(([, o]) => o.flyerId === id);
    const byUrl = new Map(Object.entries(D.offers).filter(([, o]) => o.url && o.storeId === src.storeId).map(([k, o]) => [o.url, k]));
    const end = addDays(T, 3), seen = new Set(); let added = 0, changed = 0, drops = 0, gone = 0;
    for (const it of items) {
      let k = it.url ? byUrl.get(it.url) : (mine.find(([, o]) => o.title.toLowerCase() === it.title.toLowerCase()) || [])[0];
      if (k) {
        const o = D.offers[k]; seen.add(k);
        if (o.now !== it.now || (o.was || null) !== it.was) { changed++; if (o.now && it.now < o.now) { o.prev = o.now; o.dropAt = T; drops++; } o.now = it.now; o.was = it.was; }
        if (o.gone) { o.gone = false; o.start = T; }
        if (it.img) o.img = it.img;
        o.bb = it.bb || ''; o.per = it.per || ''; o.deal = src.deal || '';
        o.flyerId = id; o.auto = true; o.end = end; o.promo = promoOf(it);
      } else {
        k = hashId(id + '|' + (it.url || it.title)); seen.add(k); added++;
        D.offers[k] = { flyerId: id, storeId: src.storeId, title: it.title, refurb: !!src.refurb, brand: brandOf(it.title), cat: catFor(it.title, src.cat), was: it.was, now: it.now, unit: unitOf(it.title), promo: promoOf(it), deal: src.deal || '', bb: it.bb || '', per: it.per || '', start: T, end, emirates: st.emirates, campaign: src.campaign || '', url: it.url || '', img: it.img || '', auto: true, createdAt: Date.now() };
      }
    }
    for (const [k, o] of mine) if (!seen.has(k) && !o.gone && o.end >= T) { o.gone = true; o.end = addDays(T, -1); gone++; }
    const f = D.flyers[id] || {};
    D.flyers[id] = Object.assign(f, { storeId: src.storeId, storeName: st.name, title: src.title, sourceUrl: src.url, status: 'published', auto: true, seen: T, start: f.auto ? f.start : T, end, count: items.length, campaign: src.campaign || '', emirates: st.emirates, pages: [], draft: [], publishedAt: f.publishedAt || Date.now(), createdAt: f.createdAt || Date.now(), featured: !!f.featured });
    Object.assign(row, { ok: true, found: items.length, added, changed, drops, gone });
  } catch (e) { Object.assign(row, { ok: false, err: String(e.message || e).slice(0, 200) }); }
  console.log(row.ok ? `✓ ${row.title}: ${row.found} offers, ${row.added} new, ${row.changed} changed, ${row.drops} drops, ${row.gone} ended` : `✗ ${row.title}: ${row.err}`);
  results.push(row);
}
const queue = Object.entries(D.sources || {}).filter(([id, src]) => src.on !== false && (!ONLY.length || ONLY.some((p) => id.startsWith(p))));
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const [id, src] = queue.shift(); await doSource(id, src); } }));
// Drop offers that ended more than 30 days ago to keep the file small.
for (const [k, o] of Object.entries(D.offers)) if (o.end && o.end < addDays(T, -30)) delete D.offers[k];
const ok = results.filter((r) => r.ok).length;
for (const [k, v] of Object.entries(PR.items)) if (!v.seen || v.seen < addDays(T, -7) || !(D.sources || {})[k]) delete PR.items[k]; // drop prices not seen for a week
PR.updated = T; fs.writeFileSync(PFILE, JSON.stringify(PR));
D.meta = { updated: ok ? T : (D.meta?.updated || T), ranAt: new Date().toISOString(), runs: results };
fs.writeFileSync(FILE, JSON.stringify(D, null, 1));
console.log(`${ok} of ${results.length} sources refreshed.`);
if (!ok) process.exit(1);
