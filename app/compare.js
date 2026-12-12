// Price comparison: everyday essentials by unit price, and the same product at different stores.
// Matching is automatic from offer titles and pack sizes, so results are a guide (see #terms).

const UNIT_RE = '(kg|kgs|g|gm|gms|gr|grams?|ml|l|ltrs?|litres?|liters?|lts?)';
function packOf(o) {
  if (o._pack !== undefined) return o._pack;
  let s = (String(o.title || '') + ' ' + String(o.unit || '')).toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  if (/diaper|nappies|\bpants\b|pull-?ups/.test(s)) s = s.replace(/\+?\d+\s*(?:[-–]\s*\d+\s*)?kgs?\s*\+?/g, ' ');  // a diaper size's weight range ('9-14kg', '16+kg') is not the pack
  const per = String(o.per || o.unit || '').toLowerCase();
  const conv = (n, u) => (/^(kg|kgs)$/.test(u) ? [n, 'kg'] : /^(g|gm|gms|gr|grams?)$/.test(u) ? [n / 1000, 'kg'] : /^ml$/.test(u) ? [n / 1000, 'L'] : [n, 'L']);
  let r = null, m, pk2;
  if ((m = new RegExp('(\\d+)\\s*[x×]\\s*(\\d+(?:\\.\\d+)?)\\s*' + UNIT_RE + '\\b').exec(s))) { const [q, b] = conv(+m[2], m[3]); r = { q: q * +m[1], b }; }
  else if ((m = new RegExp('(\\d+(?:\\.\\d+)?)\\s*' + UNIT_RE + '\\b(?:\\s*[x×]\\s*(\\d+))?').exec(s))) {
    const [q, b] = conv(+m[1], m[2]); let mult = m[3] ? +m[3] : 1;
    const pk = /pack of (\d+)|(\d+)\s*(?:pack|pcs pack)\b/.exec(s); if (!m[3] && pk) mult = +(pk[1] || pk[2]);
    else if (!m[3] && (pk2 = /^\s*,?\s*(\d+)\s*(?:pcs|pieces|pc)\b/.exec(s.slice(m.index + m[0].length)))) mult = +pk2[1];  // 'UHT Milk 1L 4pcs' is 4 L
    r = { q: q * mult, b };
  } else if ((m = /(\d+)\s*(pcs|pieces|piece|pc|eggs|rolls|count|ct|bags|diapers|nappies|sachets)\b/.exec(s))) {
    let q = +m[1]; const xm = /^\s*[x×]\s*(\d+)\b(?!\s*(?:ply|g|gm|kg|ml|l|ltr|sheets?)\b)/.exec(s.slice(m.index + m[0].length));  // '52 Count x 2' is 104
    const pk = /pack of (\d+)/.exec(s); if (xm) q *= +xm[1]; else if (pk && +pk[1] !== q) q *= +pk[1];
    r = { q, b: 'pc' };
  }
  else if (/per\s*(kg|kilo)/.test(per) || /per\s*kg/.test(s)) r = { q: 1, b: 'kg' };
  if (r && r.b !== 'pc' && (m = new RegExp('\\+\\s*(\\d+(?:\\.\\d+)?)\\s*' + UNIT_RE + '\\s*(?:free|extra)?\\b').exec(s))) { const [q, b] = conv(+m[1], m[2]); if (b === r.b) r.q += q; }  // '2 kg + 1 kg' bonus packs
  if (r && (!(r.q > 0) || r.q > 500)) r = null;
  o._pack = r; return r;
}
const unitPrice = (o) => { const p = packOf(o); return p && o.now != null ? o.now / p.q : null; };
const packTxt = (p) => (!p ? '' : p.b === 'pc' ? `${p.q} pcs` : p.b === 'kg' ? (p.q < 1 ? `${Math.round(p.q * 1000)} g` : `${+p.q.toFixed(2)} kg`) : p.q < 1 ? `${Math.round(p.q * 1000)} ml` : `${+p.q.toFixed(2)} L`);
const unitTxt = (o) => { const u = unitPrice(o), p = packOf(o); return u == null ? '' : `AED ${u < 1 ? u.toFixed(3) : u.toFixed(2)} / ${p.b === 'pc' ? t('cmp_pc') : p.b}`; };

