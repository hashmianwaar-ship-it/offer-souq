// Offer Souq: built-in offer collector. Reads stores' own web pages through the viewer's
// Apify connector (claude.ai Settings → Connectors), respects robots.txt, and keeps offers,
// prices and price drops up to date. Runs from the team console; no server needed.
const APIFY = 'Apify', APIFY_FETCH = 'apify--web-fetch';
const COL = { mcp: null, ok: null, running: false, step: '', log: [], robots: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- fetching ----------
async function apifyGet(url, format, wait) {
  const r = await COL.mcp.callTool(APIFY, APIFY_FETCH, { method: 'GET', path: '/', query: Object.assign({ url, formats: [format], unwrap: true }, wait ? { wait } : {}) }, { cache: false });
  let p = r && r.payload;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { return p; } }
  if (p && typeof p === 'object') {
    if (p.status && p.status >= 400) throw Object.assign(new Error('The page answered HTTP ' + p.status), { code: 'http' });
    return String(p.body ?? '');
  }
  return '';
}

// ---------- robots.txt ----------
function robotsRules(txt) {
  const rules = []; let agents = [], inRules = false;
  for (const raw of String(txt).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (inRules) { agents = []; inRules = false; } agents.push(v.toLowerCase()); }
    else if (k === 'allow' || k === 'disallow') { inRules = true; if (agents.includes('*') && v) rules.push({ allow: k === 'allow', p: v }); }
  }
  return rules;
}
function robotsAllows(rules, pathQ) {
  let best = null;
  for (const r of rules) {
    const re = new RegExp('^' + r.p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (re.test(pathQ) && (!best || r.p.length > best.p.length || (r.p.length === best.p.length && r.allow))) best = r;
  }
  return !best || best.allow;
}
async function allowedByRobots(url) {
  const u = new URL(url);
  if (!(u.host in COL.robots)) { try { COL.robots[u.host] = robotsRules(await apifyGet(u.origin + '/robots.txt', 'text')); } catch (e) { COL.robots[u.host] = []; } }
  return robotsAllows(COL.robots[u.host], u.pathname + u.search);
}

// ---------- parsers ----------
const n2 = (s) => { const v = parseFloat(String(s).replace(/[^0-9.]/g, '')); return isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null; };
// Product listings (LuLu, Carrefour): a link to a product page followed by its price lines.
function parseListing(md) {
  const re = /^\s*\[([^\]\n!][^\]\n]{1,200})\]\((https:\/\/[^)\s]+?\/p\/\d+[^)\s]*)\)\s*$/gm;
  const hits = []; let m; while ((m = re.exec(md))) hits.push({ i: m.index, end: re.lastIndex, title: m[1].trim(), url: m[2].split('?')[0] });
  const out = new Map();
  hits.forEach((h, k) => {
    if (out.has(h.url)) return;
    const seg = md.slice(h.end, k + 1 < hits.length ? hits[k + 1].i : md.length);
    const nums = []; for (const line of seg.split('\n')) { const x = /^\s*(?:AED\s*)?([\d,]+(?:\.\d{1,2})?)\s*$/.exec(line); if (x) nums.push(n2(x[1])); if (nums.length >= 2) break; }
    const now = nums[0]; if (!now) return;
    const was = nums[1] && nums[1] > now ? nums[1] : null;
    const before = md.slice(k > 0 ? hits[k - 1].end : 0, h.i);
    const imgs = [...before.matchAll(/\((https:\/\/[^)\s]+\.(?:jpe?g|png|webp)(?:\?[^)\s]*)?)(?:\s+\"[^\"]*\")?\)/gi)].map((m) => m[1]).filter((u) => !/\/(assets|static|_next)\//.test(u));
    out.set(h.url, { title: h.title, url: h.url, now, was, img: imgs.length ? imgs[imgs.length - 1] : '' });
  });
  return [...out.values()];
}
// Sharaf DG offer pages read as text: "Name … D 688.00 D 949.00 Free Delivery …"
function parseSdgText(txt) {
  const s = String(txt); const a = s.indexOf('View all'); if (a < 0) return [];
  const line = s.slice(a + 8).split('\n')[0];
  const re = /(.+?)\s+D ([\d,]+\.\d{2})(?:\s+D ([\d,]+\.\d{2}))?(?:\s+Free Delivery)?(?=\s|$)/g;
  const out = []; let m;
  while ((m = re.exec(line))) {
    let name = m[1].trim();
    for (let i = 0; i < 4; i++) name = name.replace(/^(?:\d+% OFF|New Launch|Online Excl\.|Free Delivery)\s*/i, '');
    name = name.replace(/\s+\d(?:\.\d)?\s+\d+$/, '').trim();
    const now = n2(m[2]), was = m[3] && n2(m[3]) > now ? n2(m[3]) : null;
    if (name.length > 3 && now) out.push({ title: name.slice(0, 160), url: '', now, was });
  }
  return out;
}
// Danube Home sale pages: "[AED{now}{was}{pct}% OFF Name …](…/p/…)"; the three numbers run together, so split them
// where now/was matches the printed percentage.
function parseDanube(md) {
  const re = /\[AED([\d,.]+?)(\d{1,2})% OFF ([^\]!]+?)\s*(?:!\[[^\]]*\]\(([^)\s]+)\)[^\]]*)?\]\((https:\/\/www\.danubehome\.com\/[^)\s]+\/p\/[^)\s]+)\)/g;
  const out = new Map(); let m;
  while ((m = re.exec(md))) {
    const digits = m[1], pctv = Number(m[2]); let best = null;
    for (let i = 1; i < digits.length; i++) {
      const a = digits.slice(0, i), b = digits.slice(i); if (/^[,.]|[,.]$/.test(a) || /^[,.0]/.test(b)) continue;
      if (/,\d{0,2}$|,\d{4,}/.test(a) || /,\d{0,2}$|,\d{4,}/.test(b)) continue;
      const now = n2(a), was = n2(b); if (!now || !was || was <= now) continue;
      if (Math.abs((1 - now / was) * 100 - pctv) < 1.01) { best = { now, was }; break; }
    }
    const url = m[5].split('?')[0];
    if (best && !out.has(url)) out.set(url, { title: m[3].replace(/\s*[-–]?\s*With \d+-Years? Warranty/i, '').trim().slice(0, 160), url, now: best.now, was: best.was, img: /\.(jpe?g|png|webp)$/i.test(m[4] || '') ? m[4] : '' });
  }
  return [...out.values()];
}
// Life Pharmacy collections: "[Name](…/product/…)" then "D 39.95" (now) and "54.54" (was).
function parseLife(md) {
  const re = /^\[([^\]\n!][^\]\n]{2,200})\]\((https:\/\/www\.lifepharmacy\.com\/product\/[^)\s]+)\)\s*$/gm;
  const hits = []; let m; while ((m = re.exec(md))) hits.push({ i: m.index, end: re.lastIndex, title: m[1].trim(), url: m[2] });
  const out = new Map();
  hits.forEach((h, k) => {
    if (out.has(h.url)) return;
    const seg = md.slice(h.end, k + 1 < hits.length ? hits[k + 1].i : md.length);
    const a = /^\s*D\s*([\d,]+(?:\.\d{1,2})?)\s*$/m.exec(seg); if (!a) return;
    const rest = seg.slice(a.index + a[0].length), b = /^\s*([\d,]+\.\d{2})\s*$/m.exec(rest);
    const now = n2(a[1]), was = b && n2(b[1]) > now ? n2(b[1]) : null;
    const before = md.slice(k > 0 ? hits[k - 1].end : 0, h.i);
    const img = (/\]\((https:\/\/cdn\.lifepharmacy\.com\/[^)\s]+)\)\]\(/.exec(before) || [])[1] || '';
    out.set(h.url, { title: h.title, url: h.url, now, was, img });
  });
  return [...out.values()];
}
// Jumbo deal pages: "[Name](….html …)" then "[D was D now](….html …)".
function parseJumbo(md) {
  const re = /^\[([^\]\n!][^\]\n]{2,200})\]\((https:\/\/www\.jumbo\.ae\/[^)\s]+\.html)[^)]*\)\s*\n\s*\n\[D ([\d,]+\.\d{2})(?: D ([\d,]+\.\d{2}))?\]/gm;
  const out = new Map(); let m;
  while ((m = re.exec(md))) {
    if (out.has(m[2])) continue;
    const p1 = n2(m[3]), p2 = m[4] ? n2(m[4]) : null, now = p2 && p2 < p1 ? p2 : p1, was = p2 && p2 < p1 ? p1 : null;
    const before = md.slice(Math.max(0, m.index - 900), m.index);
    const img = (before.match(/\((https:\/\/mcprod\.jumbo\.ae\/media\/[^)\s]+)\)/g) || []).pop();
    out.set(m[2], { title: m[1].trim(), url: m[2], now, was, img: img ? img.slice(1, -1) : '' });
  }
  return [...out.values()];
}
// ThrowMeNot (near-expiry marketplace): "[Name](…/products/…)Best before**29 Jan 2027…**", then "AED now" and "~Was AED was~".
const MON = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
function parseTmn(md) {
  const re = /\[([^\]\n!][^\]\n]{2,200})\]\((https:\/\/throwmenot\.ae\/products\/[^)\s]+)\)(?:Best before\*\*(\d{2} [A-Za-z]{3} \d{4}|6\+ months))?/g;
  const hits = []; let m; while ((m = re.exec(md))) hits.push({ i: m.index, end: re.lastIndex, title: m[1].trim(), url: m[2], bb: m[3] || '' });
  const out = new Map();
  hits.forEach((h, k) => {
    const seg = md.slice(h.end, k + 1 < hits.length ? hits[k + 1].i : md.length);
    const a = /AED\s*([\d,]+\.\d{2})/.exec(seg), b = /~Was AED\s*([\d,]+\.\d{2})~/.exec(seg); if (!a) return;
    let bb = h.bb; const d = /^(\d{2}) ([A-Za-z]{3}) (\d{4})$/.exec(bb); if (d && MON[d[2].toLowerCase()]) bb = `${d[3]}-${MON[d[2].toLowerCase()]}-${d[1]}`;
    const prev = out.get(h.url), now = n2(a[1]), was = b && n2(b[1]) > now ? n2(b[1]) : null;
    const before = md.slice(Math.max(0, h.i - 700), h.i), img = (/\]\((https:\/\/throwmenot\.ae\/_next\/image\?url=[^)\s]+)\)/.exec(before.split('[![').pop() ? '[![' + before.split('[![').pop() : '') || [])[1] || '';
    if (was && now / was < 0.2) return; // more than 80% off on a listing usually compares a single unit with a pack price: skip
    if (!prev || (!prev.bb && bb)) out.set(h.url, { title: h.title, url: h.url, now, was, bb: bb || (prev && prev.bb) || '', img });
  });
  return [...out.values()];
}
// Carrefour "Bulk buys" pages (unrendered): "% OFF" label, then "[Name](…/p/…)", "AED23.79", "AED 37.98 per Liter…".
function parseCrfBulk(md) {
  const re = /^\[([^\]\n!][^\]\n]{1,200})\]\((https:\/\/www\.carrefouruae\.com\/[^)\s]+?\/p\/\d+)[^)\s]*\)\s*$/gm;
  const hits = []; let m; while ((m = re.exec(md))) hits.push({ i: m.index, end: re.lastIndex, title: m[1].trim(), url: m[2] });
  const out = new Map();
  hits.forEach((h, k) => {
    if (out.has(h.url)) return;
    const seg = md.slice(h.end, k + 1 < hits.length ? hits[k + 1].i : md.length);
    const a = /^\s*AED\s?([\d,]+\.\d{2})\s*$/m.exec(seg); if (!a) return;
    const per = /^\s*(AED [\d,.]+ per (?:Liter|Kilo|Piece|Meter|Unit))/m.exec(seg);
    const before = md.slice(k > 0 ? hits[k - 1].end : 0, h.i), cut = before.lastIndexOf('SLA_clock'), region = cut >= 0 ? before.slice(cut) : before;
    const p = [...region.matchAll(/^\s*(\d{1,2})% OFF\s*$/gm)].pop();
    out.set(h.url, { title: h.title, url: h.url, now: n2(a[1]), was: null, pct: p ? Number(p[1]) : 0, per: per ? per[1] : '' });
  });
  return [...out.values()];
}
// Tradeling (B2B wholesale marketplace): "[Name](…/product-details/…)", then "[AED 55.07/carton](…)[7628% off](…)" where the
// old price and the percentage run together ("76" + "28"); split them where the numbers agree.
function parseTradeling(md) {
  const re = /^\[([^\]\n!][^\]\n]{2,200})\]\((https:\/\/www\.tradeling\.com\/ae-en\/product-details\/[^)?\s]+)[^)]*\)\s*\n\s*\n\[AED\s*([\d,]+(?:\.\d+)?)\/([a-z]+)\]\([^)]*\)(?:\[([\d.]+)% off\])?/gim;
  const out = new Map(); let m;
  while ((m = re.exec(md))) {
    if (out.has(m[2])) continue;
    const now = n2(m[3]); let was = null, pctv = 0;
    if (m[5]) {
      const s = m[5].replace(/\.$/, '');
      for (const k of [2, 1]) {
        const w = n2(s.slice(0, -k)), p = Number(s.slice(-k));
        if (w && p > 0 && w > now && Math.abs(w * (1 - p / 100) - now) <= Math.max(0.6, now * 0.02)) { was = w; pctv = p; break; }
      }
    }
    const before = md.slice(Math.max(0, m.index - 600), m.index), img = (before.match(/\((https:\/\/c8n\.tradeling\.com\/img\/[^)\s]+)\)/g) || []).pop();
    out.set(m[2], { title: m[1].trim(), url: m[2], now, was, per: `per ${m[4]}`, img: img ? img.slice(1, -1) : '' });
  }
  return [...out.values()];
}
// Virgin Megastore sale pages: "[![Name](img "Name") BRAND Name AED 2,299 AED 2,999](…/p/1151111)".
function parseVirgin(md) {
  const re = /\[!\[([^\]\n]{2,200})\]\((https:\/\/www\.virginmegastore\.ae\/medias\/[^)\s]+)[^)]*\)[^\]\n]*?AED\s*([\d,]+(?:\.\d{1,2})?)(?:\s*AED\s*([\d,]+(?:\.\d{1,2})?))?\]\((https:\/\/www\.virginmegastore\.ae\/[^)\s]+\/p\/\d+)\)/g;
  const out = new Map(); let m;
  while ((m = re.exec(md))) {
    if (out.has(m[5])) continue;
    const a = n2(m[3]), b = m[4] ? n2(m[4]) : null;
    out.set(m[5], { title: m[1].trim(), url: m[5], now: b && b < a ? b : a, was: b && b > a ? b : b && b < a ? a : null, img: m[2] });
  }
  return [...out.values()];
}
// Sharjah Coop (Hybris store): "[![Full name](img "…")](…/p/CODE)", then "ê  47.00" (old price) and "ê **20.95**" (offer price).
function parseScs(md) {
  const re = /\[!\[([^\]\n]{2,200})\]\((https:\/\/www\.sharjahcoop\.ae\/medias\/[^)\s]+)[^)]*\)\]\((https:\/\/www\.sharjahcoop\.ae\/en\/[^)\s]+\/p\/\d+)\)/g;
  const hits = []; let m; while ((m = re.exec(md))) hits.push({ i: m.index, end: re.lastIndex, title: m[1].trim(), img: m[2], url: m[3] });
  const out = new Map();
  hits.forEach((h, k) => {
    if (out.has(h.url)) return;
    const seg = md.slice(h.end, k + 1 < hits.length ? hits[k + 1].i : md.length);
    const now = /\*\*\s*([\d,]+\.\d{2})\s*\*\*/.exec(seg), olds = [...seg.matchAll(/^\s*\S?\s+([\d,]+\.\d{2})\s*$/gm)].map((x) => n2(x[1]));
    if (!now) return;
    const nv = n2(now[1]), was = olds.find((v) => v > nv) || null;
    out.set(h.url, { title: h.title, url: h.url, now: nv, was, img: h.img });
  });
  return [...out.values()];
}
// Text-format helpers for shops that print prices with the new dirham sign (shows up as a stray glyph) and no "AED".
const toks = (txt) => String(txt).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const isNum = (x) => /^[\d,]+(?:\.\d{1,2})?$/.test(x);
// MAGRABi listing (markdown): "[Brand Name  420.00  336.00 \-20.00%](product url)" then "![Shop … online.](image)"
function parseMagrabi(md) {
  const re = /\[([^\]\n]{4,200}?)\s+[^\d\s\]]?\s*([\d,]+\.\d{2})\s+[^\d\s\]]?\s*([\d,]+\.\d{2})\s+\\?-\d+(?:\.\d+)?%\]\((https:\/\/www\.magrabi\.com\/ae-en\/[^)\s?]+)[^)]*\)/g;
  const out = new Map(); let m;
  while ((m = re.exec(md))) {
    const was = n2(m[2]), now = n2(m[3]); if (!(now < was) || out.has(m[4])) continue;
    const after = md.slice(re.lastIndex, re.lastIndex + 900), im = /!\[Shop [^\]]*\]\((https:\/\/mcdn\.magrabi\.com\/[^)\s]+)\)/.exec(after);
    const lens = /excl\.?\s*lenses/i.test(after.slice(0, 200));
    out.set(m[4], { title: m[1].trim() + (lens ? ' (frame only)' : ''), url: m[4], now, was, img: im ? im[1].replace('w_128', 'w_500') : '' });
  }
  return [...out.values()];
}
// eyewa listing (markdown): "[\-20% ![Buy …](image) Buy 1 Get 1 Free! Code: B1G1](url)" "[NAME Brand](url)" "ê 359" "ê 449"
function parseEyewa(md) {
  const re = /\[\\?-\d+%\s*!\[[^\]]*\]\((https:\/\/cdn\.eyewacdn\.com\/[^)\s]+)\)\s*([^\]\n]*)\]\((https:\/\/eyewa\.com\/ae-en\/[^)\s?]+)[^)]*\)\s*\[([^\]\n]+)\]\([^)]*\)\s*\S{0,3}\s*([\d,]+(?:\.\d{1,2})?)\s*\S{0,3}\s*([\d,]+(?:\.\d{1,2})?)/g;
  const out = new Map(); let m;
  while ((m = re.exec(md))) {
    const now = n2(m[5]), was = n2(m[6]); if (!(now < was) || out.has(m[3])) continue;
    const promo = /buy 1 get 1/i.test(m[2]) ? m[2].trim().replace(/!\s*Code:\s*/i, ' · code ') : '';
    out.set(m[3], { title: m[4].trim(), url: m[3], now, was, img: m[1], promo });
  }
  return [...out.values()];
}
const PARSERS = { listing: { fmt: 'markdown', fn: parseListing }, sdg: { fmt: 'text', fn: parseSdgText }, danube: { fmt: 'markdown', fn: parseDanube }, life: { fmt: 'markdown', fn: parseLife }, jumbo: { fmt: 'markdown', fn: parseJumbo }, tmn: { fmt: 'markdown', fn: parseTmn }, crfbulk: { fmt: 'markdown', fn: parseCrfBulk }, tradeling: { fmt: 'markdown', fn: parseTradeling }, virgin: { fmt: 'markdown', fn: parseVirgin }, scs: { fmt: 'markdown', fn: parseScs }, magrabi: { fmt: 'markdown', fn: parseMagrabi }, eyewa: { fmt: 'markdown', fn: parseEyewa } };
const parserFor = (url) => (/sharafdg\.com/i.test(url) ? 'sdg' : /danubehome\.com/i.test(url) ? 'danube' : /lifepharmacy\.com/i.test(url) ? 'life' : /jumbo\.ae/i.test(url) ? 'jumbo' : /sharjahcoop\.ae/i.test(url) ? 'scs' : /virginmegastore\.ae/i.test(url) ? 'virgin' : /tradeling\.com/i.test(url) ? 'tradeling' : /throwmenot\.ae/i.test(url) ? 'tmn' : /carrefouruae\.com\/.*\/c\/bulk-buys/i.test(url) ? 'crfbulk' : 'listing');

