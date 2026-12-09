// Best basket near me: price a list of everyday items at the stores near the shopper and find the cheapest
// single store and the cheapest split. Also the ready-made daily and weekly item lists.
// Only current offers are priced (we do not know regular shelf prices), so totals are a guide.

// [key, English, Arabic, include, exclude, amount to price for ({q, b}) or null, list]
const ITEMS = [
  ['milk', 'Milk', 'حليب', null, null, { q: 2, b: 'L' }, 'daily'],
  ['bread', 'Bread', 'خبز', /\bbread\b|\bloaf\b|khubz|\bbuns?\b|paratha|chapati/, /crumb|maker|knife|bin|toaster|stick|pudding/, null, 'daily'],
  ['eggs', 'Eggs', 'بيض', null, null, { q: 30, b: 'pc' }, 'daily'],
  ['laban', 'Laban & yoghurt', 'لبن وزبادي', /\blaban\b|yogh?urt|\bcurd\b|\blabneh\b/, /drink mix|maker|frozen|bar|coated|raisins|chocolate/, { q: 1, b: 'kg' }, 'daily'],
  ['tomatoes', 'Tomatoes', 'طماطم', /\btomato(es)?\b/, /paste|ketchup|sauce|puree|soup|dried|chips|seasoning|canned|peeled/, { q: 1, b: 'kg' }, 'daily'],
  ['onions', 'Onions', 'بصل', /\bonions?\b/, /powder|rings|fried|chips|soup|seasoning|flakes|spring|leaves|leek|green onion|chives/, { q: 1, b: 'kg' }, 'daily'],
  ['bananas', 'Bananas', 'موز', /\bbananas?\b/, /chips|bread|cake|flavou?r|milk|shake|dried/, { q: 1, b: 'kg' }, 'daily'],
  ['water', 'Drinking water', 'مياه شرب', null, null, { q: 6, b: 'L' }, 'daily'],
  ['tea', 'Tea', 'شاي', null, null, null, 'daily'],
  ['rice', 'Rice', 'أرز', null, null, { q: 5, b: 'kg' }, 'weekly'],
  ['oil', 'Cooking oil', 'زيت طبخ', null, null, { q: 3, b: 'L' }, 'weekly'],
  ['sugar', 'Sugar', 'سكر', null, null, { q: 2, b: 'kg' }, 'weekly'],
  ['flour', 'Flour & atta', 'طحين', null, null, { q: 5, b: 'kg' }, 'weekly'],
  ['chicken', 'Chicken', 'دجاج', null, null, { q: 2, b: 'kg' }, 'weekly'],
  ['lentils', 'Lentils & dal', 'عدس', /\blentils?\b|\bdal\b|\bdhal\b|\bmasoor\b|\bmoong\b|\btoor\b|\bchana\b/, /soup|chips|snack|noodle|rice|masoori|flour|besan|chana chor|roasted/, { q: 1, b: 'kg' }, 'weekly'],
  ['pasta', 'Pasta', 'معكرونة', /\bpasta\b|spaghetti|macaroni|penne|fusilli|vermicelli/, /sauce|maker|cooker|salad|ready|cup/, { q: 1, b: 'kg' }, 'weekly'],
  ['cheese', 'Cheese', 'جبن', /\bcheese\b/, /cake|biscuit|cracker|sauce|chips|puffs|flavou?r|snack|grater|knife|burger|pizza|cream cheese spread cookies|pufak|puffs?\b|corn|crispo|balls flavou?r|curls|nachos|popcorn/, null, 'weekly'],
  ['butter', 'Butter & ghee', 'زبدة وسمن', /\bbutter\b|\bghee\b/, /peanut|cookie|biscuit|popcorn|chicken|knife|dish|cocoa|shea|body|croissant|pastry|puff|cake|bun|naan|paratha|crackers?|bread|toast|rusk/, null, 'weekly'],
  ['potatoes', 'Potatoes', 'بطاطس', /\bpotato(es)?\b/, /chips|crisps|fries|wedges|starch|flakes|salad|smiles|mash mix/, { q: 1, b: 'kg' }, 'weekly'],
  ['apples', 'Apples', 'تفاح', /\bapples?\b/, /juice|cider|vinegar|watch|iphone|ipad|mac|airpods|pie|chips|flavou?r|sauce|pencil|tv/, { q: 1, b: 'kg' }, 'weekly'],
  ['dates', 'Dates', 'تمور', null, null, { q: 1, b: 'kg' }, 'weekly'],
  ['coffee', 'Coffee', 'قهوة', null, null, null, 'weekly'],
  ['detergent', 'Laundry detergent', 'منظف غسيل', null, null, null, 'weekly'],
  ['dishsoap', 'Dishwashing liquid', 'سائل غسيل الصحون', /dish ?wash|washing up liquid|dishwashing|fairy/, /machine|brush|rack|gloves|sponge/, null, 'weekly'],
  ['tissues', 'Tissues & toilet rolls', 'مناديل', null, null, null, 'weekly'],
  ['toothpaste', 'Toothpaste', 'معجون أسنان', /toothpaste|tooth paste/, /brush only|holder|travel case/, null, 'weekly'],
  ['shampoo', 'Shampoo', 'شامبو', /\bshampoo\b/, /carpet|car |pet|dog|cat|dry shampoo brush/, null, 'weekly'],
];
const itemName = (it) => (LANG === 'ar' ? it[2] : it[1]);
// Item matching: items that are also comparison staples reuse that staple's filters.
function itemOffers(it, pool) {
  const st = STAPLES.find((s) => s[0] === it[0]);
  if (st) return stapleOffers(st, pool);
  const food = !['dishsoap', 'toothpaste', 'shampoo'].includes(it[0]);
  return pool.filter((o) => { const s = String(o.title).toLowerCase(); return it[3].test(s) && !(it[4] && it[4].test(s)) && !(food && NOT_FOOD.test(s)) && !isRefurb(o); });
}
// Cost of covering the item with this offer: for a set amount (e.g. 5 kg rice) use the unit price, else the shelf price.
function itemCost(it, o) {
  const want = it[5], p = packOf(o);
  const same = p && want && (p.b === want.b || (it[0] === 'laban' && ((p.b === 'L' && want.b === 'kg') || (p.b === 'kg' && want.b === 'L')))); // laban/yoghurt: litres ≈ kilos
  if (same) return { cost: (o.now / p.q) * want.q, scaled: true };
  if (want) return null; // a set amount (e.g. 1 kg onions) needs a known pack size, or the price is not comparable
  return { cost: o.now, scaled: false };
}
const qtyTxt = (w) => (w.b === 'pc' ? `${w.q} ${t('cmp_pcs')}` : `${w.q} ${w.b}`);