const STAPLES = [
  ['rice', 'Rice', 'أرز', /\brice\b|basmati/, /cake|noodle|vinegar|cooker|flour|bran|paper|crisp|cracker|pudding|milk|wine|krispies|bowl|steamer|powder|fried rice|chinese style|ready to eat|microwave|cooked|curry|vegetable rice|barrel|dispenser|container|storage|flakes|insta\b/],
  ['oil', 'Cooking oil', 'زيت طبخ', /(sunflower|vegetable|corn|canola|cooking|olive|frying|palm)\s+oil/, /hair|baby|massage|body|skin|serum|essential|spray|spread|tuna|sardine|mackerel|\bin (vegetable|sunflower|olive|corn) oil|in oil/],
  ['sugar', 'Sugar', 'سكر', /\bsugar\b/, /free|candy|syrup|coated|no added|no sugar|protein|less|zero|scrub|wax|cookie|biscuit|cereal|date sugar/],
  ['milk', 'Milk', 'حليب', /\bmilk\b/, /bread|\bbuns?\b|rolls?\b|toast|loaf|rusk|chocolate|choco|powder|condensed|evaporated|rainbow|carnation|\bideal\b|catering|coconut|almond|oat|soy|cleanser|lotion|body|shake|biscuit|bath|formula|cookie|tea|coffee|bar|cereal|cake|cream|cheese|wafer|candy|dulce|cocoa|chips|flavou?r|banana|strawberry|\bdates?\b|juice|protein|shake|frother|dessert|yogh?urt|kefir|growing|optipro|toblerone|\btiny\b/],
  ['eggs', 'Eggs', 'بيض', /\beggs?\b/, /noodle|plant|chocolate|kinder|pasta|easter|toy|surprise|boiler|cooker|quail|mixer|fried rice|egg whites|poacher|plastic|holder/],
  ['chicken', 'Chicken', 'دجاج', /chicken/, /stock|cube|soup|noodle|sausage|nugget|frank|seasoning|masala|feed|flavou?r|spread|burger|popcorn|pet|cat|dog|strips|luncheon|mortadella|biryani|kabsa|sauce|chips|bites|shawarma|liver|gizzard|heart|skewer|tikka|marinated|mandi|\bfry\b|biriyani|charcoal|combo|broasted|kadai|\b65\b|hong kong|\bbun\b|grilled|machboos|schnitzel|fries|cooked|gravy|feet|curry|bones|mandhi|chill?y|felix|whiskas|friskies|purina|breaded|nacho|ice cream|sandwich|vindaloo|pizza|soft drink|\+\s*drink/],
  ['flour', 'Flour & atta', 'طحين', /\b(atta|flour|maida)\b/, /corn ?flour|tortilla|bread|cake mix|pancake/],
  ['tea', 'Tea', 'شاي', /\btea\b/, /towel|pot|light|cup|kettle|biscuit|tree|spoon|set|bag holder|infuser|ice tea|iced|\d\s*ml\b|buckwheat|herbal|chamomile|camomile|rooibos|hibiscus|sweet nights|carnitine|peppermint|anise|za.?a?tar|diet tea|slim|instant|premix|3\s*in\s*1|karak|\bchai\b/],
  ['coffee', 'Coffee', 'قهوة', /coffee/, /machine|maker|mug|table|grinder|cup|capsule holder|cream|mate|scrub|kettle|filter paper|biscuit|chocolate|canister|\bcans?\b|can drinks?|drink|latte|iced|\d\s*ml\b|mixer|\bpot\b|electric|percolator|dripper/],
  ['water', 'Drinking water', 'مياه شرب', /\bwater\b/, /rose|coconut|micellar|heater|gun|proof|filter|cleaner|purifier|resistant|melon|cress|water bottle|kettle|indicator|flosser|pump|dispenser|cooler|tank|spray|wipes|colou?r|paint|sports bottle|toilet|softener|bath|sparkling|perrier|pellegrino|borjomi|flavou?red|jug|crossbody|\bbag\b|glass|dishwasher|protection|biryani|\bset\b/],
  ['dates', 'Dates', 'تمور', /\bdates?\b/, /syrup|paste|bar|biscuit|ma.?a?moul|cake|update|milk|shake|pickle|rusk|juice|kefir|powder|premix|instant|choco/],
  ['detergent', 'Laundry detergent', 'منظف غسيل', /detergent|washing powder|laundry (liquid|powder|gel)|laundry detergent/, /dish|machine cleaner|softener/],
  ['diapers', 'Diapers', 'حفاضات', /diapers?|nappies|baby pants/, /bag|rash cream|cream|cake|changing|pail/],
  ['tissues', 'Tissues & toilet rolls', 'مناديل', /tissue|toilet roll|kitchen roll|kitchen towel/, /holder|dispenser|box cover/],
];

