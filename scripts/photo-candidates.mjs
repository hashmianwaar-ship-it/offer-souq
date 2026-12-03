// Manual helper: collects freely licensed candidate photos from Wikimedia Commons for each item type.
// Output: out/<key>-<n>.jpg and out/candidates.json (file page, licence, author) for review.
import fs from 'node:fs';
const Q = JSON.parse(fs.readFileSync(new URL('./photo-queries.json', import.meta.url)));
const OK = /^(cc0|public domain|pd|cc by(-sa)? ?[1-4]\.0|cc by(-sa)? ?2\.5|cc-by(-sa)?-[1-4]\.0)/i;
const UA = 'OfferSouqPhotoPicker/1.0 (https://hashmianwaar-ship-it.github.io/offer-souq/)';
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
fs.mkdirSync('out', { recursive: true });
const all = {};
for (const [key, queries] of Object.entries(Q)) {
  if (only && !only.has(key)) continue;
  const got = [], seen = new Set();
  for (const q of queries) {
    if (got.length >= 4) break;
    const u = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '20', gsrsearch: `${q} filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '480' });
    let j; try { j = await (await fetch(u, { headers: { 'User-Agent': UA } })).json(); } catch (e) { console.log('ERR', key, e.message); continue; }
    const pages = Object.values(j?.query?.pages || {}).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      if (got.length >= 4) break;
      const ii = p.imageinfo?.[0]; if (!ii || seen.has(p.title)) continue; seen.add(p.title);
      const md = ii.extmetadata || {}, lic = strip(md.LicenseShortName?.value);
      if (!OK.test(lic) || !/jpe?g|png|webp/.test(ii.mime) || ii.width < 500 || ii.height < 400 || ii.width / ii.height > 2.2 || ii.height / ii.width > 1.8) continue;
      const n = got.length + 1, file = `${key}-${n}.jpg`;
      try { const r = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } }); if (!r.ok) continue; fs.writeFileSync('out/' + file, Buffer.from(await r.arrayBuffer())); } catch { continue; }
      got.push({ file, title: p.title, page: ii.descriptionurl, src: ii.thumburl, license: lic, licenseUrl: strip(md.LicenseUrl?.value), author: strip(md.Artist?.value).slice(0, 120), credit: strip(md.Credit?.value).slice(0, 120), q });
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  all[key] = got; console.log(key, got.length);
}
fs.writeFileSync('out/candidates.json', JSON.stringify(all, null, 1));
