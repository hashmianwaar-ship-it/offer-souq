// Search suggestions: as the shopper types, predict what they mean from what is on the page (stores, brands,
// products, categories, services, everyday staples, banks) and show which sections each one appears in.

const SG = { el: null, items: [], idx: -1, idxKey: '', terms: null };
const sgNorm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9؀-ۿ&+.' -]+/g, ' ').replace(/\s+/g, ' ').trim();
const SG_STOP = new Set(['the', 'and', 'for', 'with', 'pack', 'pcs', 'piece', 'pieces', 'free', 'new', 'off', 'per', 'each', 'buy', 'get', 'save', 'aed', 'from', 'only', 'set', 'size', 'assorted', 'offer', 'deal', 'value', 'x']);

// Product words and two-word phrases from live offers, with how often they appear (built once per data change).
function sgTerms() {
  const key = (typeof _liveKey !== 'undefined' ? _liveKey : '') + '|' + S.offers.length;
  if (SG.terms && SG.idxKey === key) return SG.terms;
  const uni = new Map(), bi = new Map();
  for (const o of liveOffers().concat(liveServiceOffers(), liveCardOffers())) {
    const w = sgNorm(o.title).split(' ').filter((x) => x.length >= 3 && !SG_STOP.has(x) && !/^\d/.test(x));
    const seen = new Set();
    w.forEach((x, i) => { if (!seen.has(x)) { seen.add(x); uni.set(x, (uni.get(x) || 0) + 1); } if (w[i + 1]) { const p = x + ' ' + w[i + 1]; if (!seen.has(p)) { seen.add(p); bi.set(p, (bi.get(p) || 0) + 1); } } });
  }
  SG.terms = { uni: [...uni].filter(([, n]) => n >= 2), bi: [...bi].filter(([, n]) => n >= 2) }; SG.idxKey = key;
  return SG.terms;
}

// Which sections a search would land in, with counts (what the results page will show).
function sgSegments(q, storeId) {
  const words = wordRes(q), ok = (o) => (storeId ? o.storeId === storeId : words.every((w) => w.test(hay(o) + ' ' + (o.card || '') + ' ' + (o.unit || ''))));
  const L = liveOffers().filter(ok), segs = [];
  const bb = L.filter((o) => o.bb).length, rf = L.filter((o) => isRefurb(o)).length, bk = L.filter((o) => !o.bb && !isRefurb(o) && isBulk(o)).length, dl = L.length - bb - rf - bk;
  if (dl) segs.push([t('sgs_deals'), dl, '#deals']); if (rf) segs.push([t('refurb'), rf, '#refurb']); if (bk) segs.push([t('sgs_bulk'), bk, '#bulk']); if (bb) segs.push([t('sgs_expiry'), bb, '#expiry']);
  const fl = liveFlyers().filter((f) => !f.card && !String(f.id).startsWith('svc-') && (storeId ? f.storeId === storeId : words.every((w) => w.test((storeOf(f.storeId)?.name || '') + ' ' + (f.title || ''))))).length;
  if (fl) segs.push([t('sgs_flyers'), fl, '#flyers']);
  const sv = liveServiceOffers().filter(ok).length; if (sv) segs.push([t('services'), sv, '#services']);
  const cd = liveCardOffers().filter(ok).length; if (cd) segs.push([t('card_offers'), cd, '#cards']);
  const cp = S.coupons.filter((c) => (!c.expires || left(c.expires) >= 0) && (storeId ? c.storeId === storeId : words.every((w) => w.test((storeOf(c.storeId)?.name || '') + ' ' + (c.title || ''))))).length;
  if (cp) segs.push([t('coupons_title'), cp, '#coupons']);
  return segs;
}

