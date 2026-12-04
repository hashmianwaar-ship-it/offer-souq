// Manual helper: collects service businesses in the UAE from OpenStreetMap (Overpass API), one compact file per emirate.
// Data © OpenStreetMap contributors, ODbL 1.0. Output: out/services-<ISO>.json = { at, cats, rows: [[name, cat, lat, lng, area, osm]] }.
import fs from 'node:fs';
const EMS = [['AE-AZ', 'Abu Dhabi'], ['AE-DU', 'Dubai'], ['AE-SH', 'Sharjah'], ['AE-AJ', 'Ajman'], ['AE-UQ', 'Umm Al Quwain'], ['AE-RK', 'Ras Al Khaimah'], ['AE-FU', 'Fujairah']];
const CATS = { salon: ['shop=hairdresser', 'shop=beauty', 'shop=cosmetics_salon', 'leisure=spa', 'amenity=spa', 'shop=massage'], laundry: ['shop=laundry', 'shop=dry_cleaning'], carwash: ['amenity=car_wash'],
  gym: ['leisure=fitness_centre', 'leisure=sports_centre'], clinic: ['amenity=clinic', 'amenity=dentist', 'healthcare=clinic', 'healthcare=dentist'], tailor: ['shop=tailor', 'craft=tailor'], repair: ['shop=mobile_phone', 'craft=electronics_repair', 'shop=electronics_repair', 'shop=computer'], vet: ['amenity=veterinary', 'shop=pet_grooming', 'shop=pet'], travel: ['shop=travel_agency', 'office=travel_agent'], fun: ['tourism=theme_park', 'amenity=cinema', 'leisure=water_park'], play: ['leisure=amusement_arcade', 'leisure=trampoline_park', 'leisure=indoor_play', 'leisure=bowling_alley', 'leisure=ice_rink', 'leisure=escape_game', 'leisure=miniature_golf'] };
const UA = 'OfferSouqServices/1.0 (https://github.com/hashmianwaar-ship-it/offer-souq)';
const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (t) => { for (const [c, list] of Object.entries(CATS)) for (const kv of list) { const [k, v] = kv.split('='); if (t[k] === v) return c; } return null; };
fs.mkdirSync('out', { recursive: true });
async function overpass(q, label) {
  for (let round = 0; round < 4; round++) {
    for (const host of HOSTS) {
      try {
        const r = await fetch(host, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(200000) });
        const txt = await r.text();
        if (r.ok && txt.trim().startsWith('{')) { const j = JSON.parse(txt); if (!j.remark || (j.elements || []).length) return j; console.log(label, host, 'remark:', String(j.remark).slice(0, 80)); }
        else console.log(label, host, r.status);
      } catch (e) { console.log(label, host, e.message); }
    }
    await sleep(30000);
  }
  return null;
}
const ONLY = process.env.ONLY_ISO;
for (const [iso, em] of EMS) {
  if (ONLY && iso !== ONLY) continue;
  const elements = []; let fails = 0;
  for (const [cat, list] of Object.entries(CATS)) { // one small query per category: big unions time out on the public servers
    const parts = list.map((kv) => { const [k, v] = kv.split('='); return `nwr(area.a)["${k}"="${v}"]["name"];`; }).join('');
    const j = await overpass(`[out:json][timeout:120];area["ISO3166-2"="${iso}"]->.a;(${parts});out center tags;`, em + ' ' + cat);
    if (j) elements.push(...(j.elements || [])); else fails++;
    await sleep(3000);
  }
  if (fails === Object.keys(CATS).length) { console.log(em, 'failed'); continue; }
  const j = { elements };
  const rows = [], seen = new Set();
  for (const el of j.elements || []) {
    const t = el.tags || {}, c = pick(t), lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon; if (!c || lat == null) continue;
    const name = (t['name:en'] || t.name || '').trim().slice(0, 70); if (!name) continue;
    const key = name.toLowerCase() + '|' + lat.toFixed(4) + lng.toFixed(4); if (seen.has(key)) continue; seen.add(key);
    rows.push([name, c, Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5, (t['addr:suburb'] || t['addr:district'] || t['addr:neighbourhood'] || t['addr:street'] || '').slice(0, 50), el.type[0] + el.id]);
  }
  fs.writeFileSync(`out/services-${iso}.json`, JSON.stringify({ at: new Date().toISOString(), emirate: em, rows }));
  const by = {}; for (const r of rows) by[r[1]] = (by[r[1]] || 0) + 1; console.log(em, rows.length, JSON.stringify(by));
  await sleep(5000);
}
