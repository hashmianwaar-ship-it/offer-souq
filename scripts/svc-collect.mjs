// Daily reader for service providers' own offer and package pages (clinics, salons, vets, car care, gyms, cinemas...).
// For each source in svc-sources.json: open its listing page(s), follow links that match the source's pattern,
// and read each offer page: title, price (and crossed-out price), "valid until" date, the page's own photo (og:image).
// Respects robots.txt. Plain request first, Apify fetcher as fallback (APIFY_TOKEN, optional).
// Writes scripts/svc-offers-auto.tsv (one line per offer). A source that fails keeps its lines from the last good run.
import fs from 'node:fs';
const DIR = new URL('./', import.meta.url);
const SRC = JSON.parse(fs.readFileSync(new URL('svc-sources.json', DIR)));
const OUT = new URL('svc-offers-auto.tsv', DIR);
const TOKEN = process.env.APIFY_TOKEN, ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const UA = 'Mozilla/5.0 (compatible; OfferSouqBot/0.1; +https://hashmianwaar-ship-it.github.io/offer-souq/)';
const T = new Date().toISOString().slice(0, 10);
const COLS = 'source|provider|kind|emirates|expires|title|now|was|pct|note|url|img|home';
const robots = {};
// robots.txt path rule: '*' matches anything, a trailing '$' anchors the end
const robotMatch = (p, path) => new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$|\$$/, '$')).test(path);
function parseRobots(txt) {
  const out = []; let on = false, seen = false;
  for (const line of txt.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*(#.*)?$/i.exec(line); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'user-agent') { if (seen) { on = false; seen = false; } on = on || v === '*' || /offersouq/i.test(v); }
    else { seen = true; if (on && v) out.push({ p: v, allow: k === 'allow' }); }
  }
  return out;
}
async function allowed(u) {
  const x = new URL(u);
  if (!(x.host in robots)) {
    let rules = [];
    try { const r = await fetch(x.origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) }); if (r.ok) rules = parseRobots(await r.text()); } catch {}
    robots[x.host] = rules;
  }
  const path = x.pathname + x.search; let best = null;
  for (const r of robots[x.host]) if (robotMatch(r.p, x.pathname + x.search) && (!best || r.p.length > best.p.length)) best = r;
  return !best || best.allow;
}
async function get(u, useApify, render) {
  if (!(await allowed(u))) return { html: '', why: 'robots' };
  if (render && TOKEN) { // pages drawn by scripts: let the Apify browser draw them first
    try {
      const q = new URLSearchParams({ url: u, formats: 'html', unwrap: 'true', wait: '6000' });
      const r = await fetch('https://apify--web-fetch.apify.actor/?' + q, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(90000) });
      if (r.ok) { const h = await r.text(); if (h.length > 2000) return { html: h, final: u, via: 'apify-render' }; }
    } catch {}
  }
  try { const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(25000) }); if (r.ok) { const h = await r.text(); if ((h.length > 2000 || /^\s*<\?xml|<urlset|<sitemapindex/i.test(h)) && !/cf-chl|captcha|Just a moment/i.test(h.slice(0, 5000))) return { html: h, final: r.url }; } } catch {}
  if (!TOKEN || useApify === false) return { html: '', why: 'blocked' };
  try {
    const q = new URLSearchParams({ url: u, formats: 'html', unwrap: 'true' });
    const r = await fetch('https://apify--web-fetch.apify.actor/?' + q, { headers: { Authorization: 'Bearer ' + TOKEN }, signal: AbortSignal.timeout(60000) });
    if (r.ok) return { html: await r.text(), final: u, via: 'apify' };
  } catch {}
  return { html: '', why: 'failed' };
}
const ent = (s) => String(s || '').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&#8217;/g, "'").replace(/&quot;/g, '"').replace(/&#8211;|&ndash;/g, '-').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#\d+;/g, ' ');
const clean = (s) => ent(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const meta = (html, p) => { const m = new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html) || new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${p}["']`, 'i').exec(html); return m ? ent(m[1]).trim() : ''; };
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function parseDate(s) {
  let m = /(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*,?\s+(20\d\d)/i.exec(s);
  if (m) return `${m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)/i.exec(s);
  if (m) return `${m[3]}-${String(MON[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = /(\d{1,2})[./-](\d{1,2})[./-](20\d\d)/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
const NUM = String.raw`(\d{1,3}(?:[,   ]\d{3})+|\d+)(?:\.(\d{1,2}))?`;
const CUR = String.raw`(?:AED|Dhs?\.?|د\.إ|dirhams?)`;
const toN = (a, b) => Number(a.replace(/[,\u00a0\u202f ]/g, '') + (b ? '.' + b : ''));
function prices(html) {
  // crossed-out price first, then the price shown
  const was = []; for (const m of html.matchAll(/<(del|s|strike)\b[^>]*>([\s\S]{0,200}?)<\/\1>/gi)) { const t = clean(m[2]); const p = new RegExp(NUM).exec(t); if (p && /\d/.test(t)) was.push(toN(p[1], p[2])); }
  const body = clean(html.replace(/<head\b[\s\S]*?<\/head>/i, ' ').replace(/<(script|style|noscript|header|footer|nav)\b[\s\S]*?<\/\1>/gi, ' '));
  const found = [];
  for (const m of body.matchAll(new RegExp(`${CUR}\\s*${NUM}|${NUM}\\s*${CUR}`, 'gi'))) {
    const n = m[1] ? toN(m[1], m[2]) : toN(m[3], m[4]);
    if (/(payments? of|instal+ments? of|split into|x\s*4|cashback of|up to|minimum|min\.? spend|worth)\s*$/i.test(body.slice(Math.max(0, m.index - 30), m.index)) || /^\S*\s*(pts|points|\/\s*(week|day))/i.test(body.slice(m.index + m[0].length, m.index + m[0].length + 12))) continue;
    if (n >= 10 && n < 200000) found.push({ n, at: m.index });
  }
  return { was: was.filter((n) => n >= 10), found, body };
}
function readOffer(html, url, src) {
  let title = meta(html, 'og:title') || clean((/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html) || [])[1]) || clean((/<title>([\s\S]*?)<\/title>/i.exec(html) || [])[1]);
  title = ent(ent(title).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
  title = title.replace(/\s*\|.*$/, '').replace(new RegExp('\\s+[–—-]\\s+[^–—-]*(' + src.name.split(/\W+/).filter((w) => w.length > 3).join('|') + '|hospital|clinic|special offer|special prices?)[^–—-]*$', 'i'), '')
    .replace(/^book\s+/i, '').replace(/,?\s*(near me|price|cost)\b.*$/i, '').replace(/\s+(in|at) (Dubai|Abu Dhabi|Sharjah|UAE|Emirates [A-Za-z ]+|Innovation [A-Za-z .]+)\b.*$/i, '').replace(/\s+(Dubai|Package at .*)$/i, '').trim();
  if (src.titleFmt) title = src.titleFmt.replace('{t}', title);
  for (const [re, pre] of src.prefix || []) if (new RegExp(re, 'i').test(url) && !title.startsWith(pre)) title = pre + title;
  const { was, found, body } = prices(html);
  let now = null, before = null;
  const h1at = body.indexOf(title.slice(0, 20));
  const after = found.filter((f) => h1at < 0 || f.at > h1at);
  const cand = (after.length ? after : found).slice(0, 6).map((f) => f.n);
  if (cand.length) { now = cand[0]; const w = was.find((x) => x > now) || (cand[1] && cand[1] > now && cand[1] < now * 4 && /was|original|regular|instead|save/i.test(body) ? cand[1] : null); before = w || null; }
  if (before && was.length && cand.includes(was[0]) && cand.length > 1) { const lower = cand.filter((n) => n < was[0]); if (lower.length) now = lower[0]; }
  let pct = ''; for (const m of (title + ' ' + (h1at >= 0 && !src.pctTitle ? body.slice(h1at, h1at + 600) : '')).matchAll(/(\d{1,2})\s?%\s*(?:off|discount)([^.]{0,50})/gi)) if (!/code|pharmacy|1st|first|purchase|app\b|order/i.test(m[2])) { pct = m[1]; break; }
  const vm = /(?:valid|available|offer ends?|ends|until|till|through)\s+(?:until|till|up to|through|on|from [^.]{0,40}? to)?\s*([^.;|]{4,40})/i.exec(body);
  let end = vm ? parseDate(vm[1]) : '';
  const all = [...body.matchAll(/(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*,?\s+(20\d\d)|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)/gi)].map((m) => parseDate(m[0])).filter(Boolean);
  const lim = new Date(Date.now() + 400 * 864e5).toISOString().slice(0, 10), fut = all.filter((d) => d >= T && d <= lim).sort();
  if (!end && all.length) end = fut.length ? fut[fut.length - 1] : (src.datedPages ? 'EXPIRED' : '');
  if (end && end < T) end = 'EXPIRED';
  let img = meta(html, 'og:image') || meta(html, 'twitter:image');
  try { img = img ? new URL(img, url).href : ''; } catch { img = ''; }
  if (/logo|favicon|placeholder|default|cropped-images|icon/i.test(img)) img = '';
  const note = (meta(html, 'og:description') || meta(html, 'description')).replace(/\s+/g, ' ').slice(0, 220);
  let kind = src.kind; for (const [re, k] of src.kinds || []) if (new RegExp(re, 'i').test(title + ' ' + url)) { kind = k; break; }
  if (src.noPrice || new RegExp('save (up to )?' + CUR + '\\s*' + NUM, 'i').test(title)) { now = null; before = null; }
  const tp = (/(\d{1,2})\s?%\s*off/i.exec(title) || [])[1]; if (tp) return { title, now, was: before, pct: tp, end, img, note, kind };
  return { title, now, was: before, pct, end, img, note, kind };
}
const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')) : [];
const keep = {}; for (const l of old) (keep[l.split('|')[0]] ||= []).push(l);
const lines = {}, report = [];
const t0 = Date.now(), BUDGET = Number(process.env.SVC_MINUTES || 12) * 60e3;
for (const s of SRC) {
  if (ONLY && !ONLY.some((p) => s.id.startsWith(p))) { if (keep[s.id]) lines[s.id] = keep[s.id]; continue; }
  if (Date.now() - t0 > BUDGET) { if (keep[s.id]) lines[s.id] = keep[s.id]; report.push(`${s.id}: skipped (time)`); continue; }
  const links = new Set(), rx = s.link ? new RegExp(s.link, 'i') : null; let listOk = false, why = '';
  for (const lu of s.list) {
    const { html, why: w } = await get(lu, undefined, s.render); if (!html) { why = w; continue; } listOk = true;
    if (!rx) { links.add(lu); continue; }
    for (const m of html.matchAll(/href=["']([^"'#]+)["']/gi)) { try { const u = new URL(ent(m[1]), lu); u.hash = ''; if (rx.test(u.pathname) && u.host === new URL(lu).host && u.href.replace(/\/$/, '') !== lu.replace(/\/$/, '')) links.add(u.href); } catch {} }
  }
  // sites that draw their lists with scripts: take offer pages from the sitemap, newest first
  if (!links.size && s.sitemap) {
    const locs = [];
    const walk = async (sm, depth) => {
      const { html: xml } = await get(sm); if (!xml) return;
      for (const m of xml.matchAll(/<(sitemap|url)>([\s\S]*?)<\/\1>/g)) {
        const loc = ent((/<loc>([^<]+)<\/loc>/.exec(m[2]) || [])[1] || '').trim(), mod = (/<lastmod>([^<]+)/.exec(m[2]) || [])[1] || '';
        if (!loc) continue;
        if (m[1] === 'sitemap') { if (depth < 2 && (!s.sitemapHint || new RegExp(s.sitemapHint, 'i').test(loc))) await walk(loc, depth + 1); }
        else { try { if (rx.test(new URL(loc).pathname)) locs.push({ loc, mod }); } catch {} }
      }
    };
    const sms = new Set(s.sitemap);
    try { const rb = await fetch(new URL(s.home).origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) }); if (rb.ok) for (const m of (await rb.text()).matchAll(/^\s*sitemap:\s*(\S+)/gim)) sms.add(m[1]); } catch {}
    for (const sm of sms) await walk(sm, 0);
    locs.sort((a, b) => (b.mod || '').localeCompare(a.mod || ''));
    for (const l of locs) links.add(l.loc);
    if (locs.length) listOk = true;
  }
  const out = [];
  for (const u of [...links].slice(0, s.max || 40)) {
    if (s.skip && new RegExp(s.skip, 'i').test(u)) continue;
    const { html } = await get(u, s.apify, s.renderPages); if (!html) continue;
    const o = readOffer(html, u, s);
    if (!o.title || (o.now == null && !o.pct && !s.noPrice) || o.end === 'EXPIRED' || (s.skipTitle && new RegExp(s.skipTitle, 'i').test(o.title))) continue;
    if (s.maxPrice && o.now > s.maxPrice) continue;
    const row = [s.id, s.name, o.kind, s.emirates.join(','), o.end, o.title, o.now ?? '', o.was ?? '', o.pct, o.note, u, o.img, s.home].map((x) => String(x).replace(/[|\n\r\t]/g, ' ').trim());
    out.push(row.join('|'));
    await new Promise((r) => setTimeout(r, 400));
  }
  if (out.length) lines[s.id] = out; else if (keep[s.id]) lines[s.id] = keep[s.id];
  report.push(`${s.id}: list ${listOk ? 'ok' : 'FAILED ' + why}, links ${links.size}, offers ${out.length}${!out.length && keep[s.id] ? ' (kept ' + keep[s.id].length + ' from last run)' : ''}`);
}
fs.writeFileSync(OUT, `# Service providers' own offers, read ${T} by scripts/svc-collect.mjs. ${COLS}\n` + Object.values(lines).flat().join('\n') + '\n');
console.log(report.join('\n'));
console.log('total', Object.values(lines).flat().length);