function sgBuild(raw) {
  const q = sgNorm(raw); if (q.length < 2) return [];
  const parts = q.split(' '), last = parts[parts.length - 1], head = parts.slice(0, -1).join(' ');
  const starts = (s) => { const n = sgNorm(s); return n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q)) || (head && n.includes(head) && n.split(' ').some((w) => w.startsWith(last))); };
  const out = [], have = new Set(), add = (it) => { const k = (it.q ? 'q' : it.kind) + '|' + sgNorm(it.label).replace(/-/g, ' '); if (!have.has(k)) { have.add(k); out.push(it); } };
  const cnt = new Map(); for (const o of liveOffers().concat(liveServiceOffers(), liveCardOffers())) cnt.set(o.storeId, (cnt.get(o.storeId) || 0) + 1);
  // Stores
  const srank = (s) => (sgNorm(s.name).startsWith(q) ? 300 : 0) + (String(s.id).startsWith('svc-') ? 0 : 200) + Math.min(cnt.get(s.id) || 0, 60) + Math.min((s.branches || []).length, 40);
  const sts = S.stores.filter((s) => !s.hidden && starts(s.name)).sort((a, b) => srank(b) - srank(a));
  sts.filter((s) => !String(s.id).startsWith('svc-')).slice(0, 4).concat(sts.filter((s) => String(s.id).startsWith('svc-')).slice(0, 2))
    .forEach((s) => add({ kind: 'store', label: s.name, href: '#store-' + s.id, store: s, rank: 1000 + srank(s) }));
  // Categories and service kinds
  CATKEYS.filter((k) => starts(catName(k))).forEach((k) => add({ kind: 'cat', label: catName(k), href: '#category-' + k, rank: 900 }));
  SVC_KEYS.filter((k) => starts(svcName(k))).forEach((k) => add({ kind: 'svc', label: svcName(k), href: '#svc-' + k, rank: 880 }));
  // Everyday staples (go to the comparison)
  if (typeof STAPLES !== 'undefined') STAPLES.filter((s) => starts(s[1]) || starts(s[2])).forEach((s) => add({ kind: 'staple', label: LANG === 'ar' ? s[2] : s[1], cst: s[0], href: '#compare', rank: 860 }));
  // Banks with card offers
  [...new Set(liveCardOffers().map((o) => o.card).filter(Boolean))].filter((b) => starts(b)).forEach((b) => add({ kind: 'bank', label: b, q: b, rank: 850 }));
  // Brands and product words/phrases (not the ones that just repeat a store already suggested)
  const storeWords = new Set(out.filter((it) => it.kind === 'store').flatMap((it) => [sgNorm(it.label), sgNorm(it.label).split(' ')[0]]));
  const addQ = (it) => { if (!storeWords.has(sgNorm(it.label))) add(it); };
  const br = new Map(); for (const o of liveOffers()) if (o.brand && o.brand.length >= 3 && !SG_STOP.has(sgNorm(o.brand))) br.set(o.brand, (br.get(o.brand) || 0) + 1);
  [...br].filter(([b]) => starts(b)).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([b, n]) => addQ({ kind: 'brand', label: b, q: b, rank: 500 + n }));
  const T = sgTerms();
  const phr = T.bi.filter(([p]) => p.startsWith(q) || (head ? p.startsWith(head + ' ' + last) : p.split(' ').some((w) => w.startsWith(q)))).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const uni = head ? [] : T.uni.filter(([w]) => w.startsWith(q)).sort((a, b) => b[1] - a[1]).slice(0, 4);
  uni.concat(phr).sort((a, b) => b[1] - a[1]).forEach(([p, n]) => addQ({ kind: 'term', label: p, q: p, rank: 300 + n }));
  return out.sort((a, b) => b.rank - a.rank).slice(0, 8).map((it) => ({ ...it, segs: it.kind === 'store' ? sgSegments('', it.store.id) : it.kind === 'cat' || it.kind === 'svc' || it.kind === 'staple' ? [] : sgSegments(it.q || it.label) }))
    .filter((it) => it.kind !== 'term' && it.kind !== 'brand' && it.kind !== 'bank' || it.segs.length);
}

const SG_ICON = { store: '🏬', cat: '🗂️', svc: '🛎️', staple: '⚖️', bank: '💳', brand: '🏷️', term: '🔎' };
function sgLabel(it) { return { store: t('sg_k_store'), cat: t('sg_k_cat'), svc: t('services'), staple: t('nav_compare'), bank: t('sg_k_bank'), brand: t('sg_k_brand'), term: '' }[it.kind]; }
function sgHi(label, q) { const i = label.toLowerCase().indexOf(q.toLowerCase().trim()); return i < 0 ? esc(label) : esc(label.slice(0, i)) + '<b>' + esc(label.slice(i, i + q.trim().length)) + '</b>' + esc(label.slice(i + q.trim().length)); }