// ---------- categories ----------
function catFor(title, def) {
  if (def === 'eye') return 'eye'; // eyewear shops: everything is eyewear
  const t0 = String(title).toLowerCase();
  const R = [
    ['elec', /\b(tv|television|oled|qled|soundbar|speaker|earbud|earphone|headphone|laptop|notebook|monitor|camera|smartwatch|watch gt|game console|gaming console|playstation|xbox|printer|router|power ?bank)\b/],
    ['mobile', /\b(smartphone|iphone|galaxy [asz]\d|tablet|ipad|pad x|mobile phone)\b/],
    ['appl', /\b(washer|washing machine|fridge|refrigerator|vacuum|air fryer|microwave|kettle|blender|iron\b|oven|dishwasher|air condition|heater|purifier|coffee machine|mixer)\b/],
    ['house', /\b(clean|detergent|toilet|tissue|softener|bleach|wipes|laundry|dishwash|harpic|dettol|persil|ariel|fairy|garbage bag)\b/],
    ['bev', /\b(juice|water|cola|pepsi|coffee|tea|teabags|drink|soda|milk)\b/],
    ['fresh', /\b(fruit|vegetable|apple|banana|tomato|onion|potato|lettuce|mushroom|lime|lemon|orange|grape|avocado|pumpkin|carrot|chicken|beef|mutton|lamb|fish|prawn|egg|cheese|yogh?urt|labneh|laban|cream|butter|bread|bakery|nugget|ice cream|dessert)\b/],
    ['beau', /\b(shampoo|soap|lotion|toothpaste|deodorant|perfume|razor|hair|skin|body wash|airwrap|makeup)\b/],
    ['baby', /\b(diaper|nappy|baby|pampers|huggies)\b/],
    ['home', /\b(cookware|frypan|pan|wok|dinner set|plate|bedsheet|pillow|towel|curtain|sofa|chair|table|lamp|pressure cooker|storage box)\b/],
    ['eye', /\b(eyeglass|eyewear|spectacle|optical frame|contact lens|reading glasses)\b/],
    ['fash', /\b(sunglass|shirt|dress|abaya|shoe|sneaker|handbag|jeans)\b/],
  ];
  if (def === 'mixed') { // a store-wide sale page: classify by title, electronics if nothing matches
    const X = [['kids', /\b(toys?|lego|ride-on|doll|puzzle|plush|kids)\b/], ['stat', /\b(book|novel|paperback|hardcover|stationery)\b/]];
    for (const [k, re] of [...R, ...X]) if (re.test(t0)) return k; return 'elec';
  }
  if (def === 'health' || def === 'beau') { for (const [k, re] of R) if ((k === 'beau' || k === 'baby') && re.test(t0)) return k; return def; }
  if (def === 'elec' || def === 'home') { for (const [k, re] of R) if ((k === 'elec' || k === 'mobile' || k === 'appl' || k === 'home' || k === 'fash') && re.test(t0)) return k; return def; }
  for (const [k, re] of R) if (re.test(t0)) return k;
  return CATKEYS.includes(def) ? def : 'groc';
}
const unitOf = (t0) => { const m = /(?<![\w.])(\d+\s*x\s*[\d.]+\s*(?:ml|g|kg|l|litres?|litre)|[\d.]+\s*(?:ml|g|kg|litres?|litre))(?![A-Za-z])/i.exec(t0); return m && !/^[\d.]+\s*G$/.test(m[1]) ? m[1] : ''; };
const brandOf = (t0) => { const w = String(t0).split(/\s+/); return (['Al', 'Pure', 'Maxwell', 'Altec'].includes(w[0]) && w[1] ? w[0] + ' ' + w[1] : w[0] || '').slice(0, 40); };
function hashId(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return 'a' + (h >>> 0).toString(36); }

