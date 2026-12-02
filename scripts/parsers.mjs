// Generated from the app's collect.js: robots.txt rules, page parsers, categories.
const CATKEYS = ['groc','fresh','bev','house','beau','baby','health','elec','mobile','appl','home','fash','kids','sports','pets','stat'];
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
    const imgs = [...before.matchAll(/\((https:\/\/[^)\s]+\.(?:jpe?g|png|webp))\)/gi)].map((m) => m[1]).filter((u) => !/\/(assets|static|_next)\//.test(u));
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
const PARSERS = { listing: { fmt: 'markdown', fn: parseListing }, sdg: { fmt: 'text', fn: parseSdgText } };
const parserFor = (url) => (/sharafdg\.com/i.test(url) ? 'sdg' : 'listing');

// ---------- categories ----------
function catFor(title, def) {
  const t0 = String(title).toLowerCase();
  const R = [
    ['elec', /\b(tv|television|oled|qled|soundbar|speaker|earbud|earphone|headphone|laptop|notebook|monitor|camera|smartwatch|watch gt|console|playstation|xbox|printer|router|power ?bank)\b/],
    ['mobile', /\b(smartphone|iphone|galaxy [asz]\d|tablet|ipad|pad x|mobile phone)\b/],
    ['appl', /\b(washer|washing machine|fridge|refrigerator|vacuum|air fryer|microwave|kettle|blender|iron\b|oven|dishwasher|air condition|heater|purifier|coffee machine|mixer)\b/],
    ['house', /\b(clean|detergent|toilet|tissue|softener|bleach|wipes|laundry|dishwash|harpic|dettol|persil|ariel|fairy|garbage bag)\b/],
    ['bev', /\b(juice|water|cola|pepsi|coffee|tea|teabags|drink|soda|milk)\b/],
    ['fresh', /\b(fruit|vegetable|apple|banana|tomato|onion|potato|lettuce|mushroom|lime|lemon|orange|grape|avocado|pumpkin|carrot|chicken|beef|mutton|lamb|fish|prawn|egg|cheese|yogh?urt|labneh|laban|cream|butter|bread|bakery|nugget|ice cream|dessert)\b/],
    ['beau', /\b(shampoo|soap|lotion|toothpaste|deodorant|perfume|razor|hair|skin|body wash|airwrap|makeup)\b/],
    ['baby', /\b(diaper|nappy|baby|pampers|huggies)\b/],
    ['home', /\b(cookware|frypan|pan|wok|dinner set|plate|bedsheet|pillow|towel|curtain|sofa|chair|table|lamp|pressure cooker|storage box)\b/],
    ['fash', /\b(sunglass|shirt|dress|abaya|shoe|sneaker|handbag|jeans)\b/],
  ];
  if (def === 'elec' || def === 'home') { for (const [k, re] of R) if ((k === 'elec' || k === 'mobile' || k === 'appl' || k === 'home' || k === 'fash') && re.test(t0)) return k; return def; }
  for (const [k, re] of R) if (re.test(t0)) return k;
  return CATKEYS.includes(def) ? def : 'groc';
}
const unitOf = (t0) => { const m = /(?<![\w.])(\d+\s*x\s*[\d.]+\s*(?:ml|g|kg|l|litres?|litre)|[\d.]+\s*(?:ml|g|kg|litres?|litre))(?![A-Za-z])/i.exec(t0); return m ? m[1] : ''; };
const brandOf = (t0) => { const w = String(t0).split(/\s+/); return (['Al', 'Pure', 'Maxwell', 'Altec'].includes(w[0]) && w[1] ? w[0] + ' ' + w[1] : w[0] || '').slice(0, 40); };
function hashId(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return 'a' + (h >>> 0).toString(36); }


export { robotsRules, robotsAllows, parseListing, parseSdgText, PARSERS, parserFor, catFor, unitOf, brandOf, hashId };
