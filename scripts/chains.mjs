// Manual helper: finds shop chains in the UAE on OpenStreetMap (names seen at 3 or more places), with any website and
// social media links mapped for them. Data © OpenStreetMap contributors, ODbL 1.0. Output: out/chains.json.
import fs from 'node:fs';
const EMS = [['AE-DU', 'Dubai'], ['AE-AZ', 'Abu Dhabi'], ['AE-SH', 'Sharjah'], ['AE-AJ', 'Ajman'], ['AE-UQ', 'Umm Al Quwain'], ['AE-RK', 'Ras Al Khaimah'], ['AE-FU', 'Fujairah']];
const SHOPS = 'supermarket|convenience|department_store|wholesale|variety_store|electronics|mobile_phone|computer|furniture|houseware|hardware|doityourself|chemist|baby_goods|toys|appliance|general|discount|mall|frozen_food|greengrocer|butcher';
const UA = 'OfferSouqChains/1.0 (https://github.com/hashmianwaar-ship-it/offer-souq)';
const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function overpass(q, label) {
  for (let round = 0; round < 4; round++) {
    for (const host of HOSTS) {
      try {
        const r = await fetch(host, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(220000) });
        const txt = await r.text();
        if (r.ok && txt.trim().startsWith('{')) return JSON.parse(txt);
        console.log(label, host, r.status);
      } catch (e) { console.log(label, host, e.message); }
    }
    await sleep(30000);
  }
  return null;
}
// "Nesto Hypermarket - Al Nahda" and "NESTO HYPERMARKET (Karama)" count as one chain
const base = (s) => String(s || '').replace(/\s*[-–|,(].*$/, '').replace(/\b(branch|br\.?|llc|l\.l\.c|est\.?|establishment|trading|co\.?)\b\.?/gi, ' ').replace(/\s+/g, ' ').trim();
const key = (s) => base(s).toLowerCase().replace(/[^a-z0-9؀-ۿ]/g, '');
const G = new Map();
for (const [iso, em] of EMS) {
  const j = await overpass(`[out:json][timeout:200];area["ISO3166-2"="${iso}"]->.a;(nwr(area.a)["shop"~"^(${SHOPS})$"]["name"];nwr(area.a)["amenity"="pharmacy"]["name"];);out center tags;`, em);
  if (!j) { console.log(em, 'failed'); continue; }
  for (const el of j.elements || []) {
    const t = el.tags || {}, label = t.brand || t['name:en'] || t.name; const k = key(label); if (k.length < 3) continue;
    const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
    const g = G.get(k) || { name: base(label), n: 0, shops: {}, ems: {}, web: {}, ig: {}, fb: {}, wd: {}, ar: '', pts: [] };
    g.n++; g.shops[t.shop || t.amenity] = (g.shops[t.shop || t.amenity] || 0) + 1; g.ems[em] = (g.ems[em] || 0) + 1;
    if (!g.ar && t['name:ar']) g.ar = base(t['name:ar']);
    for (const [f, tags] of [['web', ['website', 'contact:website', 'brand:website']], ['ig', ['contact:instagram', 'instagram']], ['fb', ['contact:facebook', 'facebook']], ['wd', ['brand:wikidata']]])
      for (const tg of tags) if (t[tg]) g[f][t[tg]] = (g[f][t[tg]] || 0) + 1;
    if (lat != null && g.pts.length < 400) g.pts.push([Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5, em, (t['name:en'] || t.name || '').slice(0, 80), [t['addr:street'], t['addr:suburb'] || t['addr:district']].filter(Boolean).join(', ').slice(0, 100)]);
    G.set(k, g);
  }
  console.log(em, (j.elements || []).length);
  await sleep(5000);
}
const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k]) => k);
const chains = [...G.values()].filter((g) => g.n >= 3).sort((a, b) => b.n - a.n).map((g) => ({ name: g.name, ar: g.ar, n: g.n, shop: top(g.shops)[0], ems: g.ems, web: top(g.web).slice(0, 3), ig: top(g.ig).slice(0, 2), fb: top(g.fb).slice(0, 2), wd: top(g.wd)[0] || '', pts: g.pts }));
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/chains.json', JSON.stringify({ at: new Date().toISOString(), chains }));
console.log('chains', chains.length);