// ---------- one source ----------
let writes = 0;
async function w(fn) { await fn(); writes++; if (writes % 20 === 0) await sleep(900); }
async function runSource(src) {
  const st = storeOf(src.storeId); if (!st) throw new Error('Its store is missing');
  if (!(await allowedByRobots(src.url))) throw Object.assign(new Error("The store's robots.txt does not allow reading this page"), { code: 'robots' });
  const P = PARSERS[src.parser] || PARSERS[parserFor(src.url)];
  const all = P.fn(await apifyGet(src.url, P.fmt, src.wait));
  if (!all.length) throw Object.assign(new Error('No products found. The page layout may have changed.'), { code: 'empty' });
  const items = all.filter((x) => (x.was && x.was > x.now) || x.pct > 0).slice(0, 120); // offers only: a reduced price or a % off shown by the store
  if (!items.length) throw Object.assign(new Error(`Read ${all.length} products, none on offer today.`), { code: 'empty' });
  const em = (st.emirates || EM).slice(), byUrl = new Map(), mine = S.offers.filter((o) => o.flyerId === src.id);
  for (const o of S.offers) if (o.url && o.storeId === src.storeId) byUrl.set(o.url, o);
  const seen = new Set(); let added = 0, changed = 0, drops = 0, gone = 0;
  const f = flyerOf(src.id), end = addDays(T, 3);
  for (const it of items) {
    const ex = it.url ? byUrl.get(it.url) : mine.find((o) => o.title.toLowerCase() === it.title.toLowerCase());
    if (ex) {
      seen.add(ex.id);
      const p = {};
      if (ex.now !== it.now || (ex.was || null) !== it.was) { p.now = it.now; p.was = it.was; changed++; if (ex.now && it.now < ex.now) { p.prev = ex.now; p.dropAt = T; drops++; } }
      if (it.img && ex.img !== it.img) p.img = it.img;
      if ((it.bb || '') !== (ex.bb || '')) p.bb = it.bb || '';
      if ((it.per || '') !== (ex.per || '')) p.per = it.per || '';
      if ((src.deal || '') !== (ex.deal || '')) p.deal = src.deal || '';
      if (!it.was && it.pct && ex.promo !== it.pct + '% OFF') p.promo = it.pct + '% OFF';
      if (!ex.auto) p.auto = true;
      if (ex.flyerId !== src.id) p.flyerId = src.id;
      if (ex.gone) { p.gone = false; p.start = T; }
      if (!ex.auto || ex.gone || (left(ex.end) ?? 0) < 2) p.end = end;
      if (Object.keys(p).length) await w(() => S.db.doc('offers/' + ex.id).update(p));
    } else {
      const id = hashId(src.id + '|' + (it.url || it.title)); seen.add(id); added++;
      await w(() => S.db.doc('offers/' + id).set({ flyerId: src.id, storeId: src.storeId, title: it.title, brand: brandOf(it.title), cat: catFor(it.title, src.cat), was: it.was, now: it.now, unit: unitOf(it.title), promo: it.was ? '' : it.pct ? it.pct + '% OFF' : '', deal: src.deal || '', bb: it.bb || '', per: it.per || '', start: T, end, emirates: em, campaign: src.campaign || '', url: it.url || '', img: it.img || '', auto: true, createdAt: Date.now() }));
    }
  }
  for (const o of mine) if (!seen.has(o.id) && !o.gone && (left(o.end) ?? -1) >= 0) { gone++; await w(() => S.db.doc('offers/' + o.id).update({ gone: true, end: addDays(T, -1) })); }
  const body = { storeId: st.id, storeName: st.name, title: src.title, sourceUrl: src.url, status: 'published', auto: true, seen: T, start: f?.start && f.auto ? f.start : T, end, count: items.length, campaign: src.campaign || '', emirates: em, pages: [], draft: [], publishedAt: f?.publishedAt || Date.now() };
  await w(() => (f ? S.db.doc('flyers/' + src.id).update(body) : S.db.doc('flyers/' + src.id).set(Object.assign(body, { featured: false, createdAt: Date.now() }))));
  return { found: items.length, added, changed, drops, gone };
}