function basketItems() {
  if (S.bk === 'mine') {
    return ME.list.filter((i) => !i.done).map((i) => {
      const txt = enText(String(i.text)).toLowerCase(); // everyday words (doodh, رز, gatas…) count as their English item
      const known = ITEMS.find((it) => { const st = STAPLES.find((s) => s[0] === it[0]); const inc = st ? st[3] : it[3]; return inc && inc.test(txt); });
      return known ? { it: known, label: i.text } : { text: i.text, label: i.text };
    });
  }
  const list = S.bk === 'weekly' ? ITEMS : ITEMS.filter((it) => it[6] === 'daily');
  return list.filter((it) => !(S.bkOff || []).includes(it[0])).map((it) => ({ it, label: itemName(it) }));
}
// Stores in scope, by how the shopper wants to buy: in store (a branch within the radius, or in the chosen emirate),
// online (stores that deliver there, using their online prices only), or both.
const bkMode = () => S.bkMode || (S.bkOnline ? 'both' : 'store');
function basketStores(pool) {
  const mode = bkMode(), ids = [...new Set(pool.map((o) => o.storeId))];
  // Wholesalers sell by the carton to businesses: their prices are not a household basket.
  return ids.map((id) => storeOf(id)).filter((st) => st && st.type !== 'wholesale').map((st) => {
    const near = inReach(st), nb = S.loc && hasShops(st) ? nearestBranch(st) : null, onl = sellsOnline(st) && deliversTo(st);
    const shop = near ? { st, km: nb ? nb.km : null, branch: nb ? nb.b : null, via: 'store' } : null, web = onl ? { st, online: true, via: 'online' } : null;
    if (mode === 'store') return shop;
    if (mode === 'online') return web;
    return shop || web;
  }).filter(Boolean);
}
function pickFor(entry, offers) {
  let best = null;
  for (const o of offers) {
    if (o.now == null) continue;
    const c = entry.it ? itemCost(entry.it, o) : { cost: o.now, scaled: false };
    if (!c) continue;
    if (!best || c.cost < best.cost) best = { o, ...c };
  }
  return best;
}
function computeBasket() {
  const pool = cmpPool(), items = basketItems(), stores = basketStores(pool);
  const inScope = new Set(stores.map((x) => x.st.id));
  const via = new Map(stores.map((x) => [x.st.id, x.via]));
  // Online, a store's flyer prices may not apply: use only the prices read from its website.
  const okFor = (o) => via.get(o.storeId) !== 'online' || chanOf(o) === 'online';
  const cands = items.map((e) => (e.it ? itemOffers(e.it, pool) : dealsForText(e.text)).filter((o) => inScope.has(o.storeId) && okFor(o)));
  const perStore = stores.map((x) => {
    const picks = items.map((e, i) => pickFor(e, cands[i].filter((o) => o.storeId === x.st.id)));
    const found = picks.filter(Boolean);
    return { ...x, picks, n: found.length, total: found.reduce((s, p) => s + p.cost, 0) };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.total - b.total || (a.km ?? 99) - (b.km ?? 99));
  const split = items.map((e, i) => pickFor(e, cands[i]));
  return { items, stores, perStore, split };
}

function vBasket() {
  const B = computeBasket(), m = B.items.length;
  const src = (k, l) => `<button type="button" class="tab" data-bk="${k}" aria-pressed="${(S.bk || 'daily') === k}">${esc(t(l))}</button>`;
  const chips = S.bk === 'mine' ? '' : `<div class="bkchips">${(S.bk === 'weekly' ? ITEMS : ITEMS.filter((it) => it[6] === 'daily')).map((it) => { const on = !(S.bkOff || []).includes(it[0]); return `<button type="button" class="bkchip${on ? ' on' : ''}" data-bkitem="${it[0]}" aria-pressed="${on}">${esc(itemName(it))}${it[5] ? ` <small>${esc(qtyTxt(it[5]))}</small>` : ''}</button>`; }).join('')}</div>`;
  const where = bkMode() === 'online' ? t('bm_online_note', { e: S.pf.em ? emName(S.pf.em) : t('all_uae') }) : S.loc ? t('bk_near', { r: S.bkR || 10, p: S.loc.area ? placeLabel() : t('bk_you') }) : t('bk_noloc', { e: S.pf.em || t('all_uae') });
  const row = (e, p) => `<li class="row"><div class="grow"><b>${esc(e.label)}</b>${p ? `<div class="note"><a ${cmpHref(p.o)}>${esc(p.o.title)}</a>${shelfTag(p.o)}${whereTag(p.o)}${p.scaled && e.it ? ` · ${esc(t('bk_scaled', { q: qtyTxt(e.it[5]), u: unitTxt(p.o) }))}` : ''}</div>` : `<div class="note">${esc(t('bk_notfound'))}</div>`}</div>${p ? `<b class="r">AED ${esc(money(Math.round(p.cost * 100) / 100))}</b>` : ''}</li>`;
  const storeCard = (x, i) => { const miss = B.items.filter((_, k) => !x.picks[k]).map((e) => e.label); return `<details class="cmpg bks"${i === 0 ? ' open' : ''}><summary><div class="grow"><b>${lname(x.st)}</b><div class="note">${x.via === 'online' ? `<span class="wh who">${esc(t('wh_deliv'))}</span> ${esc(delivTxt(x.st, x.total))} · ` : `<span class="wh whs">${esc(x.km != null ? t('wh_store_km', { k: kmTxt(x.km) }) : t('wh_store'))}</span> `}${esc(t('bk_found', { n: x.n, m }))}</div></div><span class="bktot">AED ${esc(money(Math.round(x.total * 100) / 100))}</span></summary><ul class="list">${B.items.map((e, k) => (x.picks[k] ? row(e, x.picks[k]) : '')).join('')}</ul>${miss.length ? `<p class="note bkmiss">${esc(t('bk_missing', { x: miss.join(', ') }))}</p>` : ''}</details>`; };
  const sp = B.split.filter(Boolean), spStores = [...new Set(sp.map((p) => p.o.storeId))];
  const body = !m ? `<div class="empty">${esc(t('bk_empty_mine'))} <a href="#list">${esc(t('mylist'))}</a></div>`
    : !B.perStore.length ? `<div class="empty">${esc(t('bk_none'))}</div>`
    : `<div class="bkcols"><section><h3 class="cmph3">${esc(t('bk_best1'))}</h3>${B.perStore.slice(0, 5).map(storeCard).join('')}</section>
      <section><h3 class="cmph3">${esc(t('bk_split'))}</h3><div class="cmpg bks"><div class="bksum"><span>${esc(t('bk_found', { n: sp.length, m }))} · ${esc(t('cmp_stores', { n: spStores.length }))}</span><span class="bktot">AED ${esc(money(Math.round(sp.reduce((s, p) => s + p.cost, 0) * 100) / 100))}</span></div><ul class="list">${B.items.map((e, k) => { const p = B.split[k]; return p ? row({ ...e, label: e.label + ' · ' + (storeOf(p.o.storeId)?.name || '') }, p) : ''; }).join('')}</ul>${B.items.some((_, k) => !B.split[k]) ? `<p class="note bkmiss">${esc(t('bk_missing_all', { x: B.items.filter((_, k) => !B.split[k]).map((e) => e.label).join(', ') }))}</p>` : ''}</div></section></div>`;
  return `<section class="sec bkwrap" id="basket"><div class="sech"><h2>${esc(t('bk_title'))}</h2></div><p class="sub">${esc(t('bk_sub'))}</p>
    <div class="bkbar"><div class="tabs2">${src('daily', 'bk_daily')}${src('weekly', 'bk_weekly')}${src('mine', 'bk_mine')}</div>
    <label class="bkr">${esc(t('bk_within'))} <select id="bkR">${[3, 5, 10, 20, 50].map((r) => `<option value="${r}" ${Number(S.bkR || 10) === r ? 'selected' : ''}>${r} km</option>`).join('')}</select></label>
    <div class="tabs2 bkmode" role="group" aria-label="${esc(t('bm_label'))}">${['store', 'online', 'both'].map((k) => `<button type="button" class="tab" data-bkmode="${k}" aria-pressed="${bkMode() === k}">${esc(t('bm_' + k))}</button>`).join('')}</div>
    ${S.bk !== 'mine' ? `<button type="button" class="small" data-bkadd>${esc(t('bk_add_list'))}</button>` : ''}</div>
    ${chips}<p class="note">${esc(where)} ${!S.loc ? `<button type="button" class="small" data-bknear>${esc(t('near_me'))}</button>` : ''}</p>
    ${body}<p class="note cmpdisc">${esc(t('bk_note'))} <a href="#terms">${esc(t('terms'))}</a></p></section>`;
}

// Ready-made lists for the My list page.
function quickLists() {
  return `<div class="panel"><h2>${esc(t('ql_title'))}</h2><p class="note">${esc(t('ql_sub'))}</p><div class="actions"><button class="small" data-qladd="daily">+ ${esc(t('bk_daily'))}</button><button class="small" data-qladd="weekly">+ ${esc(t('bk_weekly'))}</button></div><p style="margin-top:10px"><a class="btn small pri" href="#compare" data-bk="mine">${esc(t('bk_find'))}</a></p></div>`;
}
function addItemsToList(which) {
  const list = which === 'weekly' ? ITEMS : ITEMS.filter((it) => it[6] === 'daily');
  const have = new Set(ME.list.map((i) => String(i.text).toLowerCase()));
  const add = list.filter((it) => !have.has(itemName(it).toLowerCase())).map((it) => ({ id: uid(), text: itemName(it) + (it[5] ? ' ' + qtyTxt(it[5]) : ''), offerId: null, cat: ['detergent', 'dishsoap', 'tissues'].includes(it[0]) ? 'house' : ['toothpaste', 'shampoo'].includes(it[0]) ? 'beau' : 'groc', done: false }));
  if (add.length) setMe({ list: [...add, ...ME.list] });
  toast(t('bk_added', { n: add.length }));
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-bk],[data-bkitem],[data-bkadd],[data-bknear],[data-qladd],[data-bkmode]'); if (!b) return;
  if (b.dataset.bkmode) { e.preventDefault(); S.bkMode = b.dataset.bkmode; render(true); return; }
  if (b.dataset.bk) { S.bk = b.dataset.bk; if (b.tagName === 'A') { if (S.route.name !== 'compare') return; e.preventDefault(); } render(true); return; }
  e.preventDefault();
  if (b.dataset.bkitem) { const k = b.dataset.bkitem, off = new Set(S.bkOff || []); off.has(k) ? off.delete(k) : off.add(k); S.bkOff = [...off]; render(true); }
  else if (b.hasAttribute('data-bkadd')) { addItemsToList(S.bk === 'weekly' ? 'weekly' : 'daily'); }
  else if (b.hasAttribute('data-bknear')) { askLocation(); }
  else if (b.dataset.qladd) { addItemsToList(b.dataset.qladd); render(true); }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'bkR') { S.bkR = Number(e.target.value); render(true); }
  if (e.target.id === 'bkOnline') { S.bkOnline = e.target.checked; render(true); }
});
