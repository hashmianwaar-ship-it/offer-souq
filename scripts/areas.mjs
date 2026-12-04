// Manual helper: area names inside each emirate (JVC, Deira, Al Nahda, Khalifa City…) from OpenStreetMap place points.
// Data © OpenStreetMap contributors, ODbL 1.0. Output: areas.json = { at, ems: { Dubai: [[name, nameAr, lat, lng, kind]] } }.
import fs from 'node:fs';
const EMS = [['AE-DU', 'Dubai'], ['AE-AZ', 'Abu Dhabi'], ['AE-SH', 'Sharjah'], ['AE-AJ', 'Ajman'], ['AE-UQ', 'Umm Al Quwain'], ['AE-RK', 'Ras Al Khaimah'], ['AE-FU', 'Fujairah']];
const UA = 'OfferSouqAreas/1.0 (https://github.com/hashmianwaar-ship-it/offer-souq)';
const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function overpass(q, label) {
  for (let round = 0; round < 4; round++) {
    for (const host of HOSTS) {
      try {
        const r = await fetch(host, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(200000) });
        const txt = await r.text();
        if (r.ok && txt.trim().startsWith('{')) return JSON.parse(txt);
        console.log(label, host, r.status);
      } catch (e) { console.log(label, host, e.message); }
    }
    await sleep(20000);
  }
  return null;
}
const out = { at: new Date().toISOString(), ems: {} };
const old = fs.existsSync('areas-raw.json') ? JSON.parse(fs.readFileSync('areas-raw.json', 'utf8')) : { ems: {} };
const RANK = { city: 0, town: 1, suburb: 2, quarter: 3, village: 4, neighbourhood: 5 };
for (const [iso, em] of EMS) {
  const j = await overpass(`[out:json][timeout:150];area["ISO3166-2"="${iso}"]->.a;(node(area.a)["place"~"^(city|town|suburb|quarter|village|neighbourhood)$"]["name"];way(area.a)["place"~"^(suburb|quarter|neighbourhood)$"]["name"];relation(area.a)["place"~"^(suburb|quarter|neighbourhood)$"]["name"];);out center tags;`, em);
  if (!j) { console.log(em, 'failed, keeping old list'); out.ems[em] = old.ems[em] || []; continue; }
  const best = new Map();
  for (const el of j.elements || []) {
    const t = el.tags || {}, lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon; if (lat == null) continue;
    const name = (t['name:en'] || (/[a-z]/i.test(t.name) ? t.name : '') || '').replace(/\s+/g, ' ').trim(); if (!name || name.length > 40) continue;
    const key = name.toLowerCase().replace(/^al[ -]/, '').replace(/[^a-z0-9]/g, '');
    const row = [name, t['name:ar'] || (/[؀-ۿ]/.test(t.name) ? t.name : ''), Math.round(lat * 1e4) / 1e4, Math.round(lng * 1e4) / 1e4, t.place];
    const cur = best.get(key); if (!cur || RANK[row[4]] < RANK[cur[4]]) best.set(key, row);
  }
  out.ems[em] = [...best.values()].sort((a, b) => a[0].localeCompare(b[0]));
  console.log(em, out.ems[em].length);
  await sleep(5000);
}
fs.writeFileSync('areas-raw.json', JSON.stringify(out));