// ---------- a full run ----------
const runOf = () => S.runs.find((r) => r.id === 'latest');
const collectDue = () => { const r = runOf(); return !r || r.day !== T; };
async function collectAll(why) {
  if (COL.running || !S.db || !COL.mcp) return;
  const r0 = runOf(); if (r0 && r0.lock && Date.now() - r0.lock < 10 * 60e3 && why === 'auto') return;
  COL.running = true; COL.log = []; COL.robots = {}; writes = 0; render();
  const srcs = S.sources.filter((s) => s.on !== false && safeUrl(s.url));
  try { await S.db.doc('runs/latest').set(Object.assign({}, r0 ? { at: r0.at || 0, day: r0.day || '', results: r0.results || [] } : { at: 0, day: '', results: [] }, { lock: Date.now() })); } catch (e) { COL.running = false; toast(dbErr(e), true); render(); return; }
  const results = [];
  for (const s of srcs) {
    COL.step = `Reading ${s.title} (${results.length + 1} of ${srcs.length})`; render();
    const row = { id: s.id, title: s.title, store: storeOf(s.storeId)?.name || '' };
    try { Object.assign(row, await runSource(s), { ok: true }); }
    catch (e) {
      row.ok = false; const c = e && e.code;
      row.err = c === 'server_not_connected' ? 'Apify is not connected. Add it in claude.ai Settings → Connectors.' : c === 'needs_reauth' ? 'Reconnect Apify in claude.ai Settings → Connectors.' : c === 'not_in_manifest' || c === 'approval_required' ? 'Apify use was not allowed for this page. Run again and choose Allow.' : c === 'tool_error' ? 'Apify could not read the page.' : String(e && e.message || 'Failed').slice(0, 160);
      if (['server_not_connected', 'needs_reauth', 'not_in_manifest', 'approval_required', 'not_granted', 'capability_disabled'].includes(c)) { results.push(row); break; }
    }
    results.push(row); COL.log = results.slice(); render();
  }
  const okN = results.filter((x) => x.ok).length;
  try { await S.db.doc('runs/latest').set({ at: Date.now(), day: okN ? T : (r0?.day || ''), why: why || 'manual', results, lock: 0 }); } catch (e) {}
  COL.running = false; COL.step = '';
  const sum = results.reduce((a, x) => ({ added: a.added + (x.added || 0), changed: a.changed + (x.changed || 0), drops: a.drops + (x.drops || 0) }), { added: 0, changed: 0, drops: 0 });
  toast(okN ? `Collected ${okN} of ${results.length} sources: ${sum.added} new, ${sum.changed} price changes, ${sum.drops} drops.` : 'Collection failed. See Sources for details.', !okN);
  render();
}
function maybeAutoCollect() { if (team() && COL.ok && S.ready && S.sources.length && collectDue() && !COL.running && !COL.tried) { COL.tried = true; collectAll('auto'); } }

