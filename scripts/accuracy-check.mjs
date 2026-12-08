// Weekly accuracy check: picks up to 100 live offers at random (spread across stores), opens each product's own page on
// the store's website and checks that the price we show is the price the store shows. Writes reports/accuracy-<date>.md
// and .json. Offers read from flyer pictures have no product page and are checked separately against the flyer.
// Needs APIFY_TOKEN. Respects robots.txt.
import fs from 'node:fs';
import { robotsRules, robotsAllows } from './parsers.mjs';
const TOKEN = process.env.APIFY_TOKEN, N = Number(process.env.N || 100);
const ENDPOINT = 'https://apify--web-fetch.apify.actor/';
const D = JSON.parse(fs.readFileSync(new URL('../data.json', import.meta.url), 'utf8'));
const T = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
const live = Object.entries(D.offers).filter(([, o]) => {
  const f = D.flyers[o.flyerId], st = D.stores[o.storeId];
  return o.url && /\/\/[^/]+\/./.test(o.url) && !o.fromFlyer && !o.gone && st && !st.hidden && f && f.status === 'published' && o.end >= T && o.start <= T && o.now > 0;
});
// Spread the sample: shuffle, then take round-robin by store so big stores don't fill it.
const rnd = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const by = {}; for (const e of rnd(live)) (by[e[1].storeId] ||= []).push(e);
const sample = []; while (sample.length < N && Object.values(by).some((l) => l.length)) for (const l of Object.values(by)) { if (l.length && sample.length < N) sample.push(l.shift()); }
const robots = {};
async function allowed(url) {
  const u = new URL(url);
  if (!(u.host in robots)) { try { const r = await fetch(u.origin + '/robots.txt', { signal: AbortSignal.timeout(20000) }); robots[u.host] = robotsRules(r.ok ? await r.text() : ''); } catch { robots[u.host] = []; } }
  return robotsAllows(robots[u.host], u.pathname + u.search);
}
async function page(url, wait) {
  const q = new URLSearchParams({ url, formats: 'text', unwrap: 'true' }); if (wait) q.set('wait', String(wait));
  const r = await fetch(ENDPOINT + '?' + q, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(240000) });
  if (r.status === 402 || r.status === 403) throw Object.assign(new Error('Apify allowance used up'), { stop: true });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return await r.text();
}
const nums = (t) => [...String(t).matchAll(/(?<![\d.])(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{1,2}))?(?![\d])/g)].map((m) => Number(m[1].replace(/,/g, '') + (m[2] ? '.' + m[2] : '')));
// Some sites draw the price as "39" with the cents in a separate small element: accept "39" followed closely by "95" / ".95".
function split(txt, v) {
  const whole = Math.floor(v), cents = Math.round((v - whole) * 100); if (!cents) return false;
  const c2 = String(cents).padStart(2, '0'), c1 = c2.replace(/0$/, '');
  return new RegExp(`(?<![\\d.,])${whole.toLocaleString('en-US').replace(/,/g, ',?')}\\s*[.,]?\\s*(?:${c2}|${c1})(?!\\d)`).test(txt);
}
const results = [];
let stop = false;
async function check([id, o]) {
  const st = D.stores[o.storeId], src = (D.sources || {})[o.src || o.flyerId] || Object.values(D.sources || {}).find((x) => x.storeId === o.storeId) || {};
  const row = { id, store: st.name, title: o.title.slice(0, 90), now: o.now, was: o.was || null, url: o.url };
  if (stop) return results.push({ ...row, result: 'skipped' });
  try {
    if (!(await allowed(o.url))) return results.push({ ...row, result: 'robots' });
    if (src.parser === 'shopify' || /\/products\/[^/?#]+$/.test(o.url) && /products\.json/.test(src.url || '')) {
      // Shopify shows prices in the visitor's currency (the checker runs abroad), so read the product's own data instead.
      const r = await fetch(o.url.replace(/[?#].*$/, '') + '.js', { signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'Mozilla/5.0 OfferSouqCheck' } });
      if (r.status === 404) return results.push({ ...row, result: 'gone' });
      if (r.ok) {
        const j = await r.json(), vs = (j.variants || []).map((v) => ({ p: v.price / 100, c: v.compare_at_price ? v.compare_at_price / 100 : null, a: v.available }));
        const hit = vs.find((v) => Math.abs(v.p - o.now) < 0.011);
        if (hit) return results.push({ ...row, result: o.was && hit.c && Math.abs(hit.c - o.was) > 0.011 ? 'ok_was_differs' : 'ok', oos: !hit.a });
        return results.push({ ...row, result: 'differs', seen: [...new Set(vs.map((v) => v.p))].slice(0, 6), oos: !vs.some((v) => v.a) });
      }
    }
    const txt = await page(o.url, src.wait || 0);
    if (/page (?:not|cannot be) found|404 not found|no longer available|product not found/i.test(txt.slice(0, 4000)) && txt.length < 20000) return results.push({ ...row, result: 'gone' });
    const ns = nums(txt), has = (v) => ns.some((x) => Math.abs(x - v) < 0.006) || split(txt, v);
    const oos = /out of stock|sold out|currently unavailable|notify me when available/i.test(txt);
    if (has(o.now)) return results.push({ ...row, result: o.was && !has(o.was) ? 'ok_was_differs' : 'ok', oos });
    // Near-miss: prices close to ours suggest the price changed.
    const near = [...new Set(ns.filter((x) => x > o.now * 0.5 && x < o.now * 1.6 && x !== Math.round(x * 0) ))].slice(0, 6);
    results.push({ ...row, result: txt.length < 800 ? 'unreadable' : 'differs', seen: near, oos });
  } catch (e) { if (e.stop) stop = true; results.push({ ...row, result: e.stop ? 'skipped' : 'error', err: String(e.message).slice(0, 120) }); }
}
const q = sample.slice();
await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await check(q.shift()); }));
const count = (r) => results.filter((x) => x.result === r).length;
const checked = results.filter((x) => ['ok', 'ok_was_differs', 'differs', 'gone'].includes(x.result));
const wrong = results.filter((x) => ['differs', 'gone'].includes(x.result));
const rate = checked.length ? Math.round((wrong.length / checked.length) * 1000) / 10 : null;
fs.mkdirSync(new URL('../reports/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(`../reports/accuracy-${T}.json`, import.meta.url), JSON.stringify({ date: T, sampled: sample.length, live: live.length, checked: checked.length, wrong: wrong.length, rate, results }, null, 1));
const line = (x) => `| ${x.store} | ${x.title.replace(/\|/g, '/')} | ${x.now}${x.was ? ' (was ' + x.was + ')' : ''} | ${x.result}${x.seen ? ' — page shows ' + x.seen.join(', ') : ''}${x.oos ? ' · out of stock' : ''} | [page](${x.url}) |`;
const md = `# Accuracy check ${T}\n\nSampled ${sample.length} of ${live.length} live offers that have a product page (${Object.keys(by).length} stores).\n\n` +
  `- Checked: **${checked.length}** · price matches: **${count('ok') + count('ok_was_differs')}** (old price differs on ${count('ok_was_differs')}) · price differs: **${count('differs')}** · product gone: **${count('gone')}**\n` +
  `- Could not check: unreadable ${count('unreadable')}, blocked by robots.txt ${count('robots')}, errors ${count('error')}, skipped ${count('skipped')}\n` +
  `- **Wrong: ${wrong.length} of ${checked.length} checked${rate != null ? ` (${rate}%)` : ''}** · target: fewer than 3 per 100\n\n` +
  `## To review\n\n| Store | Offer | Our price | Result | Link |\n|---|---|---|---|---|\n${results.filter((x) => !['ok'].includes(x.result)).map(line).join('\n') || '| – | – | – | none | – |'}\n`;
fs.writeFileSync(new URL(`../reports/accuracy-${T}.md`, import.meta.url), md);
console.log(md.split('## To review')[0]);
