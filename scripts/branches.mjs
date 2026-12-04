// Manual helper: collects store branch locations in the UAE from OpenStreetMap (Overpass API).
// Data © OpenStreetMap contributors, ODbL 1.0. Output: out/branches.json { storeId: [{ name, emirate, lat, lng, address, osm }] }.
import fs from 'node:fs';
const EMS = [['AE-AZ', 'Abu Dhabi'], ['AE-DU', 'Dubai'], ['AE-SH', 'Sharjah'], ['AE-AJ', 'Ajman'], ['AE-UQ', 'Umm Al Quwain'], ['AE-RK', 'Ras Al Khaimah'], ['AE-FU', 'Fujairah']];
const BR = [
  ['nesto', /\bnesto\b/i], ['grand', /\bgrand (hyper|super|fresh|mart)/i], ['safari-hypermarket', /\bsafari (hyper|mall|super)/i], ['westzone', /\bwest ?zone\b/i],
  ['almadina', /\bal[ -]?madina (hyper|super|shopping)/i], ['kmtrading', /\bk\.? ?m\.? trading\b/i], ['daytoday', /\bday to day\b/i], ['viva', /^viva\b|\bviva (super|discount)/i],
  ['unioncoop', /\bunion co-?op/i], ['sharjahcoop', /\bsharjah co-?op|sharjah cooperative/i], ['abudhabicoop', /\babu dhabi co-?op/i], ['ajmancoop', /\bajman co-?op/i],
  ['spinneys', /\bspinneys\b/i], ['waitrose', /\bwaitrose\b/i], ['choithrams', /\bchoithram/i], ['almaya', /\bal[ -]?maya\b/i], ['aswaaq', /\baswaaq\b/i],
  ['lulu', /\blulu\b/i], ['carrefour', /\bcarrefour\b/i], ['sharaf-dg', /\bsharaf ?dg\b/i], ['jumbo', /\bjumbo electronics\b|^jumbo$/i], ['danube-home', /\bdanube home\b/i],
  ['life-pharmacy', /\blife pharmacy\b/i], ['virgin', /\bvirgin megastore\b/i],
];
const NAME_RE = 'nesto|grand|safari|west ?zone|madina|trading|day to day|viva|union|co-?op|cooperative|spinneys|waitrose|choithram|maya|aswaaq|lulu|carrefour|sharaf|jumbo|danube|life pharmacy|virgin';
// More stores (scripts/stores-new.json): each has its own name pattern.
try { const NEW = JSON.parse(fs.readFileSync(new URL('./stores-new.json', import.meta.url))); for (const [id, st] of Object.entries(NEW)) if (st.re) BR.push([id, new RegExp(st.re, 'i')]); } catch {}
const NAME_RE_ALL = NAME_RE + '|' + BR.slice(24).map(([, re]) => re.source.replace(/\\b|\^|\$/g, '').replace(/\\s/g, ' ')).join('|').replace(/"/g, '');
const UA = 'OfferSouqBranches/1.0 (https://github.com/hashmianwaar-ship-it/offer-souq)';
const out = {}, sites = {};
let PREV = {}; try { const old = JSON.parse(fs.readFileSync('prev/branches.json', 'utf8')); for (const [id, list] of Object.entries(old.branches || {})) for (const b of list) ((PREV[b.emirate] = PREV[b.emirate] || {})[id] = PREV[b.emirate][id] || []).push(b); } catch {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [iso, em] of EMS) {
  const q = `[out:json][timeout:180];area["ISO3166-2"="${iso}"]->.a;(nwr(area.a)["shop"]["name"~"${NAME_RE_ALL}",i];nwr(area.a)["shop"]["brand"~"${NAME_RE_ALL}",i];nwr(area.a)["amenity"="pharmacy"]["name"~"life pharmacy|nahdi|docib",i];);out center tags;`;
  let j = null;
  const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  for (let round = 0; round < 4 && !j; round++) { // the public servers are often busy: rotate mirrors and wait between rounds
    for (const host of HOSTS) {
      try {
        const r = await fetch(host, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(200000) });
        const txt = await r.text();
        if (r.ok && txt.trim().startsWith('{')) { j = JSON.parse(txt); break; }
        console.log(em, host, r.status, txt.slice(0, 80).replace(/\s+/g, ' '));
      } catch (e) { console.log(em, host, e.message); }
    }
    if (!j) await sleep(45000);
  }
  // keep earlier results for an emirate that still failed
  if (!j && PREV[em]) { for (const [id, list] of Object.entries(PREV[em])) (out[id] = out[id] || []).push(...list); console.log(em, 'kept previous'); continue; }
  if (!j) continue;
  let n = 0;
  for (const el of j.elements || []) {
    const t = el.tags || {}, label = `${t.brand || ''} ${t.name || ''} ${t['name:en'] || ''}`;
    const hit = BR.find(([, re]) => re.test(label)); if (!hit) continue;
    const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon; if (lat == null) continue;
    const id = hit[0], addr = [t['addr:street'], t['addr:suburb'] || t['addr:district'] || t['addr:neighbourhood'], t['addr:city']].filter(Boolean).join(', ');
    (out[id] = out[id] || []).push({ name: (t['name:en'] || t.name || t.brand || '').slice(0, 80), emirate: em, lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5, address: addr.slice(0, 120), shop: t.shop || t.amenity || '', osm: `${el.type}/${el.id}` });
    const w = t.website || t['contact:website']; if (w) { (sites[id] = sites[id] || {}); sites[id][w] = (sites[id][w] || 0) + 1; }
    n++;
  }
  console.log(em, n);
  await sleep(4000);
}
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/branches.json', JSON.stringify({ at: new Date().toISOString(), branches: out, sites }, null, 1));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