// ---------- console: sources ----------
function cSources() {
  const r = runOf(), res = new Map(((COL.running ? COL.log : r?.results) || []).map((x) => [x.id, x]));
  const conn = COL.ok === null ? `<p class="note">Checking the Apify connection…</p>` : COL.ok ? '' : `<p class="flash bad">Apify is not available here. Open this page in Claude and add the Apify connector in claude.ai Settings → Connectors, then reload.</p>`;
  return `<div class="pagehead"><h1>Sources</h1><p class="sub">Store web pages the collector reads once a day through your Apify connection. It checks each site's robots.txt first, and never reads aggregator sites.</p></div>${connNote()}${conn}
  <section class="panel"><div class="colhead"><div><h2 style="margin:0">Daily collection</h2><p class="note">${r && r.at ? `Last run ${esc(new Date(r.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}${r.why === 'auto' ? ' (automatic)' : ''}. ` : 'Never run. '}${collectDue() ? 'Runs automatically the first time the team opens the console each day.' : 'Next automatic run tomorrow.'}</p>${COL.running ? `<p class="flash">${esc(COL.step || 'Starting…')}</p>` : ''}</div>
  <button class="pri" data-act="collect" ${COL.running || !COL.ok || !S.sources.length ? 'disabled' : ''}>${COL.running ? 'Collecting…' : 'Collect now'}</button></div></section>
  <section class="panel"><h2>${S.sources.length} sources</h2>${S.sources.length ? `<ul class="list">${S.sources.slice().sort((a, b) => String(a.storeId + a.title).localeCompare(b.storeId + b.title)).map((s) => { const x = res.get(s.id), u = safeUrl(s.url); return `<li class="row"><div class="grow"><h3>${esc(storeOf(s.storeId)?.name || s.storeId)}: ${esc(s.title)}</h3><div class="note">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(u.replace(/^https:\/\//, '').slice(0, 70))}</a>` : ''}</div>
    ${x ? (x.ok ? `<div class="note">${x.found} products · ${x.added} new · ${x.changed} price changes · ${x.drops} drops · ${x.gone} ended</div>` : `<div class="note" style="color:var(--red)">${esc(x.err || 'Failed')}</div>`) : ''}</div>
    <span class="badge ${s.on === false ? '' : 'ok'}">${s.on === false ? 'Paused' : 'On'}</span><button class="small" data-act="srcToggle" data-id="${esc(s.id)}">${s.on === false ? 'Resume' : 'Pause'}</button><button class="small" data-act="srcDel" data-id="${esc(s.id)}">Remove</button></li>`; }).join('')}</ul>` : `<p class="note">No sources yet. Add a store page below.</p>`}</section>
  <section class="panel"><h2>Add a source</h2><p class="note">Paste a category or offers page from a store's own website (LuLu and Carrefour listing pages, Sharaf DG offer pages). Each source shows in the app as one flyer.</p>
  <form id="srcForm" class="form"><label>Store<select id="srcStore" required><option value="">Choose…</option>${S.stores.filter((s) => !s.hidden).map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label>
  <label>Shown as<input id="srcTitle" required maxlength="80" placeholder="e.g. TV deals"></label>
  <label class="full">Page address<input id="srcUrl" type="url" required placeholder="https://"></label>
  <label>Default category<select id="srcCat">${CATKEYS.map((k) => `<option value="${k}">${esc(catEn(k))}</option>`).join('')}</select></label>
  <label>Campaign<select id="srcCamp"><option value="">None</option>${Object.entries(CAMPAIGNS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
  <div class="full"><button class="pri" type="submit">Add source</button></div></form></section>`;
}
async function srcSubmit() {
  const store = $('#srcStore').value, title = $('#srcTitle').value.trim(), url = $('#srcUrl').value.trim();
  if (!storeOf(store) || !title || !/^https:\/\//i.test(url)) { toast('Choose a store, a name and an https address.', true); return; }
  if (/d4donline|clicflyer|offers\.ae|uae\.offers/i.test(url)) { toast('Add the store\'s own website, not an aggregator.', true); return; }
  const id = slug(store + '-' + title).slice(0, 60) || 'src-' + uid();
  if (S.sources.some((s) => s.id === id)) { toast('A source with this name already exists for the store.', true); return; }
  await S.db.doc('sources/' + id).set({ storeId: store, title: title.slice(0, 80), url: url.slice(0, 500), cat: $('#srcCat').value, campaign: $('#srcCamp').value, parser: parserFor(url), on: true, createdAt: Date.now() });
  toast('Source added. Collect now to read it.');
}
async function colClick(a, b) {
  if (a === 'collect') { await collectAll('manual'); return true; }
  if (a === 'srcToggle') { const s = S.sources.find((x) => x.id === b.dataset.id); if (s) await S.db.doc('sources/' + s.id).update({ on: s.on === false }); return true; }
  if (a === 'srcDel') { const s = S.sources.find((x) => x.id === b.dataset.id); if (s) { await S.db.doc('sources/' + s.id).delete(); toast('Source removed. Its offers stay until they end.'); } return true; }
  return false;
}
async function initCollector(c) {
  try { COL.mcp = await c.use('mcp'); } catch (e) { COL.mcp = null; }
  if (!COL.mcp) { COL.ok = false; render(); return; }
  try { const l = await COL.mcp.listTools(APIFY); COL.ok = !!(l && l.servers || []).find((s) => s.server === APIFY && s.authStatus !== 'needs_reauth'); } catch (e) { COL.ok = false; }
  render(); maybeAutoCollect();
}
