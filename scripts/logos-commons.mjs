// Manual helper: for stores without a logo, searches Wikimedia Commons file names for "<store> logo" and saves the top
// few matches as small PNGs for review (out/c/<id>-<n>.png and out/commons-logos.json). Nothing is used until a person
// or Claude has looked at each picture and pinned the right one in scripts/logo-sources.json.
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync('data.json', 'utf8')).stores;
const have = JSON.parse(fs.readFileSync('logos/logos.json', 'utf8'));
const UA = 'OfferSouqLogos/1.0 (https://hashmianwaar-ship-it.github.io/offer-souq/)';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const clean = (n) => n.replace(/\(.*?\)/g, '').replace(/\b(supermarket|hypermarket|store|uae|experience|jewellers?|jewellery|electronix)\b/gi, '').replace(/\s+/g, ' ').trim();
fs.mkdirSync('out/c', { recursive: true });
const res = {};
const j = async (u) => (await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) })).json();
for (const [id, st] of Object.entries(D)) {
  if (st.hidden || st.cardOffer) continue;
  if (ONLY ? !ONLY.includes(id) : have[id]) continue;
  const q = clean(st.name) + ' logo';
  try {
    const s = await j('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: q, gsrnamespace: '6', gsrlimit: '4', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '400' }));
    const pages = Object.values(s.query?.pages || {}).sort((a, b) => a.index - b.index);
    res[id] = { name: st.name, q, hits: [] };
    let n = 0;
    for (const p of pages) {
      const ii = p.imageinfo?.[0]; if (!ii?.thumburl) continue;
      const lic = ii.extmetadata?.LicenseShortName?.value || '';
      try { const r = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } }); if (!r.ok) continue; n++; fs.writeFileSync(`out/c/${id}-${n}.png`, Buffer.from(await r.arrayBuffer())); res[id].hits.push({ n, title: p.title, license: lic, file: p.title.replace(/^File:/, '') }); } catch {}
    }
    console.log(id, '|', q, '|', res[id].hits.map((h) => h.title).join(' ; '));
  } catch (err) { console.log(id, err.message); }
  await new Promise((r) => setTimeout(r, 400));
}
fs.writeFileSync('out/commons-logos.json', JSON.stringify(res, null, 1));
