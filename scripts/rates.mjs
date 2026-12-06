// Daily rates: Dubai gold rate (Dubai Jewellery Group's published suggested retail price, AED per gram) and AED exchange
// rates for the countries UAE residents send money to most (ExchangeRate-API open access, mid-market).
// Writes gold.json and fx.json (root, for the website) and copies to app/. Keeps one history point per day.
import fs from 'node:fs';
import { robotsRules, robotsAllows } from './parsers.mjs';

const TOKEN = process.env.APIFY_TOKEN;
const ENDPOINT = process.env.APIFY_FETCH_URL || 'https://apify--web-fetch.apify.actor/';
const today = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10); // UAE date
const nowIso = new Date().toISOString();

async function apifyFetch(url, format, wait) {
  const q = new URLSearchParams({ url, formats: format, unwrap: 'true' });
  if (wait) q.set('wait', String(wait));
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await fetch(ENDPOINT + '?' + q, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(150000) });
    if (r.ok) return await r.text();
    if (attempt === 2 || r.status < 500) throw new Error(`Apify answered HTTP ${r.status}`);
    await new Promise((res) => setTimeout(res, 3000));
  }
}
const load = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const save = (name, obj) => { const s = JSON.stringify(obj); fs.writeFileSync(name, s); fs.writeFileSync('app/' + name, s); };
function addHistory(hist, point, keep = 730) {
  const h = (hist || []).filter((p) => p.d !== point.d); h.push(point); h.sort((a, b) => (a.d < b.d ? -1 : 1));
  return h.slice(-keep);
}

// ---- Gold ----
const GOLD_URL = 'https://www.dubaicityofgold.com/';
async function gold() {
  const g = load('gold.json', { history: [] });
  const robots = robotsRules(await apifyFetch('https://www.dubaicityofgold.com/robots.txt', 'text').catch(() => ''));
  if (!robotsAllows(robots, '/')) throw new Error('robots.txt does not allow the gold rate page');
  let txt = '';
  try { const r = await fetch(GOLD_URL, { headers: { 'User-Agent': 'OfferSouqBot/1.0 (+https://hashmianwaar-ship-it.github.io/offer-souq/)' }, signal: AbortSignal.timeout(30000) }); txt = r.ok ? await r.text() : ''; } catch {}
  const parse = (t) => {
    const s = String(t).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&#0?39;|&#8217;|&rsquo;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    const at = s.search(/Today.{0,2}s gold rate/i); if (at < 0) return null;
    const part = s.slice(at, at + 600), out = {};
    for (const k of ['24', '22', '21', '18', '14']) { const m = part.match(new RegExp(k + 'K\\s*([\\d,]+\\.\\d{1,2})')); if (m) out['k' + k] = Number(m[1].replace(/,/g, '')); }
    return out.k24 && out.k22 ? out : null;
  };
  let r = parse(txt);
  if (!r && process.env.DEBUG_GOLD) { const i = txt.search(/24K/); console.log('HTML', txt.length, txt.slice(Math.max(0, i - 300), i + 1500)); console.log('SRCS', [...txt.matchAll(/(?:src|data-[a-z-]+)=["']([^"']+)["']/g)].map((m) => m[1]).filter((u) => /rate|gold|widget|api|json/i.test(u)).slice(0, 40).join(' | ')); }
  if (!r) r = parse(await apifyFetch(GOLD_URL, 'text', 5000)); // the rate box is filled in by a script
  if (!r) throw new Error('gold rate not found on the page (layout may have changed)');
  if (!(r.k24 > 100 && r.k24 < 3000 && r.k22 < r.k24 && (!r.k18 || r.k18 < r.k22))) throw new Error('gold rate failed the sanity check: ' + JSON.stringify(r));
  const out = { updated: nowIso, date: today, source: 'Dubai Jewellery Group', sourceUrl: GOLD_URL, unit: 'AED per gram', note: 'Suggested retail jewellery price, before making charges and VAT.',
    rates: r, history: addHistory(g.history, { d: today, ...r }) };
  save('gold.json', out); console.log('✓ gold', JSON.stringify(r));
}

// ---- Exchange rates ----
const FX_URL = 'https://open.er-api.com/v6/latest/AED';
const CUR = ['PKR', 'INR', 'PHP', 'BDT', 'NPR', 'LKR', 'EGP', 'JOD', 'KES', 'NGN', 'ETB', 'IDR', 'USD', 'EUR', 'GBP', 'SAR'];
async function fx() {
  const f = load('fx.json', { history: [] });
  const r = await fetch(FX_URL, { signal: AbortSignal.timeout(30000) });
  const j = await r.json();
  if (j.result !== 'success' || !j.rates) throw new Error('exchange rates not available: ' + (j['error-type'] || r.status));
  const rates = {}; for (const c of CUR) if (j.rates[c]) rates[c] = j.rates[c];
  if (!(rates.USD > 0.25 && rates.USD < 0.3)) throw new Error('AED/USD outside the peg range: ' + rates.USD);
  const out = { updated: nowIso, date: today, source: 'ExchangeRate-API', sourceUrl: 'https://www.exchangerate-api.com', asOf: j.time_last_update_utc, base: 'AED',
    note: 'Mid-market rates. Exchange houses add a margin and a fee, so the amount received is a little lower.',
    rates, history: addHistory(f.history, { d: today, ...rates }) };
  save('fx.json', out); console.log('✓ fx', JSON.stringify(rates));
}

let failed = 0;
for (const [name, fn] of [['gold', gold], ['fx', fx]]) { try { await fn(); } catch (e) { failed++; console.log(`✗ ${name}: ${e.message}`); } }
process.exit(failed === 2 ? 1 : 0);
