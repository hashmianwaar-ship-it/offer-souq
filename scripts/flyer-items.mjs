// Turns items read off flyer pictures (scripts/flyer-items/*.tsv) into searchable offers in data.json.
// Each file starts with "# store=… flyer=… title=… start=YYYY-MM-DD end=YYYY-MM-DD source=URL pages=dir", then "page|item|now|was" rows.
// A row may end with "|start|end" when one page has its own dates. Re-running replaces that flyer's items, so it is safe to run daily.
import fs from 'fs';
import { catFor, unitOf, brandOf, hashId } from './parsers.mjs';
const FILE = new URL('../data.json', import.meta.url), DIR = new URL('./flyer-items/', import.meta.url);
const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const T = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
// In a grocery flyer, words like "kettle chips" or "dishwash" must not land in appliances.
const fixCat = (st, title, c) => (['hyper', 'super'].includes(st.type) && ['appl', 'elec', 'home'].includes(c) ? (/dish|wash|clean|deterg|tissue|roll/i.test(title) ? 'house' : 'groc') : c);
// A branch's flyer applies in that branch's emirates: an "em=Sharjah,Ajman" header wins, else the emirates on the demo flyer
// it was read from (flyers-demo.json), else the chain's own list.
let DEMO = {}; try { for (const f of JSON.parse(fs.readFileSync(new URL('../flyers-demo.json', import.meta.url), 'utf8')).flyers || []) DEMO[f.id.replace(/^demo-/, '')] = f; } catch (e) { /* no demo flyers file */ }
const emOf = (meta, st) => (meta.em ? meta.em.split(',').map((x) => x.trim()).filter(Boolean) : (DEMO[meta.flyer] && DEMO[meta.flyer].emirates) || st.emirates);
let total = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.tsv')).sort()) {
  const lines = fs.readFileSync(new URL(f, DIR), 'utf8').split('\n');
  const meta = {}; for (const m of (lines[0] || '').replace(/^#\s*/, '').matchAll(/(\w+)=(.*?)(?=\s+\w+=|$)/g)) meta[m[1]] = m[2].trim();
  const st = D.stores[meta.store]; if (!st || !meta.flyer) { console.log(`✗ ${f}: unknown store or no flyer id`); continue; }
  const fid = 'fi-' + meta.flyer, seen = new Set(), ems = emOf(meta, st); let n = 0;
  for (const raw of lines.slice(1)) {
    if (!raw.trim() || raw.startsWith('#')) continue;
    const [page, title, now, was, s0, e0] = raw.split('|').map((x) => (x || '').trim());
    const nv = Number(now), wv = Number(was) || null; if (!title || !(nv > 0)) continue;
    const start = s0 || meta.start, end = e0 || meta.end;
    const k = hashId(fid + '|' + title); seen.add(k); n++;
    const o = D.offers[k] || { createdAt: Date.now() };
    D.offers[k] = Object.assign(o, { flyerId: fid, storeId: meta.store, title, brand: brandOf(title), cat: fixCat(st, title, catFor(title, 'groc')), was: wv && wv > nv ? wv : null, now: nv, unit: unitOf(title), promo: wv && wv > nv ? `${Math.round((1 - nv / wv) * 100)}% OFF` : 'Flyer price', deal: '', bb: '', per: '', start, end, emirates: ems, campaign: '', url: meta.source || st.online || '', img: '', page: meta.pages ? `${meta.pages}/p${page}.jpg` : '', fromFlyer: true, auto: false, gone: end < T });
  }
  for (const [k, o] of Object.entries(D.offers)) if (o.flyerId === fid && !seen.has(k)) delete D.offers[k];
  const fl = D.flyers[fid] || {};
  D.flyers[fid] = Object.assign(fl, { storeId: meta.store, storeName: st.name, title: meta.title || 'Flyer', sourceUrl: meta.source || '', status: 'published', auto: false, fromFlyer: true, start: meta.start, end: meta.end, count: n, campaign: '', emirates: ems, pages: [], draft: [], publishedAt: fl.publishedAt || Date.now(), createdAt: fl.createdAt || Date.now(), featured: !!fl.featured });
  total += n; console.log(`✓ ${st.name} · ${meta.title}: ${n} items (${meta.start} to ${meta.end})`);
}
fs.writeFileSync(FILE, JSON.stringify(D, null, 1));
console.log(`${total} flyer items in data.json`);