function sgShow(raw) {
  const inp = document.getElementById('gq'); if (!inp) return;
  SG.items = sgBuild(raw); SG.idx = -1;
  if (!SG.el) { SG.el = document.createElement('div'); SG.el.className = 'sgbox'; SG.el.setAttribute('role', 'listbox'); SG.el.id = 'sgbox'; document.body.appendChild(SG.el); }
  if (!SG.items.length) { sgHide(); return; }
  const r = inp.closest('form').getBoundingClientRect();
  Object.assign(SG.el.style, { top: r.bottom + 6 + 'px', left: Math.max(8, r.left) + 'px', width: Math.min(r.width, innerWidth - 16) + 'px' });
  SG.el.innerHTML = SG.items.map((it, i) => `<button type="button" class="sgi" role="option" data-sg="${i}" id="sg-${i}"><span class="sgic" aria-hidden="true">${it.kind === 'store' ? mark(it.store) : SG_ICON[it.kind]}</span><span class="sgt"><span class="sgl">${sgHi(it.label, raw)}${sgLabel(it) ? ` <small>${esc(sgLabel(it))}</small>` : ''}</span>${it.segs.length ? `<span class="sgs">${it.segs.map(([n, c]) => `<span>${esc(n)} <i>${c}</i></span>`).join('')}</span>` : ''}</span></button>`).join('');
  SG.el.hidden = false; inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-controls', 'sgbox');
}
function sgHide() { if (SG.el) SG.el.hidden = true; SG.idx = -1; const inp = document.getElementById('gq'); if (inp) { inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); } }
function sgPick(i) {
  const it = SG.items[i]; if (!it) return; sgHide(); if (typeof anPick === 'function') anPick(it.kind, it.label);
  const inp = document.getElementById('gq');
  if (it.href) { if (it.cst) { S.cst = it.cst; S.cq = ''; } S.pf.q = ''; if (inp) inp.value = ''; if (location.hash === it.href) render(true); else location.hash = it.href.slice(1); return; }
  if (inp) inp.value = it.q; const f = document.getElementById('gsearch'); if (f) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}
document.addEventListener('input', (e) => { if (e.target.id !== 'gq') return; clearTimeout(SG.t); const v = e.target.value; SG.t = setTimeout(() => (v.trim().length >= 2 ? sgShow(v) : sgHide()), 120); });
document.addEventListener('focusin', (e) => { if (e.target.id === 'gq' && e.target.value.trim().length >= 2) sgShow(e.target.value); });
document.addEventListener('keydown', (e) => {
  if (e.target.id !== 'gq' || !SG.el || SG.el.hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = SG.items.length; SG.idx = e.key === 'ArrowDown' ? (SG.idx + 1 >= n ? -1 : SG.idx + 1) : (SG.idx - 1 < -1 ? n - 1 : SG.idx - 1);
    SG.el.querySelectorAll('.sgi').forEach((b, i) => b.classList.toggle('on', i === SG.idx)); e.target.setAttribute('aria-activedescendant', SG.idx >= 0 ? 'sg-' + SG.idx : ''); }
  else if (e.key === 'Enter' && SG.idx >= 0) { e.preventDefault(); sgPick(SG.idx); }
  else if (e.key === 'Escape') sgHide();
});
document.addEventListener('mousedown', (e) => { const b = e.target.closest('[data-sg]'); if (b) { e.preventDefault(); sgPick(Number(b.dataset.sg)); } else if (SG.el && !SG.el.hidden && !e.target.closest('#gsearch')) sgHide(); });
document.addEventListener('submit', (e) => { if (e.target.id === 'gsearch') { clearTimeout(SG.t); sgHide(); } }, true);  // a quick Enter must not let the pending suggestion box reopen over the results
addEventListener('resize', () => { if (SG.el && !SG.el.hidden) sgHide(); });
addEventListener('hashchange', sgHide);
