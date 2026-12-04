// Manual helper: for stores without a logo, looks the brand up on Wikidata and takes its logo image (P154) from
// Wikimedia Commons. Output: out/<id>.png and out/wiki-logos.json, for review before use.
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync('data.json', 'utf8')).stores;
const have = JSON.parse(fs.readFileSync('logos/logos.json', 'utf8'));
const UA = 'OfferSouqLogos/1.0 (https://hashmianwaar-ship-it.github.io/offer-souq/)';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const ALIAS = { carrefour: ['Carrefour'], 'emirates-co-op': ['Emirates Cooperative Society'], 'home-box': ['Home Box'], emax: ['Emax electronics', 'Emax'], 'ansar-gallery': ['Ansar Gallery'],
  'al-nahdi-pharmacy': ['Nahdi Medical Company', 'Al Nahdi'], unioncoop: ['Union Coop'], choithrams: ['Choithrams'], magrabi: ['Magrabi Optical', 'Magrabi'], 'safari-hypermarket': ['Safari Hypermarket'],
  'grand-mart-supermarket': ['Grand Mart'], parco: ['Parco Hypermarket'], 'smart-baby': ['Smart Baby'], kmtrading: ['K M Trading'], 'mark-save': ['Mark & Save'], 'abudhabicoop': ['Abu Dhabi Cooperative Society'], ecity: ['eCity'] };
const RETAIL = /supermarket|hypermarket|retail|store|chain|cooperative|co-op|pharmac|electronics|company|brand|optic|department|furniture|grocery/i;
fs.mkdirSync('out', { recursive: true });
const res = {};
const j = async (u) => (await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) })).json();
for (const [id, st] of Object.entries(D)) {
  if (ONLY ? !ONLY.includes(id) : have[id]) continue;
  const names = ALIAS[id] || [st.name];
  let got = null;
  for (const n of names) {
    try {
      const s = await j('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbsearchentities', search: n, language: 'en', format: 'json', limit: '7' }));
      for (const e of s.search || []) {
        if (!RETAIL.test(e.description || '')) continue;
        const c = await j(`https://www.wikidata.org/w/api.php?action=wbgetclaims&entity=${e.id}&property=P154&format=json`);
        const file = c.claims?.P154?.[0]?.mainsnak?.datavalue?.value; if (!file) continue;
        got = { qid: e.id, label: e.label, desc: e.description, file, page: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replace(/ /g, '_')) }; break;
      }
    } catch (err) { console.log(id, err.message); }
    if (got) break;
  }
  if (!got) continue;
  try {
    const r = await fetch('https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(got.file) + '?width=400', { headers: { 'User-Agent': UA } });
    if (r.ok) { fs.writeFileSync(`out/${id}.png`, Buffer.from(await r.arrayBuffer())); res[id] = got; console.log('OK', id, got.label, '-', got.desc, '-', got.file); }
  } catch {}
  await new Promise((r) => setTimeout(r, 300));
}
fs.writeFileSync('out/wiki-logos.json', JSON.stringify(res, null, 1));
