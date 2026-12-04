// Tidies the raw OpenStreetMap area list into the picker list: plain-Latin names only, numbered parts
// (Al Barsha 1, 2, 3…) folded into one area at their average centre, and small neighbourhoods left out in the big emirates.
import fs from 'node:fs';
const raw = JSON.parse(fs.readFileSync(process.argv[2] || 'areas-raw.json', 'utf8'));
const tc = (s) => (s === s.toUpperCase() ? s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : s);
const out = { at: raw.at, ems: {} };
// Only areas with a store branch within a few km are useful in the picker (drops empty desert, islands and staff camps).
const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));
const pts = []; for (const st of Object.values(data.stores)) for (const b of st.branches || []) if (b.lat != null) pts.push([b.lat, b.lng]);
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos(((a + c) / 2) * r), y = (c - a) * r; return 6371 * Math.hypot(x, y); };
const nearShop = (lat, lng) => pts.some(([a, b]) => km(lat, lng, a, b) <= 5);
// Well-known communities that OpenStreetMap tags as small neighbourhoods
const KEEP = /^(Bur Dubai|Al Furjan|Barsha Heights|Dubai Silicon Oasis|Damac Hills( 2)?|Motor City|Jumeirah Village Triangle|Jumeirah Park|Jumeirah Golf Estates|Jumeirah Islands|Meydan|Dubai Sustainable City|Dubai Production City|Dubai Studio City|Dubai Internet City|Dubai Media City|Dubai Knowledge Park|Dubai Healthcare City|Dubai Airport Free Zone|Al Fahidi|Culture Village|Arabian Ranches 2|Majan|Liwan|Al Khail Gate Residential|Dubai Residence Complex|Falcon City of Wonders|Bluewaters|The Meadows|The Lakes|Mina Bazaar|Global Village|Al Reef Downtown|Al Rayhan|Al Zahraa|Al Rawdhat|Al Muneera Island|Al Matar|Al Musalla|Sports City|Al Safarat|Danat Abu Dhabi|Capital Centre|Marina Square|Hills Abu Dhabi)$/;
for (const [em, list] of Object.entries(raw.ems)) {
  const big = list.length > 200;
  const groups = new Map();
  for (const [n0, ar, lat, lng, kind] of list) {
    if (!/^[A-Za-z0-9 '’&().,\-]+$/.test(n0)) continue;
    if (big && kind === 'neighbourhood' && !KEEP.test(n0)) continue;
    if (/^[A-Z]{1,2} ?\d+(\/\d+)?$/.test(n0) || (list.length > 60 && !nearShop(lat, lng))) continue;
    if (/^(district|cluster|block|sector|zone|phase|plot)\b/i.test(n0)) continue;
    let n = tc(n0).replace(/\s+Ind(ustrial)?(\s+Area)?(\s+\d+)?$/i, ' Industrial Area').replace(/\s+(\d{1,2}|[A-H])$/, '').replace(/\s+(First|Second|Third|Fourth)$/i, '').trim();
    const key = n.toLowerCase().replace(/\b(al|el|ar|as)[ -]/g, '').replace(/[^a-z0-9]/g, '').replace(/(.)\1/g, '$1').replace(/h$/, '').replace(/[aeiouy]/g, '');
    const g = groups.get(key) || { n, ar: '', pts: [], exact: false };
    if (tc(n0) === n) { g.n = n; g.exact = true; if (ar) g.ar = ar; } else if (!g.exact && ar && !g.ar) g.ar = ar.replace(/\s*[\d٠-٩]+$/, '');
    g.pts.push([lat, lng]); groups.set(key, g);
  }
  const ALIAS = { 'Jumeirah Village Circle': 'Jumeirah Village Circle (JVC)', 'Jumeirah Village Triangle': 'Jumeirah Village Triangle (JVT)', 'Jumeirah Lakes Towers': 'Jumeirah Lakes Towers (JLT)', 'Dubai Silicon Oasis': 'Dubai Silicon Oasis (DSO)', 'Dubai Investments Park': 'Dubai Investments Park (DIP)', 'Dubai Production City': 'Dubai Production City (IMPZ)', 'Mohammed Bin Zayed City': 'Mohammed Bin Zayed City (MBZ)' };
  for (const g of groups.values()) if (ALIAS[g.n]) g.n = ALIAS[g.n];
  out.ems[em] = [...groups.values()].map((g) => [g.n, g.ar, Math.round(g.pts.reduce((s, p) => s + p[0], 0) / g.pts.length * 1e4) / 1e4, Math.round(g.pts.reduce((s, p) => s + p[1], 0) / g.pts.length * 1e4) / 1e4]).sort((a, b) => a[0].localeCompare(b[0]));
  console.log(em, list.length, '→', out.ems[em].length);
}
fs.writeFileSync(process.argv[3] || 'areas.json', JSON.stringify(out));