// Everyday shelf prices (prices.json): normal-price grocery items, used only here and in the best basket.
let _shelf = null, _shelfKey = '';
function shelfItems() {
  const P = window.SHELF_PRICES || { items: {} };
  const key = (P.updated || '') + ':' + S.stores.length + ':' + S.offers.length; if (_shelf && _shelfKey === key) return _shelf;
  const out = []; let i = 0;
  for (const [src, v] of Object.entries(P.items || {})) { const st = storeOf(v.storeId); if (!st || st.hidden) continue;
    for (const x of v.list || []) out.push({ id: 'p-' + src + '-' + (i++), storeId: v.storeId, title: x.t, now: x.now, was: null, unit: x.unit || '', url: x.url || '', cat: 'groc', emirates: st.emirates || [], shelf: true, end: '', promo: '' }); }
  for (const o of S.offers) if (o.shelf && isLive(o)) { const st = storeOf(o.storeId); if (st && !st.hidden) out.push(Object.assign({}, o, { shelf: true, emirates: o.emirates || st.emirates || [] })); } // shelf prices sent by stores themselves
  _shelfKey = key; return (_shelf = out);
}
// Offers link to their page; shelf prices link to the product on the store's own site.
const cmpHref = (o) => (o.shelf ? `href="${esc(safeUrl(o.url) || safeUrl(storeOf(o.storeId)?.online) || '#')}" target="_blank" rel="noopener nofollow"` : `href="#offer-${esc(o.id)}"`);
const shelfTag = (o) => (o.shelf ? ` <span class="note shelf">${esc(t('cmp_regular'))}</span>` : '');

