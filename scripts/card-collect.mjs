// Daily: reads bank offer pages that are plain HTML and rewrites their offer lists (scripts/card-offers-<bank>.tsv).
// Now: HSBC "I love dining" (all emirates, all pages). Respects robots.txt. Keeps the old file if a bank can't be read.
import fs from 'node:fs';
const UA = 'Mozilla/5.0 (compatible; OfferSouqBot/0.1; +https://hashmianwaar-ship-it.github.io/offer-souq/)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|li|h\d|span|a|td)>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n');
const MON = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const iso = (s) => { const m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(s); return m && MON[m[2].toLowerCase()] ? `${m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
async function get(u) { const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.text(); }
async function allowed(base, path) {
  try { const t = await get(base + '/robots.txt'); let on = false; for (const l of t.split(/\r?\n/)) { const m = /^\s*(user-agent|disallow)\s*:\s*(.*)$/i.exec(l); if (!m) continue; if (/user-agent/i.test(m[1])) on = m[2].trim() === '*'; else if (on && m[2].trim() && path.startsWith(m[2].trim())) return false; } } catch {}
  return true;
}
async function hsbc() {
  const base = 'https://www.hsbc.ae', EMS = { dubai: 'Dubai', 'abu-dhabi': 'Abu Dhabi', 'al-ain': 'Al Ain, Abu Dhabi', sharjah: 'Sharjah', ajman: 'Ajman', 'ras-al-khaimah': 'Ras Al Khaimah', fujairah: 'Fujairah', 'umm-al-quwain': 'Umm Al Quwain' };
  if (!(await allowed(base, '/credit-cards/i-love-dining'))) throw new Error('robots.txt');
  const rows = new Map();
  for (const [slug, em] of Object.entries(EMS)) {
    let total = 0, got = 0;
    for (let p = 1; p <= 20; p++) {
      const url = `${base}/credit-cards/i-love-dining.${slug}.all-categories${p > 1 ? '.page-' + p : ''}/`;
      let t, raw; try { raw = await get(url); t = text(raw); } catch { break; }
      // each tile links to the merchant's own offer page and carries the restaurant's photo
      const tiles = {}; for (const a of raw.matchAll(/<a href="(\/credit-cards\/i-love-dining\/[^"]+)"[^>]*>\s*<span class="visuallyhidden">Offer (\d+) of \d+<\/span>(?=([\s\S]{0,1500}))/g)) { const seg = a[3].split('visuallyhidden')[0].split('</picture>')[0], im = /srcset="([^" ]+)/.exec(seg); tiles[a[2]] = { url: base + a[1], img: im ? base + im[1] : '' }; }
      const re = /Offer (\d+) of (\d+)\s*\n\s*([^\n]+?)\s*\n\s*([^\n]+?)\s*\n\s*Expires ([^\n]+)/g; let m, n = 0;
      while ((m = re.exec(t))) { total = +m[2]; n++; got++; const pct = (/(\d+)\s*%/.exec(m[4]) || [])[1]; if (!pct) continue;
        const name = m[3].replace(/\s+/g, ' ').trim(), k = name + '|' + em; const tl = tiles[m[1]] || {}; if (!rows.has(k)) rows.set(k, [pct, name, em, iso(m[5]), 'food', m[4].trim(), tl.url || `${base}/credit-cards/i-love-dining.${slug}.all-categories/`, m[4].trim(), tl.img || '']); }
      if (!n || got >= total) break; await sleep(1200);
    }
  }
  if (rows.size < 20) throw new Error('only ' + rows.size + ' offers read');
  return rows;
}
const today = new Date().toISOString().slice(0, 10);
for (const [key, fn, src] of [['hsbc', hsbc, 'hsbc.ae/credit-cards/i-love-dining']]) {
  try {
    const rows = await fn();
    fs.writeFileSync(`scripts/card-offers-${key}.tsv`, `# ${key.toUpperCase()} card offers (${src}), read ${today} by scripts/card-collect.mjs. pct|merchant|area|expires|kind|note|url|headline|img\n` + [...rows.values()].map((r) => r.join('|')).join('\n') + '\n');
    console.log(`✓ ${key}: ${rows.size} offers`);
  } catch (e) { console.log(`✗ ${key}: ${e.message} (kept the previous list)`); }
}
