// Manual helper: for stores without a known website, tries likely domains and keeps the ones whose home page
// title or site name mentions the store. Output: out/sites.json (for review; not used by the site).
import fs from 'node:fs';
const C = JSON.parse(fs.readFileSync(new URL('./site-candidates.json', import.meta.url)));
const UA = 'Mozilla/5.0 (compatible; OfferSouqBot/0.1; +https://hashmianwaar-ship-it.github.io/offer-souq/)';
const out = {};
await Promise.all(C.map(async (s) => {
  const hits = [];
  for (const u of s.cands) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(12000) });
      if (!r.ok) continue; const h = (await r.text()).slice(0, 60000);
      const title = ((/<title[^>]*>([^<]*)/i.exec(h) || [])[1] || '') + ' ' + ((/og:site_name["'][^>]*content=["']([^"']*)/i.exec(h) || [])[1] || '');
      const hit = s.key.filter((w) => w.length > 2 && title.toLowerCase().includes(w)).length;
      if (hit) hits.push({ url: r.url, title: title.trim().slice(0, 120), uae: /uae|dubai|sharjah|abu dhabi|ajman|emirates|\.ae\b/i.test(h + r.url) });
    } catch {}
  }
  out[s.id || s.name] = hits;
}));
fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/sites.json', JSON.stringify(out, null, 1));
console.log(Object.values(out).filter((x) => x.length).length, 'of', C.length, 'found');