// ---------- where a price applies: in a store near the shopper, or delivered from the store's website ----------
// Delivery terms are only what each store publishes (checked Dec 2026); where a store publishes none, the fee is shown at its checkout.
const DELIVERY = {
  carrefour: { free: 150, src: 'carrefouruae.com product pages' },
  choithrams: { em: ['Dubai', 'Abu Dhabi'], free: 100, freeEm: ['Dubai'], src: 'Choithrams Grocery Delivery app' },
  lulu: { src: 'luluhypermarket.com FAQ: the fee depends on the area and is shown in the cart' },
  kibsons: { src: 'kibsons.com' },
  sharjahcoop: { em: ['Sharjah', 'Ajman', 'Dubai', 'Fujairah', 'Ras Al Khaimah', 'Umm Al Quwain'], src: 'sharjahcoop.ae delivery areas; free-delivery conditions not published' },
};
const hasShops = (st) => (st?.branches || []).some((b) => b.lat != null);
// Sells online: a listed grocery delivery, a shop with no branches, or a non-grocery chain whose prices come from its own web shop.
const sellsOnline = (st) => !!st && (!!DELIVERY[st.id] || (!!st.online && (!hasShops(st) || st.cat !== 'groc')));
const deliversTo = (st) => { const d = DELIVERY[st?.id]; const em = S.pf.em; if (!em) return true; return d && d.em ? d.em.includes(em) : !(st.emirates || []).length || st.emirates.includes(em); };
// A price read from a printed flyer applies in store; one read from the store's website is its online price.
function chanOf(o) { const st = storeOf(o.storeId); if (!hasShops(st)) return 'online'; const f = o.flyerId && flyerOf(o.flyerId); return o.fromFlyer || (f && (f.pages || []).length) ? 'store' : 'online'; }
const kmOf = (o) => { const nb = S.loc && nearestBranch(storeOf(o.storeId)); return nb ? nb.km : null; };
const inReach = (st) => { if (!hasShops(st)) return false; if (S.loc) { const nb = nearestBranch(st); return !!nb && nb.km <= Number(S.bkR || 10); } return !S.pf.em || branchesIn(st, S.pf.em) > 0 || (st.emirates || []).includes(S.pf.em); };
function delivTxt(st, total) {
  const d = DELIVERY[st.id] || {};
  if (d.free && (!d.freeEm || !S.pf.em || d.freeEm.includes(S.pf.em))) return total != null && total < d.free ? t('dl_short', { a: money(Math.ceil((d.free - total) * 100) / 100), f: d.free }) : t('dl_free', { f: d.free });
  return t('dl_checkout');
}
// The small label on every compared price: in store (and how far), or online (and whether the store also has a branch near you).
function whereTag(o) {
  const st = storeOf(o.storeId), km = kmOf(o), c = chanOf(o);
  const txt = c === 'store' ? (km != null ? t('wh_store_km', { k: kmTxt(km) }) : t('wh_store')) : !hasShops(st) ? t('wh_online_only') : km != null ? t('wh_online_km', { k: kmTxt(km) }) : t('wh_online');
  return ` <span class="wh ${c === 'store' ? 'whs' : 'who'}">${esc(txt)}</span>`;
}
// For one product: the cheapest store within reach, and the cheapest that delivers.
// Packs of different sizes are compared by price per piece, kg or litre; otherwise by price.
const valOf = (o) => { const u = typeof unitPrice === 'function' ? unitPrice(o) : null; return u != null ? u : o.now; };
function nearOnline(rows) {
  const near = rows.filter((o) => inReach(storeOf(o.storeId))).sort((a, b) => valOf(a) - valOf(b) || (kmOf(a) ?? 1e9) - (kmOf(b) ?? 1e9))[0];
  const onl = rows.filter((o) => { const st = storeOf(o.storeId); return chanOf(o) === 'online' && sellsOnline(st) && deliversTo(st) && st.type !== 'wholesale'; }).sort((a, b) => valOf(a) - valOf(b))[0];
  return { near, onl };
}
function nearOnlineHtml(rows) {
  const { near, onl } = nearOnline(rows); if (!near && !onl) return '';
  const line = (cls, lab, o, extra) => `<div class="no ${cls}"><span class="nol">${esc(lab)}</span><b>${o ? `${esc(sname(storeOf(o.storeId)))} · AED ${esc(money(o.now))}` : esc(t('no_none'))}</b>${o && typeof unitPrice === 'function' && unitPrice(o) != null && rows.some((x) => x.now !== o.now && packOf(x) && packOf(o) && packOf(x).q !== packOf(o).q) ? `<span class="note">${esc(o.title)} · ${esc(unitTxt(o))}</span>` : ''}${o && extra ? `<span class="note">${esc(extra)}</span>` : ''}</div>`;
  const km = near && kmOf(near);
  return `<div class="nobox">${line('nonear', t('no_near'), near, near ? [km != null ? kmTxt(km) : '', chanOf(near) === 'online' ? t('no_webprice') : ''].filter(Boolean).join(' · ') : '')}${line('noonl', t('no_onl'), onl, onl ? delivTxt(storeOf(onl.storeId), null) : '')}</div>`;
}
const cmpSort = (rows) => (S.csort === 'near' && S.loc ? rows.slice().sort((a, b) => (kmOf(a) ?? 1e9) - (kmOf(b) ?? 1e9) || a.now - b.now) : rows);
function cmpPool() {
  const deals = filterOffers(liveOffers(), { em: S.pf.em }).filter((o) => o.now != null && o.now > 0 && !o.card);
  const have = new Set(deals.map((o) => o.storeId + '|' + String(o.title).toLowerCase()));
  return deals.concat(shelfItems().filter((o) => (!S.pf.em || o.emirates.includes(S.pf.em)) && !have.has(o.storeId + '|' + String(o.title).toLowerCase())));
}
const NOT_FOOD = /\bcats?\b|kitten|\bdogs?\b|puppy|\bpet\b|churu|reflex|bbq mix|tandoori mix|masala mix|shampoo|conditioner|soap|lotion|body wash|hair|serum|baby (rice|cereal|food)|hero baby|cerelac|protein bar|chocolate|lindt|lindor|piccoli|candy|biscuit|cookie|wafer|snack bar|ma.?amoul|coated|perfume|candle|toy/;
const COUNT_ONLY = new Set(['eggs', 'diapers', 'tissues']);
function stapleOffers(st, pool) {
  const [k, , , inc, exc] = st, food = !['detergent', 'diapers', 'tissues'].includes(k);
  return pool.filter((o) => { const s = String(o.title).toLowerCase(); return inc.test(s) && !exc.test(s) && !(food && NOT_FOOD.test(s)) && !isRefurb(o); })
    .map((o) => { if (COUNT_ONLY.has(k)) { const p = countOf(o); o._pack = k === 'tissues' && !/\brolls?\b/i.test(o.title) ? null : p; } return o; });
}
function countOf(o) {
  const s = String(o.title || '').toLowerCase(); let m, n = null;
  // The largest count wins: 'Omega 3 Eggs 15 pcs' is 15 eggs, not 3. A count with a unit (rolls, pcs) wins over a bare "400's",
  // which is often sheets per roll: 'Toilet Rolls 400's x 2 Ply, 10 Rolls' is 10 rolls.
  for (const re of [/(\d+)\s*(?:pcs|pieces|piece|pc|eggs|diapers|nappies|pants|rolls?|count|ct|boxes)\b/g, /(\d+)\s*(?:'s|’s|s)\b/g]) {
    for (const x of s.matchAll(re)) if (n == null || +x[1] > n) { n = +x[1]; m = x; }
    if (n != null) break;
  }
  const pk = /pack of (\d+)/.exec(s);
  if (n && pk && !new RegExp('pack of ' + n + '\\b').test(s.slice(0, m.index + 20))) n *= +pk[1];
  else if (!n && pk) n = +pk[1];
  else if (n && m) { const xm = /^\s*[x×]\s*(\d+)\b(?!\s*(?:ply|g|gm|kg|ml|l|ltr|sheets?)\b)/.exec(s.slice(m.index + m[0].length)); if (xm) n *= +xm[1]; }  // '52 Count x 2' is 104
  return n ? { q: n, b: 'pc' } : null;
}
let JAC = 0.6;
function cmpQueryOk(o) {
  const q = String(S.cq || '').toLowerCase().trim(); if (!q) return true;
  const s = (o.title + ' ' + (storeOf(o.storeId)?.name || '')).toLowerCase();
  return q.split(/\s+/).every((w) => s.includes(w));
}
// Same product at several stores: titles that share most words, with the same pack and storage size.
// Words that name a variant (scent, flavour, colour): two titles that each have a different one are different products.
const VARIANT = new Set('rose sandalwood lavender jasmine oud musk vanilla lemon lime garlic onion orange apple mango strawberry cherry berry blueberry raspberry peach banana pineapple coconut mint chocolate caramel honey cinnamon cardamom saffron original classic spicy hot mild sweet salted cheese tomato ocean citrus floral fresh black white blue red green pink grey gray silver purple yellow brown beige navy small medium large xl xxl jumbo mega giant'.split(' '));
const GROC_CATS = new Set(['groc', 'fresh', 'bev', 'house', 'baby']), BRAND_SKIP = new Set(['al', 'el', 'the']);
const SPECIAL = new Set('omega organic selenium vitamin b12 d3 lutein dha pasteurised pasteurized lactose lactofree diet zero light decaf sugarfree gluten keto protein kids junior cubes cube tempura gouda cheddar mozzarella edam halloumi uht patent milk proactiv baby'.split(' '));
let _grpKey = '', _grp = [];
function sameProductGroups(pool) {
  const key = _liveKey + '|' + (S.pf.em || '') + '|' + JAC + '|' + pool.length;
  if (key === _grpKey) return _grp;
  _grpKey = key; _grp = groupNow(pool); return _grp;
}
function groupNow(pool) {
  const items = pool.filter((o) => !o.bb).map((o) => ({ o, tk: new Set(tokens(o.title)), gb: (String(o.title).toLowerCase().match(/\d+\s*(gb|tb|inch|inches|in\b|"|-inch)/g) || []).map((x) => x.replace(/\s/g, '')).sort().join(','), p: packOf(o), c: packOf(o) ? null : (countOf(o)?.q || +(/(\d+)\s*sheets\b/i.exec(o.title)?.[1]) || null), as: /\bassorted\b/i.test(o.title), r: isRefurb(o), br: tokens(o.title).find((w) => !BRAND_SKIP.has(w)) || '', wash: /\b(semi-?automatic|automatic|front load|top load)\b/i.exec(o.title)?.[1]?.toLowerCase() || '', ll: /\b(uht|long[ -]life)\b/i.test(o.title), sh: +(/(\d{2,4})\s*(?:sheets?|ply|'s|s)\b/i.exec(o.title)?.[1]) || 0 })).filter((x) => x.tk.size >= 2);
  const par = items.map((_, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  const samePack = (a, b) => (!a.p && !b.p) || (a.p && b.p && a.p.b === b.p.b && Math.abs(a.p.q - b.p.q) <= a.p.q * 0.03);
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j]; if (a.o.storeId === b.o.storeId || a.r !== b.r || a.gb !== b.gb || !samePack(a, b)) continue;
    if (a.c && b.c && a.c !== b.c) continue;  // '5 x 140's' tissues are not '5 x 190 sheets'
    if (a.as !== b.as) continue;  // an assorted pack is not one named variant
    if (a.r && !a.gb) continue;  // refurbished device without its storage size: cannot tell models apart
    if ([...a.tk].some((w) => VARIANT.has(w) && !b.tk.has(w)) && [...b.tk].some((w) => VARIANT.has(w) && !a.tk.has(w))) continue;
    if ([...a.tk].some((w) => SPECIAL.has(w) && !b.tk.has(w)) || [...b.tk].some((w) => SPECIAL.has(w) && !a.tk.has(w))) continue;  // 'Omega 3 eggs' are not plain eggs
    if (a.wash !== b.wash) continue;  // automatic vs hand-wash detergent
    if (a.ll !== b.ll) continue;  // UHT / long-life milk is not fresh milk
    if (a.sh >= 40 && b.sh >= 40 && a.sh !== b.sh) continue;  // tissues: 170 sheets a box are not 200
    // Groceries and household goods: the brand (first word of the title) must be in both titles, so Saha eggs are not grouped with LuLu eggs.
    if (a.br && b.br && (GROC_CATS.has(a.o.cat) || GROC_CATS.has(b.o.cat) || a.o.shelf || b.o.shelf) && !(b.tk.has(a.br) && a.tk.has(b.br))) continue;
    let n = 0; for (const w of a.tk) if (b.tk.has(w)) n++;
    if (n / (a.tk.size + b.tk.size - n) >= JAC) par[find(i)] = find(j);
  }
  const g = new Map(); items.forEach((x, i) => { const k = find(i); if (!g.has(k)) g.set(k, []); g.get(k).push(x.o); });
  return [...g.values()].map((arr) => {
    const best = new Map(); for (const o of arr) if (!best.has(o.storeId) || o.now < best.get(o.storeId).now) best.set(o.storeId, o);
    const rows = [...best.values()].sort((a, b) => a.now - b.now);
    return { rows, min: rows[0]?.now, max: rows[rows.length - 1]?.now };
  }).filter((x) => x.rows.length >= 2 && x.max > x.min && x.max / x.min <= 3)
    .sort((a, b) => (b.max - b.min) / b.max - (a.max - a.min) / a.max);
}

function cmpTable(rows, unit) {
  const best = rows[0]; rows = cmpSort(rows);
  return `<div class="tbl"><table class="t cmpt"><thead><tr><th>${esc(t('cmp_store'))}</th><th>${esc(t('cmp_item'))}</th>${unit ? `<th>${esc(t('cmp_pack'))}</th>` : ''}<th class="r">${esc(t('cmp_price'))}</th>${unit ? `<th class="r">${esc(t('cmp_unit'))}</th>` : ''}</tr></thead><tbody>${rows.map((o) => `<tr${o === best ? ' class="best"' : ''}><td>${lname(storeOf(o.storeId))}${o === best ? ` <span class="bestb">${esc(t('cmp_cheapest'))}</span>` : ''}${whereTag(o)}</td><td><a ${cmpHref(o)}>${esc(o.title)}</a>${shelfTag(o)}${o.end ? `<div class="note">${esc(endsTxt(o.end))}</div>` : ''}</td>${unit ? `<td>${esc(packTxt(packOf(o)))}</td>` : ''}<td class="r"><b>AED ${esc(money(o.now))}</b>${pct(o) ? `<div class="note"><s>${esc(money(o.was))}</s></div>` : ''}</td>${unit ? `<td class="r">${esc(unitTxt(o))}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}

function stapleBest(st, pool) {
  const list = stapleOffers(st, pool).filter((o) => unitPrice(o) != null);
  const cnt = list.reduce((m, o) => ((m[packOf(o).b] = (m[packOf(o).b] || 0) + 1), m), {});
  const base = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0];
  return { list, top: list.filter((o) => packOf(o).b === base).sort((a, b) => unitPrice(a) - unitPrice(b))[0] };
}
function vCompare() {
  const pool = cmpPool();
  const sel = STAPLES.find((s) => s[0] === S.cst);
  const cards = STAPLES.map((st) => {
    const { list, top } = stapleBest(st, pool);
    return `<button type="button" class="cmpc${sel === st ? ' on' : ''}" data-cst="${st[0]}" aria-pressed="${sel === st}"><b>${esc(LANG === 'ar' ? st[2] : st[1])}</b>${top ? `<span>${esc(unitTxt(top))}</span><small>${esc(storeOf(top.storeId)?.name || '')} · ${esc(t('cmp_offers', { n: list.length }))}</small>` : `<small>${esc(t('cmp_soon'))}</small>`}</button>`;
  }).join('');
  return `<div class="pagehead"><h1>${esc(t('cmp_title'))}</h1><p class="sub">${esc(t('cmp_sub'))}</p></div>
  ${typeof vBasket === 'function' ? vBasket() : ''}
  <div class="cmpq"><input id="cmpq" type="search" autocomplete="off" placeholder="${esc(t('cmp_ph'))}" value="${esc(S.cq || '')}" aria-label="${esc(t('cmp_ph'))}"></div>
  <div class="cmpsort" role="group" aria-label="${esc(t('cs_label'))}"><span class="note">${esc(t('cs_label'))}</span><button type="button" class="tab" data-csort="price" aria-pressed="${S.csort !== 'near' || !S.loc}">${esc(t('cs_price'))}</button><button type="button" class="tab" data-csort="near" aria-pressed="${S.csort === 'near' && !!S.loc}">${esc(t('cs_near'))}</button></div>
  <section class="sec"><h2>${esc(t('cmp_staples'))}</h2><div class="cmpgrid">${cards}</div></section>
  <div id="cmpres">${cmpResults(pool)}</div>
  <p class="note cmpdisc">${esc(t('cmp_disc'))} <a href="#terms">${esc(t('terms'))}</a></p>`;
}

function cmpResults(pool) {
  pool = pool || cmpPool();
  const sel = STAPLES.find((s) => s[0] === S.cst);
  let out = '';
  if (sel) {
    const list = stapleOffers(sel, pool).filter(cmpQueryOk);
    const withU = list.filter((o) => unitPrice(o) != null), bases = [...new Set(withU.map((o) => packOf(o).b))];
    const parts = bases.map((b) => withU.filter((o) => packOf(o).b === b).sort((x, y) => unitPrice(x) - unitPrice(y)).slice(0, 40));
    const noU = list.filter((o) => unitPrice(o) == null).sort((a, b) => a.now - b.now).slice(0, 20);
    out += `<section class="sec"><div class="sech"><h2>${esc(LANG === 'ar' ? sel[2] : sel[1])}</h2><button class="small" data-cst="">${esc(t('cmp_clear'))}</button></div>${parts[0] ? nearOnlineHtml(parts[0]) : ''}${parts.map((r) => cmpTable(r, true)).join('')}${noU.length ? `<h3 class="cmph3">${esc(t('cmp_nosize'))}</h3>${cmpTable(noU, false)}` : ''}${!list.length ? `<div class="empty">${esc(t('cmp_none'))}</div>` : ''}</section>`;
  }
  const groups = sameProductGroups(pool).filter((g) => g.rows.some(cmpQueryOk));
  out += `<section class="sec"><h2>${esc(t('cmp_same'))}</h2>${groups.length ? `<div class="cmpgl">${groups.slice(0, 40).map((g) => { const c = g.rows[0], save = g.max - g.min; return `<details class="cmpg"><summary><div class="grow"><b>${esc(c.title)}</b><div class="note">${esc(t('cmp_stores', { n: g.rows.length }))} · ${esc(t('cmp_best', { p: 'AED ' + money(c.now), s: storeOf(c.storeId)?.name || '' }))}</div></div><span class="cmpsave">${esc(t('cmp_save', { a: money(save), p: Math.round((save / g.max) * 100) }))}</span></summary>${nearOnlineHtml(g.rows)}${cmpTable(g.rows, !!packOf(c))}</details>`; }).join('')}</div>` : `<div class="empty">${esc(t('cmp_none'))}</div>`}</section>`;
  return out;
}

// Home page strip: cheapest essentials by unit price.
function compareStrip() {
  const pool = cmpPool(), cards = [];
  for (const st of STAPLES) {
    const { list, top } = stapleBest(st, pool); if (list.length < 2 || !top) continue;
    cards.push(`<a class="cmpc" href="#compare" data-cst="${st[0]}"><b>${esc(LANG === 'ar' ? st[2] : st[1])}</b><span>${esc(unitTxt(top))}</span><small>${esc(storeOf(top.storeId)?.name || '')}</small></a>`);
    if (cards.length >= 8) break;
  }
  return cards.length ? `<section class="sec"><div class="sech"><h2>${esc(t('cmp_home'))}</h2><a class="more" href="#compare">${esc(t('see_all'))}</a></div><div class="cmpgrid">${cards.join('')}</div></section>` : '';
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cst]'); if (!b) return;
  S.cst = b.dataset.cst === S.cst ? '' : b.dataset.cst;
  if (b.tagName === 'A') { if (S.route.name === 'compare') { e.preventDefault(); render(true); } return; }
  e.preventDefault(); render(true);
  if (S.cst) setTimeout(() => { const r = document.getElementById('cmpres'); if (r && r.scrollIntoView) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
});
document.addEventListener('click', (e) => { const a = e.target.closest('[data-cq]'); if (a) { S.cq = a.dataset.cq; S.cst = ''; } });
document.addEventListener('input', (e) => {
  if (e.target.id !== 'cmpq') return;
  S.cq = e.target.value; clearTimeout(S._cqT);
  S._cqT = setTimeout(() => { const r = document.getElementById('cmpres'); if (r) r.innerHTML = cmpResults(); }, 200);
});

document.addEventListener('click', (e) => { const b = e.target.closest('[data-csort]'); if (!b) return; e.preventDefault(); S.csort = b.dataset.csort; if (S.csort === 'near' && !S.loc) askLocation(); render(true); });
