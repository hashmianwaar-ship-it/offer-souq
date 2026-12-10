// Offer Souq pilot: shopper app (views and their events) and the page shell.

// ---------- shell ----------
// Data arrives in many small pieces at start-up; drawing the page once per animation frame instead of once per piece
// keeps phones responsive (a full draw of ~2,700 offers is costly on a slow phone).
let RS = 0, RSF = false;
function renderSoon(force) { RSF = RSF || !!force; clearTimeout(RS); RS = setTimeout(() => { const f = RSF; RS = 0; RSF = false; render(f); }, S.ready ? 30 : 120); }
function render(force) {
  const a = document.activeElement;
  if (!force && a && $('#view').contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'file' && a.type !== 'range') { S.pending = true; return; }
  S.pending = false;
  const con = isConsole(), cur = S.route.name;
  document.documentElement.lang = con ? 'en' : LANG;
  document.documentElement.dir = !con && RTL.includes(LANG) ? 'rtl' : 'ltr';
  $('#head').className = 'head' + (con ? ' team' : '');
  $('#brand').innerHTML = `<svg aria-hidden="true"><use href="#logo"/></svg>Offer Souq${con ? ' <span>console</span>' : ''}`;
  $('#brand').setAttribute('href', con ? '#c-today' : '#home');
  const L = (h, l, on, cls = '') => `<a href="#${h}"${on ? ' aria-current="page"' : ''}${cls ? ` class="${cls}"` : ''}>${l}</a>`;
  if (con) {
    const nr = S.flyers.filter((f) => flyerState(f) === 'review').length, or = S.reports.filter((r) => !r.resolved).length, sw = S.submissions.reduce((n, x) => n + (x.flyers || []).filter((f) => f.status === 'submitted').length, 0);
    $('#nav').innerHTML = L('c-today', 'Today', cur === 'c-today') + L('c-flyers', 'Flyers' + (nr ? ` <b>${nr}</b>` : ''), cur === 'c-flyers' || cur === 'c-flyer') + L('c-stores', 'Stores', cur === 'c-stores' || cur === 'c-store') + L('c-coupons', 'Coupons & events', cur === 'c-coupons' || cur === 'c-events') + L('c-reports', 'Reports' + (or ? ` <b>${or}</b>` : ''), cur === 'c-reports') + L('c-sources', 'Sources' + (COL.running ? ' <b>…</b>' : ''), cur === 'c-sources') + L('c-subs', 'Store uploads' + (sw ? ` <b>${sw}</b>` : ''), cur === 'c-subs') + L('home', 'Shopper app', false, 'alt');
    $('#tools').innerHTML = '';
  } else {
    const ln = ME.list.filter((i) => !i.done).length, un = unread();
    const IC = { home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', compare: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', stores: '<path d="M4 9l1.5-5h13L20 9M4 9h16M4 9v11h16V9M9 20v-6h6v6"/>', list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>' };
    const NI = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
    const onHome = ['home', 'trending', 'new', 'emirate', 'campaign'].includes(cur), onStores = cur === 'stores' || cur === 'store' || cur === 'near';
    $('#nav').innerHTML = L('home', NI('home') + esc(t('home')), onHome) + L('compare', NI('compare') + esc(t('nav_compare')), cur === 'compare') + L('stores', NI('stores') + esc(t('stores')), onStores) + L('list', NI('list') + esc(t('mylist')) + (ln ? ` <b>${ln}</b>` : ''), cur === 'list')
      + `<span class="navsep" aria-hidden="true"></span>` + L('flyers', t('flyers'), cur === 'flyers' || cur === 'fly', 'tsec') + L('deals', t('nav_deals'), SEG_OF[cur] === 'deals' || cur === 'offer', 'tsec') + L('services', t('services'), SEG_OF[cur] === 'services', 'tsec') + L('coupons', t('coupons'), cur === 'coupons' || cur === 'events', 'tsec') + (team() ? L('c-today', t('team'), false, 'alt') : '');
    $('#cityw').innerHTML = `<label class="cityp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="9" r="2.5" fill="currentColor"/></svg><select id="city" aria-label="${esc(t('my_emirate'))}"><option value="">${esc(t('all_uae'))}</option>${EM.map((e) => `<option value="${esc(e)}" ${S.pf.em === e ? 'selected' : ''}>${esc(emName(e))}</option>`).join('')}</select>${S.pf.em && (window.AREAS[S.pf.em] || []).length ? `<select id="area" class="areas" aria-label="${esc(t('area_pick'))}"><option value="">${esc(t('area_all', { e: S.pf.em }))}</option>${[...window.AREAS[S.pf.em]].sort((a, b) => areaLabel(a).localeCompare(areaLabel(b))).map((a) => `<option value="${esc(a[0])}" ${areaOf() === a[0] ? 'selected' : ''}>${esc(areaLabel(a))}</option>`).join('')}</select>` : ''}</label><button type="button" class="nearb${S.loc && !S.loc.area ? ' on' : ''}" id="nearbtn" aria-pressed="${!!(S.loc && !S.loc.area)}" aria-label="${esc(t(S.loc && !S.loc.area ? 'near_off' : 'near_me'))}" title="${esc(t(S.loc && !S.loc.area ? 'near_off' : 'near_me'))}"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><circle cx="12" cy="12" r="3.5" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3" stroke="currentColor" stroke-width="2"/></svg><span>${esc(t('near_me'))}</span></button>`;
    const gq = $('#gq'); if (gq && document.activeElement !== gq) { gq.value = S.pf.q; gq.placeholder = t('search_ph'); }
    const sug = [...new Set(liveOffers().flatMap((o) => [o.title, o.brand, storeOf(o.storeId)?.name]).filter(Boolean))].slice(0, 300);
    if ($('#sugg').childElementCount !== sug.length) $('#sugg').innerHTML = sug.map((x) => `<option value="${esc(x)}">`).join('');
    $('#gbtn').textContent = t('search');
    const B = (h, ic, l, on) => `<a href="#${h}"${on ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic}</svg><span>${esc(l)}</span></a>`;
    $('#bnav').innerHTML = B('home', IC.home, t('home'), onHome) + B('compare', IC.compare, t('nav_compare'), cur === 'compare') + B('stores', IC.stores, t('stores'), onStores)
      + B('list', IC.list, t('mylist') + (ln ? ` (${ln})` : ''), cur === 'list')
      + B('more', IC.more, t('more'), ['more', 'cards', 'services', 'svc', 'coupons', 'events', 'credits', 'terms', 'flyers', 'fly', 'deals', 'refurb', 'bulk', 'expiry', 'category', 'offer', 'inbox', 'fuel', 'auto', 'style', 'gold', 'money', 'dsf'].includes(cur));
    const act = $('#nav [aria-current=page]'); if (act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('#tools').innerHTML = `<a class="bell" href="#inbox" aria-label="${esc(t('inbox'))}${un ? ` (${un})` : ''}"${cur === 'inbox' ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zm-2 15a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>${un ? `<b>${un}</b>` : ''}</a>
      <a class="mylp" href="#list"${cur === 'list' ? ' aria-current="page"' : ''}>${esc(t('mylist'))}${ln ? ` · ${ln}` : ''}</a><select id="lang" aria-label="${esc(t('language'))}">${LANGS.map(([k, n]) => `<option value="${k}" ${k === LANG ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  }
  $('.foot').style.display = con ? 'none' : '';
  { let fb = $('#fbbtn'); if (!fb) { fb = document.createElement('a'); fb.id = 'fbbtn'; fb.className = 'fbbtn'; fb.href = '#report'; fb.setAttribute('data-fb', ''); document.body.appendChild(fb); }
    fb.innerHTML = `<span aria-hidden="true">💬</span><span class="fbl"> ${esc(t('fb_btn'))}</span>`; fb.setAttribute('aria-label', t('fb_btn')); fb.title = t('fb_btn'); fb.style.display = con || cur === 'report' ? 'none' : ''; }
  document.body.classList.toggle('con', con);
  $('#foottext').innerHTML = `${esc(t('footer'))} <a href="#partner">${esc(t('p_footer'))}</a> · <a href="#credits">${esc(t('credits'))}</a> · <a href="#terms">${esc(t('terms'))}</a> · <a href="#report">${esc(t('rp_link'))}</a><div class="fdisc">${esc(t('disc_short'))} © 2026 Offer Souq. ${esc(t('rights'))}</div>`;
  if (con && S.ready && !team()) { $('#view').innerHTML = `<div class="pagehead"><h1>The console is for the content team</h1><p class="sub">Ask the owner for Contributor or Editor access.</p><p><a class="btn" href="#home">Back to offers</a></p></div>`; return; }
  const V = {
    home: vHome, refurb: vRefurb, cards: vCards, services: vServices, svc: vSvc, near: vNear, more: vMore, credits: vCredits, terms: vTerms, report: vReport, fuel: vFuel, auto: vAuto, style: vStyle, gold: vGold, money: vMoney, dsf: vDsf, compare: vCompare, deals: vDeals, bulk: vBulk, expiry: vExpiry, trending: vTrending, new: vNew, flyers: vFlyers, fly: vFly, stores: vStores, store: vStore, emirate: vEmirate, category: vCategory, campaign: vCampaign, offer: vOffer,
    coupons: vCoupons, events: vEvents, list: vList, wallet: vHome, inbox: vInbox, partner: vPartner,
    'c-today': cToday, 'c-flyers': cFlyers, 'c-flyer': cFlyer, 'c-stores': cStores, 'c-store': cEditStore, 'c-reports': cReports, 'c-coupons': cCoupons, 'c-events': cEvents, 'c-sources': cSources, 'c-subs': cSubs,
  }[cur] || vHome;
  $('#view').innerHTML = (SEG_OF[cur] ? segTabs(cur) : '') + V();
  document.body.classList.toggle('starting', !con && cur === 'home' && !S.pf.q && needStart());
  if (cur === 'c-flyers' || cur === 'c-flyer') paintThumbs();
}
$('#view').addEventListener('focusout', () => { setTimeout(() => { if (S.pending) render(); }, 200); });

// ---------- building blocks ----------
// Sub-sections share one top tab: Deals (all, refurbished, bulk, near expiry) and Services (services, card offers).
const SEGS = { deals: [['deals', 'seg_all'], ['refurb', 'refurb'], ['bulk', 'bulk_deals'], ['expiry', 'near_expiry']], services: [['services', 'seg_svc'], ['cards', 'card_offers']] };
const SEG_OF = { deals: 'deals', category: 'deals', refurb: 'deals', bulk: 'deals', expiry: 'deals', services: 'services', svc: 'services', cards: 'services' };
function segTabs(cur) {
  const g = SEG_OF[cur], here = cur === 'category' ? 'deals' : cur === 'svc' ? 'services' : cur;
  return `<nav class="segs" aria-label="${esc(t(g === 'deals' ? 'deals' : 'services'))}">${SEGS[g].map(([r, k]) => `<a href="#${r}"${r === here ? ' aria-current="page"' : ''}>${esc(t(k))}</a>`).join('')}</nav>`;
}
// Product photos and flyer pages belong to the stores: show them only for stores that granted permission.
// DEMO_MEDIA (demo period, while store approvals are being collected): show every store's own product photos and flyers.
// Set to false to go back to showing them only for stores with perm 'granted'.
const DEMO_MEDIA = true;
const canShow = (st) => !!st && st.perm !== 'refused' && (st.perm === 'granted' || DEMO_MEDIA);
// Photo shown over the drawing, best first: the store's own photo (only with the store's permission),
// then the exact product from Open Food Facts, then a freely licensed photo of that item type. The drawing stays underneath if a photo fails.
function photoOf(o, st) {
  const u = canShow(st) && safeUrl(o.img); if (u) return { src: u, kind: 'store' };
  const f = o.ofi && safeUrl(o.ofi.img); if (f) return { src: f, kind: 'off' };
  const k = window.photoKey ? window.photoKey(o) : '', c = k && (window.KIND_PHOTOS || {})[k];
  return c ? { src: kindSrc(k), kind: 'gen', key: k, c } : null;
}
// If the provider's own photo fails to load, fall back to the freely licensed photo of that kind of item or place.
const photo = (o, st) => {
  const p = photoOf(o, st); if (!p) return '';
  const k = p.kind !== 'gen' && window.photoKey ? window.photoKey(o) : '', fb = k && (window.KIND_PHOTOS || {})[k] ? kindSrc(k) : '';
  const err = fb ? `if(this.dataset.fb){this.src=this.dataset.fb;this.dataset.fb='';this.className='pimg gen'}else this.remove()` : 'this.remove()';
  return `<img class="pimg ${p.kind}" alt="" src="${esc(p.src)}"${fb ? ` data-fb="${esc(fb)}"` : ''} loading="lazy" referrerpolicy="no-referrer" onerror="${err}">`;
};
// Mix providers so one business doesn't fill the first rows.
function interleave(list) { const by = new Map(); for (const o of list) { if (!by.has(o.storeId)) by.set(o.storeId, []); by.get(o.storeId).push(o); } const qs = [...by.values()], out = []; while (qs.some((q) => q.length)) for (const q of qs) if (q.length) out.push(q.shift()); return out; }
function photoCredit(o, st) {
  const p = photoOf(o, st); if (!p) return '';
  if (p.kind === 'store') return `<p class="note pcred">${esc(t('photo_store', { s: st?.name || '' }))}${safeUrl(o.url) ? ` <a href="${esc(safeUrl(o.url))}" target="_blank" rel="noopener nofollow">${esc(t('view_product'))} ↗</a>` : ''}</p>`;
  if (p.kind === 'off') return `<p class="note pcred">${esc(t('photo_off'))} <a href="https://world.openfoodfacts.org/product/${encodeURIComponent(o.ofi.code || '')}" target="_blank" rel="noopener">Open Food Facts</a> · CC BY-SA 3.0</p>`;
  return `<p class="note pcred">${esc(t('photo_gen'))} <a href="${esc(safeUrl(p.c.p) || '#')}" target="_blank" rel="noopener">${esc(p.c.t)}</a> · ${esc(p.c.a)} · ${esc(p.c.l)} · <a href="#credits">${esc(t('credits'))}</a></p>`;
}
// ---------- services ----------
const svcKind = (o) => { const k = o.svc === 'hotel' ? 'travel' : o.svc; return k && SVC_KEYS.includes(k) ? k : storeOf(o.storeId)?.type; };
const svcName = (k) => t('svc_' + k);
function svcNearbyHint() {
  return S.loc ? '' : `<p class="note">${esc(t('svc_hint'))} <button class="ghost" data-act="nearme">${esc(t('near_me'))}</button></p>`;
}
function svcEms() { if (S.pf.em) return [S.pf.em]; if (S.loc) { let best = null; for (const st of S.stores) for (const b of st.branches || []) if (b.lat != null) { const km = kmBetween(S.loc, b); if (!best || km < best.km) best = { km, em: b.emirate }; } const em = best ? best.em : 'Dubai'; const nb = { Dubai: ['Sharjah'], Sharjah: ['Dubai', 'Ajman'], Ajman: ['Sharjah', 'Umm Al Quwain'], 'Umm Al Quwain': ['Ajman', 'Ras Al Khaimah'] }; return [em, ...(nb[em] || [])]; } return []; }
function svcList(cat, limit) {
  const ems = svcEms(); loadSvcDir(ems);
  let rows = svcRows(cat).filter((r) => ems.includes(r.emirate));
  if (S.loc) rows = rows.map((r) => Object.assign(r, { km: kmBetween(S.loc, r) })).sort((a, b) => a.km - b.km);
  else rows.sort((a, b) => String(a.area).localeCompare(String(b.area)) || a.name.localeCompare(b.name));
  return rows.slice(0, limit);
}
function svcRow(r) {
  const claim = window.__STATIC ? '' : `<a class="btn small" href="#partner" data-act="claim" data-n="${esc(r.name)}" data-c="${esc(r.cat)}" data-e="${esc(r.emirate)}">${esc(t('svc_claim'))}</a>`;
  return `<li class="row"><span class="mono" style="--k:${(SVC.find((x) => x[0] === r.cat) || [])[2] || '#64748b'}">${(SVC.find((x) => x[0] === r.cat) || [])[1] || ''}</span><div class="grow"><b>${esc(r.name)}</b>${r.km != null ? ` <span class="kmb">${esc(kmTxt(r.km))}</span>` : ''}<div class="note">${esc([svcName(r.cat), r.area, r.emirate].filter(Boolean).join(' · '))}</div></div><div class="actions"><a class="btn small" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.lat + ',' + r.lng)}">${esc(t('directions'))} ↗</a>${claim}</div></li>`;
}
function svcCta() {
  return window.__STATIC ? `<section class="panel svccta"><b>${esc(t('svc_cta_t'))}</b><p class="note">${esc(t('svc_cta_static'))}</p></section>`
    : `<section class="panel svccta"><b>${esc(t('svc_cta_t'))}</b><p class="note">${esc(t('svc_cta'))}</p><a class="btn pri small" href="#partner">${esc(t('svc_cta_btn'))}</a></section>`;
}
function vServices() {
  const so = interleave(liveServiceOffers()), cnt = (k) => so.filter((o) => svcKind(o) === k).length;
  const tiles = SVC.map(([k, ic, col]) => `<a class="svct" href="#svc-${k}" style="--k:${col}"><i aria-hidden="true">${ic}</i><b>${esc(svcName(k))}</b><span class="note">${cnt(k) ? esc(t('n_offers', { n: cnt(k) })) : esc(t('svc_soon'))}</span></a>`).join('');
  const near = (S.loc || S.pf.em) ? svcList('', 12) : [];
  return `<div class="pagehead"><h1>${esc(t('services'))}</h1><p class="sub">${esc(t('svc_sub'))}</p>${hl([[so.length, 'hl_offers'], [storesOf(so), 'hl_providers'], [SVC.filter(([k]) => cnt(k)).length, 'hl_cats']])}</div>
    <div class="svcg">${tiles}</div>
    ${so.length ? `<section class="sec"><div class="sech"><h2>${esc(t('svc_offers'))}</h2></div>${grid(so)}</section>` : svcCta()}
    <section class="sec"><div class="sech"><h2>${esc(t(areaOf() ? 'svc_in' : S.loc ? 'svc_near' : S.pf.em ? 'svc_in' : 'svc_around', { e: placeLabel() }))}</h2></div>${svcNearbyHint()}${near.length ? `<section class="panel"><ul class="list">${near.map(svcRow).join('')}</ul><p class="note" style="margin-top:8px">${esc(t('svc_osm'))} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p></section>` : (S.loc || S.pf.em) ? `<p class="note">${esc(t('svc_loading'))}</p>` : `<p class="note">${esc(t('svc_pick'))}</p>`}</section>
    ${so.length ? svcCta() : ''}`;
}
function vSvc() {
  const k = S.route.id; if (!SVC_KEYS.includes(k)) return notFound();
  const so = interleave(liveServiceOffers().filter((o) => svcKind(o) === k));
  const list = (S.loc || S.pf.em) ? svcList(k, 80) : [];
  const ready = svcEms().every((em) => SVCDIR[SVC_ISO[em]] && !SVCDIR[SVC_ISO[em]].loading);
  return `<div class="pagehead"><div class="crumbs"><a href="#services">${esc(t('services'))}</a></div><h1>${(SVC.find((x) => x[0] === k) || [])[1]} ${esc(svcName(k))}</h1>${hl([[so.length, 'hl_offers'], [storesOf(so), 'hl_providers']])}</div>
    ${so.length ? `<section class="sec"><div class="sech"><h2>${esc(t('svc_offers'))}</h2></div>${grid(so)}</section>` : `<p class="note">${esc(t('svc_none', { c: svcName(k).toLowerCase() }))}</p>`}
    <section class="sec"><div class="sech"><h2>${esc(t(areaOf() ? 'svc_in' : S.loc ? 'svc_near' : S.pf.em ? 'svc_in' : 'svc_around', { e: placeLabel() }))}</h2></div>${svcNearbyHint()}
    ${list.length ? `<section class="panel"><ul class="list">${list.map(svcRow).join('')}</ul><p class="note" style="margin-top:8px">${esc(t('svc_osm'))} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p></section>` : (S.loc || S.pf.em) ? `<p class="note">${esc(ready ? t('svc_empty') : t('svc_loading'))}</p>` : `<p class="note">${esc(t('svc_pick'))}</p>`}</section>
    ${svcCta()}`;
}
function vNear() {
  const head = areaOf() ? `<div class="pagehead"><h1>${esc(t('area_title', { a: placeLabel() }))}</h1><p class="sub">${esc(t('area_sub', { a: placeLabel(), e: S.pf.em }))}</p></div>` : `<div class="pagehead"><h1>${esc(t('near_title'))}</h1><p class="sub">${esc(t('near_sub'))}</p></div>`;
  if (!S.loc) return head + `<section class="panel"><p>${esc(t('near_ask'))}</p><button class="pri" data-act="nearme">${esc(t('near_me'))}</button>${S.locErr ? `<p class="flash bad" style="margin-top:10px">${esc(S.locErr)}</p>` : ''}</section>`;
  const lo = liveOffers(), cnt = new Map(); for (const o of lo) cnt.set(o.storeId, (cnt.get(o.storeId) || 0) + 1);
  const rows = []; for (const st of S.stores) { if (st.hidden) continue; for (const b of st.branches || []) if (b.lat != null) rows.push({ st, b, km: kmBetween(S.loc, b) }); }
  rows.sort((a, b) => a.km - b.km);
  // one card per store (its nearest branch), shown in a horizontal row so the deals below stay in view
  const seen = new Set(), stores = []; for (const r of rows) if (!seen.has(r.st.id)) { seen.add(r.st.id); stores.push(r); }
  const near = stores.filter((r) => r.km <= 15);
  const scard = ({ st, b, km }) => `<a class="ncard" href="#store-${esc(st.id)}"><span class="mono" style="--k:${CATCOLOR[catKey(st.cat)]}">${mark(st)}</span><b>${esc(sname(st))}</b><span class="kmb">${esc(kmTxt(km))}</span><span class="note">${esc(b.name && b.name !== st.name ? b.name : b.address || b.emirate || '')}</span><span class="nc">${cnt.get(st.id) ? esc(t('n_offers', { n: cnt.get(st.id) })) : esc(t('svc_soon'))}</span></a>`;
  const ids = new Set(near.map((r) => r.st.id)), deals = localFirst(lo.filter((o) => ids.has(o.storeId))).slice(0, 60);
  const list = rows.slice(0, 40).map(({ st, b, km }) => `<li class="row"><span class="mono" style="--k:${CATCOLOR[catKey(st.cat)]}">${mark(st)}</span><div class="grow"><b>${esc(sname(st))}</b> <span class="kmb">${esc(kmTxt(km))}</span><div class="note">${esc([b.name && b.name !== st.name ? b.name : '', b.address, b.emirate].filter(Boolean).join(' · '))}</div></div><a class="btn small" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.lat + ',' + b.lng)}">${esc(t('directions'))} ↗</a></li>`).join('');
  return head + (areaOf() ? `<p class="note">${esc(t('area_note'))} <button class="ghost" data-act="nearoff">${esc(t('area_off'))}</button></p>` : `<p class="note">${esc(t('near_private'))} <button class="ghost" data-act="nearoff">${esc(t('near_off'))}</button></p>`) + `
    <section class="sec"><div class="sech"><h2>${esc(t('near_stores'))}</h2></div><div class="hrow nrow">${(near.length ? near : stores.slice(0, 12)).slice(0, 20).map(scard).join('')}</div></section>
    <section class="sec"><div class="sech"><h2>${esc(areaOf() ? t('area_deals', { a: placeLabel() }) : t('near_deals'))}</h2></div>${grid(deals, t('near_noffers'))}</section>
    <details class="panel"><summary><b>${esc(t('near_branches'))}</b></summary><ul class="list" style="margin-top:8px">${list || `<li class="empty">${esc(t('no_match'))}</li>`}</ul><p class="note" style="margin-top:8px">${esc(t('osm_credit'))} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p></details>`;
}
// location: asked only when the shopper presses Near me; kept in memory for this visit
function askLocation() {
  if (!navigator.geolocation) { S.locErr = t('near_err'); render(true); return; }
  navigator.geolocation.getCurrentPosition((p) => { setMe({ area: '' }); S.loc = { lat: Math.round(p.coords.latitude * 1e4) / 1e4, lng: Math.round(p.coords.longitude * 1e4) / 1e4 }; S.locErr = ''; nearestCache.clear(); render(true); },
    () => { S.locErr = t('near_err'); if (S.route.name !== 'near') location.hash = '#near'; else render(true); }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
}
document.addEventListener('click', (e) => { const b = e.target.closest('#nearbtn'); if (!b) return; e.preventDefault(); if (S.loc && !S.loc.area) { S.loc = null; nearestCache.clear(); render(true); } else { askLocation(); if (S.route.name !== 'near') location.hash = '#near'; } });
function vMore() {
  const lo = liveOffers(), it = (h, i, k, n) => `<a href="#${h}"><i aria-hidden="true">${i}</i><div>${esc(t(k))}${n != null ? `<span>${esc(t('n_offers', { n }))}</span>` : ''}</div></a>`;
  return `<div class="pagehead"><h1>${esc(t('more'))}</h1></div><section class="mlang" aria-label="${esc(t('language'))}"><h2>${esc(t('language'))}</h2><div class="chips">${LANGS.map(([k, n]) => `<button type="button" class="chip${LANG === k ? ' on' : ''}" data-ws-lang="${k}" aria-pressed="${LANG === k}">${esc(n)}</button>`).join('')}</div></section><nav class="mmenu">
    ${it('refurb', '♻️', 'refurb', liveOffers().filter(isRefurb).length)}${it('cards', '💳', 'card_offers', liveCardOffers().length)}${it('services', '💇', 'services', liveServiceOffers().length)}${it('near', '📍', 'near_title')}${it('bulk', '📦', 'bulk_deals', lo.filter(isBulk).length)}${it('expiry', '⏳', 'near_expiry', lo.filter(isExpiry).length)}
    ${it('fuel', '⛽', 'fu_title')}${it('auto', '🔧', 'au_title')}${it('style', '💍', 'sy_title')}${it('dsf', '🛍️', 'ds_title')}${it('gold', '🪙', 'gd_title')}${it('money', '💸', 'mn_title')}${it('compare', '⚖️', 'cmp_title')}${it('stores', '🏬', 'stores')}${it('coupons', '🎟️', 'coupons')}${it('deals', '🏷️', 'deals', lo.length)}${it('flyers', '📰', 'flyers')}
    ${it('inbox', '🔔', 'inbox')}${it('credits', '📷', 'credits')}${it('terms', '📜', 'terms')}${window.__STATIC ? '' : it('partner', '🤝', 'p_footer')}</nav>`;
}
function vTerms() {
  const T = (window.TERMS || {})[LANG] || (window.TERMS || {}).en; if (!T) return notFound();
  const mail = window.CONTACT_EMAIL ? `<a href="mailto:${esc(window.CONTACT_EMAIL)}">${esc(window.CONTACT_EMAIL)}</a>` : `<a href="https://github.com/hashmianwaar-ship-it/offer-souq/issues" target="_blank" rel="noopener">GitHub</a>`;
  return `<div class="pagehead"><h1>${esc(T.title)}</h1><p class="sub">${esc(T.sub)}</p></div><section class="panel terms">${T.sections.map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('')}<p class="note">${esc(T.contact)}: ${mail}</p><p class="note">${esc(T.updated.replace('{d}', window.TERMS_UPDATED || ''))}</p></section>`;
}
// Report a problem or ask for content to be removed. In the app it goes to the reports list; on the public site it
// opens a pre-filled email (or a GitHub issue until a contact email is set).
const RP_KEYS = ['idea', 'wrong_price', 'expired', 'not_in_store', 'removal', 'missing', 'other'];
function vReport() {
  const c = S.rq || {}, o = c.offer ? offerOf(c.offer) : null, st = c.store ? storeOf(c.store) : o ? storeOf(o.storeId) : null;
  const item = o ? o.title + (st ? ' – ' + st.name : '') : st ? st.name : c.page ? t('fb_page') + ': ' + c.page : '';
  if (S.rqSent) return `<div class="pagehead"><h1>${esc(t('rp_title'))}</h1></div><section class="panel"><p><b>✓ ${esc(t('rp_sent'))}</b></p><p><a class="btn" href="#home">${esc(t('home'))}</a></p></section>`;
  return `<div class="pagehead"><h1>${esc(t('rp_title'))}</h1><p class="sub">${esc(t('rp_sub'))}</p></div>
  <form class="panel" id="rpForm" style="display:grid;gap:14px;max-width:640px">
    <label>${esc(t('rp_reason'))}<select id="rpr">${RP_KEYS.map((k) => `<option value="${k}" ${c.reason === k ? 'selected' : ''}>${esc(t('rp_r_' + k))}</option>`).join('')}</select></label>
    <label>${esc(t('rp_item'))}<input id="rpi" maxlength="200" value="${esc(item)}" placeholder="${esc(t('rp_item_ph'))}"></label>
    <label>${esc(t('rp_msg'))}<textarea id="rpm" maxlength="1000" rows="5" required placeholder="${esc(t('rp_msg_ph'))}"></textarea></label>
    <label>${esc(t('rp_contact'))}<input id="rpc" maxlength="120" type="email" autocomplete="email" placeholder="name@example.com"></label>
    <p class="note">${esc(t('rp_note'))}</p>
    <div class="actions"><button class="pri" type="submit">${esc(t('rp_send'))}</button></div>
  </form>`;
}
function vCredits() {
  const rows = Object.entries(window.KIND_PHOTOS || {}).map(([k, c]) => `<li class="row"><img src="${esc(kindSrc(k))}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:8px"><div class="grow"><b>${esc(k.replace(/-/g, ' '))}</b><div class="note"><a href="${esc(safeUrl(c.p) || '#')}" target="_blank" rel="noopener">${esc(c.t)}</a> · ${esc(c.a)} · ${esc(c.l)}</div></div></li>`).join('');
  return `<div class="pagehead"><h1>${esc(t('credits'))}</h1><p class="sub">${esc(t('credits_sub'))}</p></div><section class="panel"><ul class="list">${rows}</ul></section>`;
}
const flyerLink = (st, f) => safeUrl(st?.flyerUrl) || safeUrl(f?.sourceUrl);
const promoPct = (o) => pct(o) || (Number(/(\d+)\s*%/.exec(o.promo || '')?.[1]) || 0);
function card(o) {
  const p = promoPct(o), d = left(o.end), st = storeOf(o.storeId), sv = isSaved(o.id);
  const promo = o.promo && !/^\d+\s*%\s*off$/i.test(o.promo) ? o.promo : '';
  return `<article class="card"><a class="cl" href="#offer-${esc(o.id)}"><div class="tile" style="--k:${CATCOLOR[catKey(o.cat)]}">${art(isSvcStore(st) ? Object.assign({ svc: st.type }, o) : o)}${photo(o, st)}${p ? `<span class="disc">-${p}%</span>` : ''}${dropped(o) ? `<span class="dropb">↓ ${esc(t('price_drop'))}</span>` : ''}</div>
  <div class="cb"><span class="st"><i style="--k:${CATCOLOR[catKey(st?.cat)]}">${mark(st)}</i>${esc(sname(st))}</span><h3>${esc(o.title)}</h3>${promo ? `<span class="promo">${esc(promo)}</span>` : ''}
  <div class="price">${o.now != null ? `<b class="shelf"><small>AED</small>${esc(money(o.now))}</b>` : ''}${pct(o) ? `<s>${esc(money(o.was))}</s>` : ''}</div>${o.unit ? `<span class="unit">${esc(o.unit)}</span>` : ''}${o.per ? `<span class="unit">${esc(o.per)}</span>` : ''}${o.bb ? `<span class="bbx">${esc(t('best_before', { d: bbTxt(o) }))}</span>` : isBulk(o) ? `<span class="bulkx">${esc(t('bulk_tag'))}</span>` : ''}
  <div class="meta"><span class="${d <= 1 ? 'hot' : ''}">${endsTxt(o.end)}</span>${checkedTxt(o) ? `<span class="chk">✓ ${esc(checkedTxt(o))}</span>` : ''}</div>${o.card ? `<span class="onl loc">${bankLogo(o)}${esc(t('card_where', { b: o.card, e: (o.emirates || []).length >= 7 ? t('all_uae') : (o.emirates || []).join(', ') }))}</span>` : (() => { const nr = nearestBranch(st); if (nr && nr.km <= 25) return `<span class="onl loc">${esc(t('near_card', { d: kmTxt(nr.km), b: nr.b.name || st.name }))}</span>`; const em = S.pf.em, nb = branchesIn(st, em); return nb ? `<span class="onl loc">${esc(t(nb === 1 ? 'br_near1' : 'br_near', { n: nb, e: em }))}</span>` : o.svc ? `<span class="onl loc">${esc((o.emirates || []).length >= 7 ? t('all_uae') : (o.emirates || []).join(', '))}</span>` : o.auto ? `<span class="onl">${esc(t('online_uae'))}</span>` : ''; })()}</div></a>
  <button class="heart" data-act="save" data-o="${esc(o.id)}" aria-pressed="${sv}" aria-label="${esc(sv ? t('saved') : t('save'))}">${sv ? '♥' : '♡'}</button></article>`;
}
function grid(list, empty) {
  if (!S.ready) return `<div class="grid"><div class="empty"><b>…</b></div></div>`;
  list = localFirst(list);
  return `<div class="grid">${list.length ? list.map(card).join('') : `<div class="empty"><b>${esc(t('no_match'))}</b>${esc(empty || t('try_other'))}</div>`}</div>`;
}
function localRow() {
  const nk = (x) => { const r = nearestBranch(x); return r ? r.km : 1e9; };
  const L = S.stores.filter((x) => x.local && !x.hidden).sort((a, b) => (S.loc ? nk(a) - nk(b) : 0) || ((branchesIn(b, S.pf.em) > 0) - (branchesIn(a, S.pf.em) > 0)) || (b.branches || []).length - (a.branches || []).length);
  if (!L.length) return '';
  const card = (x) => { const r = S.loc && nearestBranch(x), nb = S.pf.em ? branchesIn(x, S.pf.em) : (x.branches || []).length; return `<a class="lcard" href="#store-${esc(x.id)}"><span class="mono" style="--k:${CATCOLOR[catKey(x.cat)]}">${mark(x)}</span><b>${esc(sname(x))}</b><span class="note">${r ? `<span class="kmb">${esc(kmTxt(r.km))}</span> ` : ''}${esc(S.pf.em ? t(nb === 1 ? 'br_near1' : 'br_near', { n: nb, e: S.pf.em }) : t('n_branches', { n: nb }))}</span></a>`; };
  return `<section class="sec"><div class="sech"><h2>${esc(t('local_row'))}</h2><a href="#${S.loc ? 'near' : 'stores'}">${esc(t('see_all'))} ›</a></div><div class="hrow lrow">${L.slice(0, 16).map(card).join('')}</div></section>`;
}
function rowSection(title, list, href) {
  if (!list.length) return '';
  list = localFirst(list);
  return `<section class="sec"><div class="sech"><h2>${esc(title)}</h2>${href ? `<a href="#${href}">${esc(t('see_all'))} ›</a>` : ''}</div><div class="hrow">${list.slice(0, 12).map(card).join('')}</div></section>`;
}
function flyerCard(f) {
  const st = storeOf(f.storeId);
  const pg = (f.pages || []).length, d = left(f.end), k = CATCOLOR[catKey(st?.cat)];
  const top = liveOffers().filter((o) => o.flyerId === f.id && o.now != null).sort((a, b) => promoPct(b) - promoPct(a)).slice(0, 3);
  const cover = pg ? `<img alt="" src="${esc(pageSrc(f.thumb || f.pages[0]))}" loading="lazy">`
    : `<span class="mini" style="--k:${k}"><span class="mband"><b>${esc(sname(st))}</b><span>${esc(f.title || '')}</span></span>${top.map((o) => `<span class="mrow"><span class="mic" style="--k:${CATCOLOR[catKey(o.cat)]}">${art(isSvcStore(st) ? Object.assign({ svc: st.type }, o) : o)}</span><span class="mtxt"><span class="mname">${esc(o.title)}</span><b class="shelf sm"><small>AED</small>${esc(money(o.now))}</b></span></span>`).join('')}</span>`;
  return `<a class="fcard" href="#fly-${esc(f.id)}"><span class="fcov">${cover}<span class="fbadges"><span class="fb">${pg ? esc(t('pages', { n: pg })) : esc(t('n_offers', { n: f.count || 0 }))}</span>${d <= 1 ? `<span class="fb hotb">${esc(endsTxt(f.end))}</span>` : ''}</span>${f.campaign && CAMPAIGNS[f.campaign] && d > 1 ? `<span class="camp">${esc(CAMPAIGNS[f.campaign])}</span>` : ''}</span>
  <span class="fcb"><span class="st"><i style="--k:${k}">${mark(st)}</i><b>${esc(sname(st))}</b></span><span class="ft">${esc(f.title || '')}</span><span class="fd">${esc(fmtD(f.start))} – ${esc(fmtD(f.end))}${d > 1 ? ' · ' + esc(endsTxt(f.end)) : ''}</span></span></a>`;
}
function filters(hide = []) {
  const pf = S.pf;
  return `<form class="toolbar" id="searchForm">
    ${hide.includes('cat') ? '' : `<select id="fcat" aria-label="${esc(t('category'))}"><option value="">${esc(t('all_cat'))}</option>${CATKEYS.map((k) => `<option value="${k}" ${pf.cat === k ? 'selected' : ''}>${esc(catName(k))}</option>`).join('')}</select>`}
    <select id="ftype" aria-label="${esc(t('all_types'))}"><option value="">${esc(t('all_types'))}</option>${Object.entries(STYPES).map(([k, v]) => `<option value="${k}" ${pf.type === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
    <label class="slider">${esc(t('min_disc'))} <b id="minv">${pf.min}%</b><input type="range" id="fmin" min="0" max="70" step="10" value="${pf.min}"></label>
    <select id="fsort" aria-label="Sort">${[['discount', 'sort_disc'], ['ending', 'sort_end'], ['price', 'sort_price'], ['new', 'sort_new']].map(([k, l]) => `<option value="${k}" ${pf.sort === k ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select></form>`;
}
const filtered = () => !!(S.pf.q || S.pf.cat || S.pf.em || S.pf.type || S.pf.min);
function chips() {
  return `<div class="chips">${['', ...CATKEYS].map((k) => `<button class="chip" data-act="cat" data-c="${k}" ${S.pf.cat === k ? 'aria-current="page"' : ''} ${k ? `style="--k:${CATCOLOR[k]}"` : ''}>${k ? '<i></i>' : ''}${esc(k ? catName(k) : t('all'))}</button>`).join('')}</div>`;
}
function results(extra = {}) {
  const r = filterOffers(liveOffers(), { ...S.pf, ...extra });
  return `<p class="count">${esc(S.pf.q ? t('results_for', { n: r.length, q: S.pf.q }) : t('results', { n: r.length }))}${filtered() ? ` · <button class="ghost" data-act="clear">${esc(t('clear'))}</button>` : ''}</p>${grid(r, liveOffers().length ? '' : t('nothing_yet'))}`;
}

// ---------- home ----------
function storeStrip(active) {
  const lo = liveOffers(), n = new Map(); for (const o of lo) n.set(o.storeId, (n.get(o.storeId) || 0) + 1);
  const nk = (x) => { const r = nearestBranch(x); return r ? r.km : 1e9; };
  const list = S.stores.filter((x) => !x.hidden && ((n.get(x.id) || 0) > 0 || x.local)).sort((a, b) =>
    (S.loc ? nk(a) - nk(b) : 0) || (((n.get(b.id) || 0) > 0) - ((n.get(a.id) || 0) > 0)) || ((branchesIn(b, S.pf.em) > 0) - (branchesIn(a, S.pf.em) > 0)) || (n.get(b.id) || 0) - (n.get(a.id) || 0) || ((b.branches || []).length - (a.branches || []).length) || String(a.name).localeCompare(String(b.name)));
  if (!list.length) return '';
  const sub = (x) => { const c = n.get(x.id) || 0, r = S.loc && nearestBranch(x); return (r ? kmTxt(r.km) + ' · ' : '') + (c ? t('n_offers', { n: c }) : t('n_branches', { n: S.pf.em ? branchesIn(x, S.pf.em) || (x.branches || []).length : (x.branches || []).length })); };
  return `<section class="strip" aria-label="${esc(t('retailers'))}">${list.map((x) => `<a class="sbub${x.local && !n.get(x.id) ? ' loc' : ''}" href="#store-${esc(x.id)}"${active === x.id ? ' aria-current="page"' : ''}><span class="logo-b" style="--k:${CATCOLOR[catKey(x.cat)]}">${mark(x)}</span><span class="sn">${esc(sname(x))}</span><span class="sc">${esc(sub(x))}</span></a>`).join('')}</section>`;
}
// The category menu on computers folds to a slim strip of icons; the choice is kept on this device.
function sideFolded() { let v = null; try { v = localStorage.getItem('os_side'); } catch (e) { /* private mode */ } return v ? v === 'folded' : window.innerWidth <= 1000; }  // no choice yet: folded on tablets, open on computers
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act="sfold"]'); if (!b) return; e.preventDefault();
  const f = !sideFolded(); try { localStorage.setItem('os_side', f ? 'folded' : 'open'); } catch (err) { /* private mode: fold for this visit only */ }
  document.querySelectorAll('.lay').forEach((l) => l.classList.toggle('folded', f)); render(true); const nb = document.querySelector('[data-act="sfold"]'); if (nb) nb.focus(); });
function sideCats(active) {
  const lo = filterOffers(liveOffers(), { em: S.pf.em }), n = new Map(); for (const o of lo) n.set(catKey(o.cat), (n.get(catKey(o.cat)) || 0) + 1);
  const fo = sideFolded();
  return `<aside class="side" id="side"><div class="sidet"><h2 class="sideh">${esc(t('categories'))}</h2><button type="button" class="sfold" data-act="sfold" aria-expanded="${!fo}" aria-controls="side" title="${esc(t(fo ? 'side_open' : 'side_fold'))}" aria-label="${esc(t(fo ? 'side_open' : 'side_fold'))}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/><path d="${fo ? 'M13 10l2 2-2 2' : 'M16 10l-2 2 2 2'}"/></svg></button></div><nav>${`<a href="#deals" title="${esc(t('all'))}"${!active ? ' aria-current="page"' : ''}><span class="sic all"></span><span>${esc(t('all'))}</span><b>${lo.length}</b></a>`}${CATKEYS.map((k) => `<a href="#category-${k}" title="${esc(catName(k))}"${active === k ? ' aria-current="page"' : ''}${n.get(k) ? '' : ' class="dim"'}><span class="sic" style="--k:${CATCOLOR[k]}">${icon(k)}</span><span>${esc(catName(k))}</span>${n.get(k) ? `<b>${n.get(k)}</b>` : ''}</a>`).join('')}</nav></aside>`;
}
function catRail(active) {
  return `<div class="chips crail">${['', ...CATKEYS].map((k) => `<a class="chip" href="${k ? '#category-' + k : '#deals'}" ${active === k ? 'aria-current="page"' : ''} ${k ? `style="--k:${CATCOLOR[k]}"` : ''}>${k ? '<i></i>' : ''}${esc(k ? catName(k) : t('all'))}</a>`).join('')}</div>`;
}
function dealsPage(title, extra = {}, activeCat = '') {
  const r = filterOffers(liveOffers(), { ...S.pf, ...extra });
  if (S.pf.q && !activeCat) title = t('srch_title', { q: S.pf.q });
  const ex = S.pf.q ? searchExtras(S.pf.q) : '';
  return `${storeStrip()}<div class="lay${sideFolded() ? ' folded' : ''}">${sideCats(activeCat)}<div class="mainc">
    <div class="phead"><h1>${esc(title)}</h1>${S.pf.q && !r.length ? '' : hl([[r.length, 'hl_deals'], [storesOf(r), S.pf.q ? 'hl_stores_deals' : 'hl_stores'], [new Set(r.map((o) => o.cat)).size, 'hl_cats']])}<p class="count">${esc(S.pf.q ? t('results_for', { n: r.length, q: S.pf.q }) : t('results', { n: r.length }))}${filtered() ? ` · <button class="ghost" data-act="clear">${esc(t('clear'))}</button>` : ''}</p></div>
    ${catRail(activeCat)}${filters(['cat'])}${ex}${ex ? `<div class="sech" style="margin-top:22px"><h2>${esc(t('deals'))} <span class="note">${r.length}</span></h2></div>` : ''}${grid(r, liveOffers().length ? (ex ? t('srch_none_deals') : '') : t('nothing_yet'))}</div></div>`;
}
// Search also finds stores (by name or type) and their current flyers, so a store with no product deals still shows up.
function searchExtras(q) {
  const words = wordRes(q); if (!words.length) return '';
  const cnt = new Map(); for (const o of liveOffers()) cnt.set(o.storeId, (cnt.get(o.storeId) || 0) + 1);
  const fl = liveFlyers();
  const sts = S.stores.filter((s) => !s.hidden && words.every((w) => w.test(s.name + ' ' + (window.STORE_AR[s.id] || '') + ' ' + s.id.replace(/-/g, ' ') + ' ' + (STYPES[s.type] || ''))))
    .filter((s) => !S.pf.em || (s.emirates || []).includes(S.pf.em) || !(s.branches || []).length)
    .sort((a, b) => (cnt.get(b.id) || 0) - (cnt.get(a.id) || 0) || (b.branches || []).length - (a.branches || []).length).slice(0, 12);
  const fls = fl.filter((f) => !f.card && !String(f.id).startsWith('svc-') && words.every((w) => w.test((storeOf(f.storeId)?.name || f.storeName || '') + ' ' + (f.title || '')))).slice(0, 8);
  const em = S.pf.em, inEm = (o) => !em || !(o.emirates || []).length || o.emirates.includes(em);
  const hit = (o) => words.every((w) => w.test(hay(o) + ' ' + (o.card || '') + ' ' + (o.unit || '')));
  const svc = liveServiceOffers().filter(inEm).filter(hit), card = liveCardOffers().filter(inEm).filter(hit);
  const cps = S.coupons.filter((c) => (!c.expires || left(c.expires) >= 0) && !storeOf(c.storeId)?.hidden && words.every((w) => w.test((storeOf(c.storeId)?.name || '') + ' ' + (c.title || '') + ' ' + (c.code || '') + ' ' + (c.discount || ''))));
  if (!sts.length && !fls.length && !svc.length && !card.length && !cps.length) return '';
  const more = (n, href) => (n > 12 ? `<a class="more" href="${href}">${esc(t('see_all'))} (${n})</a>` : '');
  const sec = (h, n, body, href) => `<section class="sec"><div class="sech"><h2>${esc(h)} <span class="note">${n}</span></h2>${more(n, href)}</div>${body}</section>`;
  const cpRow = (c) => { const st = storeOf(c.storeId); return `<li class="row"><div class="grow"><b>${esc(sname(st))}</b> · ${esc(c.title || c.discount || '')}${c.expires ? `<div class="note">${esc(endsTxt(c.expires))}</div>` : ''}</div>${c.code ? `<button class="code small" data-act="copy" data-v="${esc(c.code)}" data-m="${esc(t('copied'))}">${esc(c.code)}</button>` : ''}</li>`; };
  const extra = (svc.length ? sec(t('services'), svc.length, grid(svc.slice(0, 12)), '#services') : '') + (card.length ? sec(t('card_offers'), card.length, grid(card.slice(0, 12)), '#cards') : '') + (cps.length ? sec(t('coupons_title'), cps.length, `<section class="panel"><ul class="list">${cps.slice(0, 8).map(cpRow).join('')}</ul></section>`, '#coupons') : '');
  const tile = (s) => { const n = cnt.get(s.id) || 0, nf = fl.filter((f) => f.storeId === s.id).length, nb = (s.branches || []).length;
    const bits = [n ? t('live_offers', { n }) : '', nf ? t('srch_flyers', { n: nf }) : '', nb ? t('srch_branches', { n: nb }) : '', S.loc && nearestBranch(s) ? kmTxt(nearestBranch(s).km) : ''].filter(Boolean);
    return `<a class="stile" href="#store-${esc(s.id)}"><span class="stl">${mark(s)}</span><b>${esc(sname(s))}</b><span>${esc(bits.join(' · ') || STYPES[s.type] || '')}</span></a>`; };
  return `${sts.length ? `<section class="sec"><div class="sech"><h2>${esc(t('srch_stores'))} <span class="note">${sts.length}</span></h2></div><div class="stiles">${sts.map(tile).join('')}</div></section>` : ''}${fls.length ? `<section class="sec"><div class="sech"><h2>${esc(t('srch_flyers_h'))} <span class="note">${fls.length}</span></h2></div><div class="grid">${fls.map(flyerCard).join('')}</div></section>` : ''}${extra}${S.pf.q ? `<p class="note"><a href="#compare" data-cq="${esc(S.pf.q)}">${esc(t('srch_compare', { q: S.pf.q }))}</a></p>` : ''}`;
}
function vDeals() { return dealsPage(t('deals')); }
function vBulk() {
  const r = filterOffers(liveOffers(), { em: S.pf.em }).filter(isBulk).sort((a, b) => ((b.deal === 'bulk') - (a.deal === 'bulk')) || promoPct(b) - promoPct(a));
  return `<div class="pagehead"><div class="crumbs"><a href="#home">${esc(t('offers'))}</a></div><h1>${esc(t('bulk_deals'))}</h1><p class="sub">${esc(t('bulk_sub', { n: r.length }))}</p>${hl([[r.length, 'hl_deals'], [storesOf(r), 'hl_stores']])}</div>${grid(r, t('no_match'))}`;
}
// ---------- page highlight: what this page holds, in numbers ----------
const nfmt = (n) => Number(n || 0).toLocaleString(S.lang === 'ar' ? 'ar-AE' : 'en-US');
function hl(items) {
  const xs = items.filter(([n]) => n != null);
  return xs.length ? `<div class="hl" role="status">${xs.map(([n, k]) => `<span class="hli"><b>${esc(nfmt(n))}</b><span>${esc(t(k, { n }))}</span></span>`).join('')}</div>` : '';
}
const storesOf = (list) => new Set(list.map((o) => o.storeId)).size;
// ---------- refurbished: phones, laptops, tablets sold renewed, open-box or pre-owned ----------
function vRefurb() {
  const all = filterOffers(liveOffers(), { em: S.pf.em }).filter(isRefurb);
  const kinds = [['phone', '📱', /iphone|galaxy|pixel|phone|samsung|xiaomi|huawei|oneplus|redmi/i], ['laptop', '💻', /macbook|laptop|notebook|thinkpad|latitude|elitebook|zenbook|surface laptop|chromebook/i], ['tablet', '📲', /ipad|tablet|galaxy tab/i], ['watch', '⌚', /watch/i], ['audio', '🎧', /airpods|headphone|earbud|buds|speaker/i]];
  const kindOf = (o) => (kinds.find(([, , re]) => re.test(o.title)) || ['other'])[0];
  const k = kinds.some(([x]) => x === S.refKind) ? S.refKind : '';
  const list = all.filter((o) => !k || kindOf(o) === k).sort((a, b) => promoPct(b) - promoPct(a));
  const chip = (v, label, n, on) => `<button class="chip${on ? ' on' : ''}" data-act="rkind" data-v="${esc(v)}" aria-pressed="${on}">${label} <span>${n}</span></button>`;
  const stores = [...new Set(all.map((o) => o.storeId))].map(storeOf).filter(Boolean);
  return `<div class="pagehead"><div class="crumbs"><a href="#home">${esc(t('offers'))}</a></div><h1>♻️ ${esc(t('refurb'))}</h1><p class="sub">${esc(t('refurb_sub'))}</p>
    ${hl([[all.length, 'hl_deals'], [stores.length, 'hl_stores']])}</div>
    ${stores.length ? `<div class="hrow" style="margin-bottom:12px">${stores.map((st) => `<a class="ncard" href="#store-${esc(st.id)}"><span class="mono" style="--k:${CATCOLOR[catKey(st.cat)]}">${mark(st)}</span><b>${esc(sname(st))}</b><span class="nc">${esc(t('n_offers', { n: all.filter((o) => o.storeId === st.id).length }))}</span></a>`).join('')}</div>` : ''}
    <div class="chips" role="group">${chip('', esc(t('all')), all.length, !k)}${kinds.filter(([x]) => all.some((o) => kindOf(o) === x)).map(([x, ic]) => chip(x, `${ic} ${esc(t('rk_' + x))}`, all.filter((o) => kindOf(o) === x).length, k === x)).join('')}</div>
    ${grid(list, t('refurb_none'))}
    <p class="note" style="margin-top:14px">${esc(t('refurb_note'))}</p>`;
}
// ---------- card offers: discounts banks give their cardholders ----------
function vCards() {
  const em = S.pf.em, all = liveCardOffers().filter((o) => !em || !(o.emirates || []).length || o.emirates.includes(em));
  const banks = [...new Set(all.map((o) => o.card))].sort(), bank = banks.includes(S.cardBank) ? S.cardBank : '';
  const byBank = all.filter((o) => !bank || o.card === bank), kinds = CARD_KINDS.filter(([k]) => byBank.some((o) => cardKind(o) === k));
  const kind = kinds.some(([k]) => k === S.cardKind) ? S.cardKind : '';
  const list = byBank.filter((o) => !kind || cardKind(o) === kind).sort((a, b) => promoPct(b) - promoPct(a) || String(a.end).localeCompare(String(b.end)));
  const chip = (act, v, label, n, on) => `<button class="chip${on ? ' on' : ''}" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}">${label}${n != null ? ` <span>${n}</span>` : ''}</button>`;
  const kname = (k) => t('ck_' + k);
  return `<div class="pagehead"><div class="crumbs"><a href="#home">${esc(t('offers'))}</a></div><h1>💳 ${esc(t('card_offers'))}</h1><p class="sub">${esc(t('card_sub', { n: all.length, b: banks.length }))}</p>${hl([[all.length, 'hl_offers'], [banks.length, 'hl_banks'], [new Set(all.map((o) => o.storeId)).size, 'hl_places']])}</div>
    <div class="chips" role="group" aria-label="${esc(t('card_bank'))}">${chip('cbank', '', esc(t('all_banks')), all.length, !bank)}${banks.map((b) => { const o1 = all.find((o) => o.card === b); return chip('cbank', b, (bankLogo(o1, 'clogo') || '') + esc(b), all.filter((o) => o.card === b).length, bank === b); }).join('')}</div>
    <div class="chips" role="group" aria-label="${esc(t('category'))}">${chip('ckind', '', esc(t('all_cat')), null, !kind)}${kinds.map(([k, ic]) => chip('ckind', k, `${ic} ${esc(kname(k))}`, byBank.filter((o) => cardKind(o) === k).length, kind === k)).join('')}</div>
    ${grid(list, t('no_match'))}
    <p class="note" style="margin-top:14px">${esc(t('card_terms'))}</p>`;
}
function vExpiry() {
  const r = filterOffers(liveOffers(), { em: S.pf.em }).filter(isExpiry).sort((a, b) => String(a.bb || '9').localeCompare(String(b.bb || '9')) || promoPct(b) - promoPct(a));
  const xs = S.stores.filter((s) => s.nearExpiry && !s.hidden), n = new Map(); for (const o of r) n.set(o.storeId, (n.get(o.storeId) || 0) + 1);
  const sx = (s) => { const k = n.get(s.id) || 0, web = safeUrl(s.online); return `<div class="sto"><a href="#store-${esc(s.id)}" class="grow" style="display:flex;gap:12px;align-items:center;text-decoration:none"><span class="mono" style="--k:${CATCOLOR[catKey(s.cat)]}">${mark(s)}</span><span><b>${esc(sname(s))}</b><span class="note" style="display:block">${esc(k ? t('n_offers', { n: k }) : (s.how || t('xs_app')))}</span></span></a>${web ? `<a class="btn sm" href="${esc(web)}" target="_blank" rel="noopener">${esc(t('xs_open'))}</a>` : ''}</div>`; };
  const strip = xs.length ? `<section class="sec"><div class="sech"><h2>⏳ ${esc(t('xs_title'))} <span class="note">${xs.length}</span></h2></div><p class="note">${esc(t('xs_note'))}</p><div class="stores">${xs.map(sx).join('')}</div></section>` : '';
  return `<div class="pagehead"><div class="crumbs"><a href="#home">${esc(t('offers'))}</a></div><h1>${esc(t('near_expiry'))}</h1><p class="sub">${esc(t('expiry_sub', { n: r.length }))}</p>${hl([[r.length, 'hl_deals'], [Math.max(storesOf(r), xs.length), 'hl_stores']])}<p class="note">${esc(t('expiry_note'))}</p></div>${grid(r, t('no_match'))}${strip}`;
}
// Store flyers only: service and card listings have their own rows, so they stay out of the flyer sections.
const isStoreFlyer = (f) => !f.card && !String(f.id).startsWith('svc-') && !String(f.storeId).startsWith('svc-');
// Top picks: printed flyers first, then featured, then grocery, then the fullest; one per store so the row is varied.
function topFlyers(fl) {
  const sc = (f) => ((f.pages || []).length ? 1000 : 0) + (f.featured ? 400 : 0) + (catKey((storeOf(f.storeId) || {}).cat) === 'groc' ? 150 : 0) + Math.min(f.count || 0, 60) + (left(f.end) <= 2 ? 20 : 0);
  const all = fl.slice().sort((a, b) => sc(b) - sc(a)), seen = new Set(), first = [], rest = [];
  for (const f of all) (seen.has(f.storeId) ? rest : (seen.add(f.storeId), first)).push(f);
  return first.concat(rest);
}
// First-visit setup: language, emirate and favourite stores, saved on this device (or the account) only.
function welcomeCard(lo) {
  if (ME.setup || ((ME.fav || []).length && !S.wsKeep)) return '';
  const cnt = new Map(); for (const o of lo) cnt.set(o.storeId, (cnt.get(o.storeId) || 0) + 1);
  const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => storeOf(id)).filter((st) => st && !st.hidden).slice(0, 14);
  const B = (attr, v, on, label) => `<button type="button" class="chip${on ? ' on' : ''}" ${attr}="${esc(v)}" aria-pressed="${on}">${label}</button>`;
  return `<section class="panel welcome" aria-labelledby="wsH"><h2 id="wsH">${esc(t('ws_title'))}</h2><p class="note">${esc(t('ws_sub'))}</p>
    <h3>${esc(t('language'))}</h3><div class="chips">${LANGS.map(([k, n]) => B('data-ws-lang', k, LANG === k, esc(n))).join('')}</div>
    <h3>${esc(t('ws_em'))}</h3><div class="chips">${EM.map((e) => B('data-ws-em', e, S.pf.em === e, esc(emName(e)))).join('')}</div>
    <h3>${esc(t('ws_fav'))}</h3><div class="chips">${top.map((st) => B('data-ws-fav', st.id, (ME.fav || []).includes(st.id), lname(st))).join('')}</div>
    <div class="actions" style="margin-top:12px"><button type="button" class="pri" data-ws-done>${esc(t('ws_done'))}</button><button type="button" class="small" data-ws-done="skip">${esc(t('ws_skip'))}</button></div>
    <p class="note">${esc(t('ws_privacy'))}</p></section>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ws-lang],[data-ws-em],[data-ws-fav],[data-ws-done]'); if (!b) return; e.preventDefault();
  if (b.dataset.wsLang) { LANG = b.dataset.wsLang; setMe({ lang: LANG }); }
  else if (b.dataset.wsEm) { S.pf.em = b.dataset.wsEm; setArea(''); setMe({ em: S.pf.em, area: '' }); if (b.classList.contains('stb')) setMe({ setup: 1 }); }
  else if (b.dataset.wsFav) { const id = b.dataset.wsFav, f = ME.fav || []; setMe({ fav: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] }); S.wsKeep = true; }
  else if (b.hasAttribute('data-ws-done')) { setMe({ setup: 1 }); S.wsKeep = false; }
  const leaving = b.hasAttribute('data-ws-done') || b.classList.contains('stb');  // the start card is tall on phones: open Home at its top
  render(true); if (leaving) scrollTo(0, 0);
});
// Offers added since the shopper's previous visit, from their favourite stores or matching their watch words.
function newSince(lo) {
  const since = ME.prevVisit || 0; if (!since) return [];
  const w = (ME.watches || []).map((x) => wordRes(x));
  return lo.filter((o) => (o.createdAt || 0) > since && ((ME.fav || []).includes(o.storeId) || w.some((rs) => rs.every((r) => r.test(hay(o)))))).sort((a, b) => promoPct(b) - promoPct(a));
}
// First visit: ask where the shopper is before anything else, so the first offers they see are local.
const needStart = () => !ME.setup && !S.pf.em && !(ME.fav || []).length && !S.loc;
function vStart() {
  const B = (attr, v, on, label, cls = 'chip') => `<button type="button" class="${cls}${on ? ' on' : ''}" ${attr}="${esc(v)}" aria-pressed="${on}">${label}</button>`;
  return `<section class="start" aria-labelledby="stH"><div class="chips stlang">${LANGS.map(([k, n]) => B('data-ws-lang', k, LANG === k, esc(n))).join('')}</div>
    <h1 id="stH">${esc(t('st_title'))}</h1><p class="sub">${esc(t('st_sub'))}</p>
    <button type="button" class="pri stloc" data-act="stloc"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>${esc(t('st_loc'))}</button>
    <p class="stor"><span>${esc(t('st_or'))}</span></p>
    <div class="stem">${EM.map((e) => B('data-ws-em', e, S.pf.em === e, esc(emName(e)), 'stb')).join('')}</div>
    <p class="note stpriv"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>${esc(t('st_priv'))}</p>
    <p><button type="button" class="ghost" data-ws-done="skip">${esc(t('ws_skip'))}</button></p></section>`;
}
document.addEventListener('click', (e) => { if (!e.target.closest('[data-act="stloc"]')) return; e.preventDefault(); setMe({ setup: 1 }); askLocation(); location.hash = '#near'; });
// Home: everything near the shopper at a glance: the biggest real discount, their list's cheapest store, this month's
// petrol price, bank card offers and how many stores are close by. Each tile opens the page behind it.
function glance(lo) {
  const place = S.loc && !S.loc.area ? t('bk_you') : placeLabel() ? emName(placeLabel()) : t('all_uae');
  const ok = (o) => o.now != null && pct(o) > 0 && pct(o) <= 75 && storeOf(o.storeId) && !isSvcStore(storeOf(o.storeId));
  const EVERY = ['groc', 'fresh', 'bev', 'house', 'baby', 'health', 'beau'];
  const sc = (o) => ((ME.fav || []).includes(o.storeId) ? 1000 : 0) + (EVERY.includes(catKey(o.cat)) ? 500 : 0) + Math.min(pct(o), 60);
  const top = lo.filter(ok).sort((a, b) => sc(b) - sc(a) || (b.createdAt || 0) - (a.createdAt || 0))[0];
  const T = (href, cls, ic, lab, val, sub) => `<a class="gt ${cls}" href="${href}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic}</svg><span class="gl">${esc(lab)}</span><b>${esc(val)}</b>${sub ? `<span class="gs">${esc(sub)}</span>` : ''}</a>`;
  const out = [];
  if (top) { const st = storeOf(top.storeId); out.push(`<a class="gtop" href="#offer-${esc(top.id)}"><span class="gtx"><span class="gl">${esc(t('gl_top'))}</span><b class="gtt">${esc(top.title)}</b><span class="gs">${esc(t('gl_top_sub', { s: sname(st), p: pct(top) }))}</span><span class="gp"><b>AED ${esc(money(top.now))}</b> <s>${esc(money(top.was))}</s></span></span><span class="glogo">${mark(st)}</span></a>`); }
  let B = null; if (typeof computeBasket === 'function' && ME.list.some((i) => !i.done)) { const prev = S.bk; S.bk = 'mine'; try { B = computeBasket(); } finally { S.bk = prev; } }
  const n = ME.list.filter((i) => !i.done).length, best = B && B.perStore[0];
  const LI = '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>';
  out.push(n ? T('#compare', 'gmint', LI, t('lm_title', { n }), best ? t('gl_list_v', { s: sname(best.st), p: money(Math.round(best.total * 100) / 100) }) : t('bk_none'), best ? t('gl_list_sub') : '') : T('#list', 'gmint', LI, t('mylist'), t('gl_list_new'), t('gl_list_new_sub')));
  const F = window.FUEL && window.FUEL.prices;
  if (F && F.super98) out.push(T('#fuel', 'gblue', '<path d="M4 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M3 20h12M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M7 8h4"/>', t('gl_fuel'), t('gl_fuel_v', { p: money(F.super98) }), F.special95 ? t('gl_fuel_s', { p: money(F.special95) }) : ''));
  const co = liveCardOffers().filter((o) => !S.pf.em || (o.emirates || []).includes(S.pf.em));
  if (co.length) out.push(T('#cards', 'gpeach', '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>', t('card_offers'), t('n_offers', { n: co.length }), t('gl_banks', { n: new Set(co.map((o) => o.card)).size })));
  const real = S.stores.filter((x) => !x.hidden && !x.cardOffer && !/^svc-/.test(x.id));
  const near = S.loc ? real.filter((x) => { const r = nearestBranch(x); return r && r.km <= 5; }).length : S.pf.em ? real.filter((x) => branchesIn(x, S.pf.em) > 0).length : 0;
  if (near) out.push(T('#stores', 'gwhite', '<path d="M4 9l1.5-5h13L20 9M4 9h16M4 9v11h16V9M9 20v-6h6v6"/>', t('gl_stores'), t('gl_stores_v', { n: near, a: place }), S.loc ? t('gl_5km') : ''));
  return `<section class="glance" aria-label="${esc(t('gl_aria'))}">${out.join('')}</section>`;
}
// Home: the shopper's list priced at nearby stores, in one line, above the deals.
function listMini() {
  if (typeof computeBasket !== 'function' || !ME.list.some((i) => !i.done)) return '';
  const prev = S.bk; S.bk = 'mine'; let B; try { B = computeBasket(); } finally { S.bk = prev; }
  const n = ME.list.filter((i) => !i.done).length, best = B.perStore[0];
  return `<a class="lmini" href="#compare" data-act="lsfull"><span><span class="lmt">${esc(t('lm_title', { n }))}</span><b>${best ? esc(t('lm_best', { s: sname(best.st), p: money(Math.round(best.total * 100) / 100) })) : esc(t('bk_none'))}</b></span><span class="lmb">${esc(t('nav_compare'))}</span></a>`;
}
function vHome() {
  if (S.pf.q) return dealsPage(t('deals'));
  if (needStart()) return vStart();
  const lo = filterOffers(liveOffers(), { em: S.pf.em });
  const fl = liveFlyers().filter(isStoreFlyer).filter((f) => !S.pf.em || !(f.emirates || []).length || f.emirates.includes(S.pf.em));
  const tab = S.ftab, tc = trendingCounts();
  const sorted = tab === 'latest' ? fl.slice().sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0))
    : tab === 'ending' ? fl.slice().sort((a, b) => String(a.end).localeCompare(String(b.end)))
    : topFlyers(fl);
  const camps = [...new Set(lo.map((o) => o.campaign).filter((c) => c && CAMPAIGNS[c]))];
  const trending = lo.slice().sort((a, b) => (tc.get(b.id) || 0) - (tc.get(a.id) || 0) || promoPct(b) - promoPct(a)).slice(0, 12);
  const mine = lo.filter((o) => ME.fav.includes(o.storeId)).sort((a, b) => promoPct(b) - promoPct(a));
  const ending = lo.filter((o) => left(o.end) <= 1).sort((a, b) => promoPct(b) - promoPct(a));
  const T = (k, l) => `<button class="tab" data-act="ftab" data-k="${k}" aria-pressed="${tab === k}">${esc(t(l))}</button>`;
  return `${storeStrip()}<div class="lay${sideFolded() ? ' folded' : ''}">${sideCats('')}<div class="mainc">
    <div class="phead"><h1>${esc(S.loc && !S.loc.area ? t('gl_today_you') : placeLabel() ? t('gl_today', { a: emName(placeLabel()) }) : t('hero'))}</h1><p class="sub">${esc(t('hero_sub', { n: lo.length, s: new Set(lo.map((o) => o.storeId)).size }))}</p></div>
    ${glance(lo)}
    ${catRail('')}
    ${camps.length ? `<div class="chips">${camps.map((c) => `<a class="chip camp" href="#campaign-${esc(c)}">${esc(CAMPAIGNS[c])}</a>`).join('')}</div>` : ''}
    <section class="sec"><div class="sech"><h2>${esc(t('flyers'))}</h2><div class="tabs2">${T('top', 'top_picks')}${T('latest', 'latest')}${T('ending', 'ending_soon')}</div></div>
      <div class="fgrid">${sorted.length ? sorted.slice(0, 8).map(flyerCard).join('') : `<div class="empty"><b>${esc(t('no_match'))}</b>${esc(t('nothing_yet'))}</div>`}</div>
      ${sorted.length > 8 ? `<p><a class="btn" href="#flyers">${esc(t('see_all'))}</a></p>` : ''}</section>
    ${ME.prevVisit ? rowSection(t('new_since', { n: newSince(lo).length }), newSince(lo), '') : ''}
    ${rowSection(t('your_stores'), mine, '')}
    ${typeof fuelHomeStrip === 'function' ? fuelHomeStrip() : ''}${typeof dsfHomeBanner === 'function' ? dsfHomeBanner() : ''}${typeof goldHomeStrip === 'function' ? goldHomeStrip() : ''}${typeof moneyHomeStrip === 'function' ? moneyHomeStrip() : ''}${typeof autoHomeStrip === 'function' ? autoHomeStrip() : ''}${typeof compareStrip === 'function' ? compareStrip() : ''}
    ${rowSection(t('trending'), trending, 'deals')}
    ${localRow()}
    ${rowSection(t('bulk_deals'), lo.filter(isBulk).sort((a, b) => ((b.deal === 'bulk') - (a.deal === 'bulk')) || promoPct(b) - promoPct(a)), 'bulk')}
    ${rowSection(t('near_expiry'), lo.filter(isExpiry).sort((a, b) => promoPct(b) - promoPct(a)), 'expiry')}
    ${rowSection(t('refurb'), lo.filter(isRefurb).sort((a, b) => promoPct(b) - promoPct(a)), 'refurb')}
    ${rowSection(t('svc_offers'), interleave(liveServiceOffers().filter((o) => !S.pf.em || (o.emirates || []).includes(S.pf.em)).sort((a, b) => promoPct(b) - promoPct(a))), 'services')}
    ${rowSection(t('card_offers'), liveCardOffers().filter((o) => !S.pf.em || (o.emirates || []).includes(S.pf.em)).sort((a, b) => promoPct(b) - promoPct(a)), 'cards')}
    ${rowSection(t('ending_soon'), ending, '')}
  </div></div>`;
}
function vHomeOld() {
  const lo = liveOffers(), stores = new Set(lo.map((o) => o.storeId)).size;
  const head = `<div class="pagehead"><h1>${esc(t('hero'))}</h1><p class="sub">${esc(t('hero_sub', { n: lo.length, s: stores }))}</p></div>${filters()}${chips()}`;
  if (filtered()) return head + results();
  const banners = liveFlyers().filter((f) => f.featured).slice(0, 8);
  const camps = [...new Set(lo.map((o) => o.campaign).filter((c) => c && CAMPAIGNS[c]))];
  const tc = trendingCounts();
  const trending = lo.filter((o) => tc.get(o.id)).sort((a, b) => tc.get(b.id) - tc.get(a.id) || pct(b) - pct(a));
  const fresh = lo.filter((o) => Date.now() - (o.createdAt || 0) < 3 * 864e5).sort((a, b) => b.createdAt - a.createdAt);
  const mine = lo.filter((o) => ME.fav.includes(o.storeId)).sort((a, b) => pct(b) - pct(a));
  const ending = lo.filter((o) => left(o.end) <= 1).sort((a, b) => pct(b) - pct(a));
  return head
    + (banners.length ? `<section class="sec"><div class="banners" id="banners">${banners.map((f) => `<a class="banner" href="#fly-${esc(f.id)}"><img alt="" src="${esc(pageSrc(f.pages[0]))}"><span><b>${esc(storeOf(f.storeId)?.name || '')}</b>${esc(f.title || '')} · ${esc(fmtD(f.start))} – ${esc(fmtD(f.end))}</span></a>`).join('')}</div>${banners.length > 1 ? `<div class="actions" style="justify-content:flex-end;margin-top:6px"><button class="small" data-act="bprev" aria-label="Previous">‹</button><button class="small" data-act="bnext" aria-label="Next">›</button></div>` : ''}</section>` : '')
    + (camps.length ? `<section class="sec"><div class="sech"><h2>${esc(t('seasonal'))}</h2></div><div class="chips">${camps.map((c) => `<a class="chip camp" href="#campaign-${esc(c)}">${esc(CAMPAIGNS[c])}</a>`).join('')}</div></section>` : '')
    + rowSection(t('your_stores'), mine, '')
    + rowSection(t('trending'), trending.length ? trending : lo.slice().sort((a, b) => pct(b) - pct(a)), 'trending')
    + rowSection(t('new_week'), fresh, 'new')
    + (liveFlyers().length ? `<section class="sec"><div class="sech"><h2>${esc(t('latest_flyers'))}</h2><a href="#flyers">${esc(t('see_all'))} ›</a></div><div class="hrow">${liveFlyers().slice(0, 10).map(flyerCard).join('')}</div></section>` : '')
    + rowSection(t('ending_soon'), ending, '')
    + `<section class="sec"><div class="sech"><h2>${esc(t('offers'))}</h2></div>${results()}</section>`;
}
function vTrending() { const tc = trendingCounts(); const r = liveOffers().slice().sort((a, b) => (tc.get(b.id) || 0) - (tc.get(a.id) || 0) || pct(b) - pct(a)); return `<div class="pagehead"><div class="crumbs"><a href="#home">${esc(t('offers'))}</a></div><h1>${esc(t('trending'))}</h1></div>${grid(r)}`; }
function vNew() { const r = liveOffers().slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); return `<div class="pagehead"><div class="crumbs"><a href="#home">${esc(t('offers'))}</a></div><h1>${esc(t('new_week'))}</h1></div>${grid(r)}`; }
function vCategory() { const k = S.route.id; if (!CATKEYS.includes(k)) return notFound(); if (k === 'fuel') return vFuel(); if (k === 'auto') return vAuto(); if (k === 'gold') return vGold(); if (k === 'money') return vMoney(); return dealsPage(catName(k), { cat: k }, k); }
function vEmirate() { const e = EM.find((x) => slug(x) === S.route.id); if (!e) return notFound(); return `<div class="pagehead"><div class="crumbs"><a href="#home">${esc(t('offers'))}</a></div><h1>${esc(e)}</h1></div>${filters(['em'])}${results({ em: e })}`; }
function vCampaign() { const c = S.route.id; if (!CAMPAIGNS[c]) return notFound(); const fl = liveFlyers().filter((f) => f.campaign === c); return `<div class="pagehead"><div class="crumbs"><a href="#home">${esc(t('offers'))}</a></div><h1>${esc(CAMPAIGNS[c])}</h1></div>${fl.length ? `<div class="hrow" style="margin-bottom:16px">${fl.map(flyerCard).join('')}</div>` : ''}${grid(filterOffers(liveOffers(), { campaign: c }))}`; }
function notFound() { return `<div class="pagehead"><h1>${esc(t('no_match'))}</h1><p class="sub"><a href="#home">${esc(t('offers'))}</a></p></div>`; }

// ---------- flyers ----------
function vFlyers() {
  // by location: flyers for the chosen emirate first-class, then the nearest stores first when Near me is on
  const em = S.pf.em, nk = (f) => { const st = storeOf(f.storeId), r = st && S.loc ? nearestBranch(st) : null; return r ? r.km : 1e9; };
  const list = liveFlyers().filter(isStoreFlyer).filter((f) => !em || !(f.emirates || []).length || f.emirates.includes(em)).sort((a, b) => (((b.pages || []).length > 0) - ((a.pages || []).length > 0)) || (S.loc ? nk(a) - nk(b) : 0) || (b.publishedAt || 0) - (a.publishedAt || 0));
  return `${storeStrip()}<div class="phead"><h1>${esc(t('flyers'))}</h1>${hl([[list.length, 'hl_flyers'], [new Set(list.map((f) => f.storeId)).size, 'hl_stores'], [list.reduce((a, f) => a + (f.pages || []).length, 0) || null, 'hl_pages']])}</div>
  <div class="fgrid wide">${list.length ? list.map(flyerCard).join('') : `<div class="empty"><b>${esc(t('no_match'))}</b>${esc(t('nothing_yet'))}</div>`}</div>${extFlyers(list)}`;
}
// stores whose printed flyer lives on their own site: we link to it (pages are shown here only with the store's permission)
function extFlyers(list) {
  const have = new Set(list.filter((f) => (f.pages || []).length).map((f) => f.storeId)), em = S.pf.em;
  const nk = (x) => { const r = nearestBranch(x); return r ? r.km : 1e9; };
  const st = S.stores.filter((x) => !x.hidden && safeUrl(x.flyerUrl) && !have.has(x.id) && (!em || !(x.branches || []).length || branchesIn(x, em) > 0))
    .sort((a, b) => (S.loc ? nk(a) - nk(b) : 0) || (branchesIn(b, em) - branchesIn(a, em)) || String(a.name).localeCompare(b.name));
  if (!st.length) return '';
  return `<section class="sec"><div class="sech"><h2>${esc(t('ext_fly'))}</h2></div><p class="note" style="margin:-4px 0 12px">${esc(t('ext_fly_sub'))}</p><div class="xfgrid">${st.map((x) => { const k = CATCOLOR[catKey(x.cat)], r = S.loc ? nearestBranch(x) : null;
    return `<div class="xfly" style="--k:${k}"><a class="xfh" href="#store-${esc(x.id)}"><i>${mark(x)}</i><b>${esc(sname(x))}</b>${r ? `<span class="kmb">${esc(kmTxt(r.km))}</span>` : ''}</a><span class="note">${esc(x.flyerNote || t('ext_fly_note'))}</span><a class="btn pri" href="${esc(safeUrl(x.flyerUrl))}" target="_blank" rel="noopener nofollow">${esc(t('ext_fly_open', { s: x.name }))} ↗</a></div>`; }).join('')}</div></section>`;
}

function vFly() {
  const f = flyerOf(S.route.id);
  if (!f || flyerState(f) !== 'live') return S.ready ? notFound() : '';
  if ((f.pages || []).length) return vFlyers();
  const st = storeOf(f.storeId), src = safeUrl(f.sourceUrl);
  return `<div class="pagehead"><div class="crumbs"><a href="#flyers">${esc(t('flyers'))}</a> / <a href="#store-${esc(f.storeId)}">${lname(st)}</a></div><h1>${esc(f.title || st?.name || '')}</h1>
    <p class="sub">${lname(st)} · ${esc(fmtD(f.start))} – ${esc(fmtD(f.end))}</p><p class="actions">${safeUrl(st?.flyerUrl) ? `<a class="btn pri" href="${esc(safeUrl(st.flyerUrl))}" target="_blank" rel="noopener nofollow">${esc(t('orig_flyer'))} ↗</a>` : ''}${src ? `<a class="btn${safeUrl(st?.flyerUrl) ? '' : ' pri'}" href="${esc(src)}" target="_blank" rel="noopener nofollow">${esc(t('view_on_store', { s: st?.name || new URL(src).hostname }))} ↗</a>` : ''}</p></div>
    ${grid(filterOffers(liveOffers(), {}).filter((o) => o.flyerId === f.id))}`;
}

// ---------- stores ----------
function vStores() {
  const lo = liveOffers(), cnt = new Map(); for (const o of lo) cnt.set(o.storeId, (cnt.get(o.storeId) || 0) + 1);
  const nk = (x) => { const r = nearestBranch(x); return r ? r.km : 1e9; };
  const shown = S.stores.filter((s) => !s.hidden && !s.cardOffer && !/^svc-/.test(s.id));
  const groups = STORE_GROUPS.map(([k, ic]) => [k, ic, shown.filter((s) => storeGroup(s) === k)]).filter(([, , l]) => l.length);
  const g = groups.some(([k]) => k === S.sgrp) ? S.sgrp : '';
  const list = shown.filter((s) => !g || storeGroup(s) === g).sort((a, b) => (isFav(b.id) - isFav(a.id)) || (S.loc ? nk(a) - nk(b) : 0) || (((cnt.get(b.id) || 0) > 0) - ((cnt.get(a.id) || 0) > 0)) || ((branchesIn(b, S.pf.em) > 0) - (branchesIn(a, S.pf.em) > 0)) || String(a.name).localeCompare(String(b.name)));
  const chip = (v, label, n, on) => `<button class="chip${on ? ' on' : ''}" data-act="sgrp" data-v="${esc(v)}" aria-pressed="${on}">${label} <span>${n}</span></button>`;
  const withOffers = shown.filter((s) => cnt.get(s.id)).length;
  const row = (s) => { const n = cnt.get(s.id) || 0; return `<div class="sto"><a href="#store-${esc(s.id)}" class="grow" style="display:flex;gap:12px;align-items:center;text-decoration:none"><span class="mono" style="--k:${CATCOLOR[catKey(s.cat)]}">${mark(s)}</span><span><b>${esc(sname(s))}</b>${S.loc && nearestBranch(s) ? ` <span class="kmb">${esc(kmTxt(nearestBranch(s).km))}</span>` : ''}<span>${n ? esc(t('live_offers', { n })) : esc((s.branches || []).length ? t('local_store', { n: s.branches.length }) : t('svc_soon'))} · ${esc(STYPES[s.type] || catName(s.cat))}${branchesIn(s, S.pf.em) ? ' · ' + esc(t(branchesIn(s, S.pf.em) === 1 ? 'br_near1' : 'br_near', { n: branchesIn(s, S.pf.em), e: S.pf.em })) : ''}</span></span></a><button class="small ${isFav(s.id) ? 'on' : ''}" data-act="fav" data-s="${esc(s.id)}" aria-pressed="${isFav(s.id)}">${esc(isFav(s.id) ? t('following') : t('follow'))}</button></div>`; };
  const body = g ? `<div class="stores">${list.map(row).join('')}</div>` : groups.map(([k, ic]) => { const l = list.filter((s) => storeGroup(s) === k); return l.length ? `<section class="sec"><div class="sech"><h2>${ic} ${esc(t('sg_' + k))} <span class="note">${l.length}</span></h2></div><div class="stores">${l.map(row).join('')}</div></section>` : ''; }).join('');
  const live = g ? [] : shown.filter((s) => cnt.get(s.id)).sort((a, b) => (S.loc ? nk(a) - nk(b) : 0) || cnt.get(b.id) - cnt.get(a.id));
  const tile = (s) => `<a class="stile" href="#store-${esc(s.id)}"><span class="stl">${mark(s)}</span><b>${esc(sname(s))}</b><span>${esc(t('live_offers', { n: cnt.get(s.id) }))}${S.loc && nearestBranch(s) ? ' · ' + esc(kmTxt(nearestBranch(s).km)) : ''}</span></a>`;
  const top = live.length ? `<section class="sec"><div class="sech"><h2>${esc(t('st_live'))} <span class="note">${live.length}</span></h2></div><div class="stiles">${live.map(tile).join('')}</div></section><div class="sech" style="margin-top:28px"><h2>${esc(t('st_dir'))} <span class="note">${shown.length}</span></h2></div><p class="note" style="margin:-6px 0 12px">${esc(t('st_dir_note'))}</p>` : '';
  return `<div class="pagehead"><h1>${esc(t('stores'))}</h1>${hl([[shown.length, 'hl_stores'], [withOffers, 'hl_with_offers'], [groups.length, 'hl_cats']])}</div>${top}
    <div class="chips" role="group" aria-label="${esc(t('category'))}">${chip('', esc(t('all')), shown.length, !g)}${groups.map(([k, ic, l]) => chip(k, `${ic} ${esc(t('sg_' + k))}`, l.length, g === k)).join('')}</div>
    ${body || `<div class="empty"><b>${esc(t('no_match'))}</b></div>`}`;
}
function branchesBox(s) {
  const em = S.pf.em, all = s.branches || [], loc = safeUrl(s.locator);
  const shown = all.some((b) => !b.nearOnly) ? all.filter((b) => !b.nearOnly) : all; // nearOnly: extra map points used only for distances
  let list = S.loc ? all.filter((b) => b.lat != null).map((b) => Object.assign({ km: kmBetween(S.loc, b) }, b)).sort((a, b) => a.km - b.km).slice(0, 12) : em ? shown.filter((b) => b.emirate === em) : shown;
  if (S.loc && !list.length) list = em ? shown.filter((b) => b.emirate === em) : shown;
  if (!all.length && !loc) return '';
  const row = (b) => `<li class="row"><div class="grow"><b>${esc(b.name)}</b>${b.km != null ? ` <span class="kmb">${esc(kmTxt(b.km))}</span>` : ''}<div class="note">${esc(b.emirate || '')}${b.address ? ' · ' + esc(b.address) : ''}</div>${b.hours ? `<div class="note">${esc(t('hours'))}: ${esc(b.hours)}</div>` : ''}${b.phone ? `<div class="note">${esc(b.phone)}</div>` : ''}</div><a class="btn small" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${b.lat != null ? encodeURIComponent(b.lat + ',' + b.lng) : encodeURIComponent(s.name + ' ' + (b.name || '') + ' ' + (b.address || '') + ' ' + (b.emirate || ''))}">${esc(t('directions'))} ↗</a></li>`;
  const head = S.loc ? t('br_nearest') : em ? t('br_in', { e: em }) : t('br_all');
  const body = list.length ? `<ul class="list" style="margin-top:8px">${list.map(row).join('')}</ul>` : em ? `<p class="note" style="margin-top:8px">${esc(t('br_none', { s: s.name, e: em }))}</p>` : '';
  return `<details class="panel" style="margin:10px 0"${em || S.loc || (s.local && !liveOffers().some((o) => o.storeId === s.id)) ? ' open' : ''}><summary><b>${esc(head)}</b>${list.length ? ` <span class="note">(${esc(t('br_count', { n: list.length }))})</span>` : ''}</summary>${body}${loc ? `<p style="margin-top:8px"><a href="${esc(loc)}" target="_blank" rel="noopener nofollow">${esc(t('br_find', { s: s.name }))} ↗</a></p>` : ''}${all.some((b) => b.osm) ? `<p class="note">${esc(t('osm_credit'))} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p>` : ''}</details>`;
}
// A store's own social pages (Instagram, Facebook, TikTok). Many local stores post their weekly offers only there.
const SOC = { ig: ['Instagram', 'https://www.instagram.com/'], fb: ['Facebook', 'https://www.facebook.com/'], tt: ['TikTok', 'https://www.tiktok.com/@'] };
function socLinks(s, cls) {
  const o = s.social || {}; return Object.keys(SOC).filter((k) => o[k]).map((k) => { const v = String(o[k]).trim(), u = safeUrl(/^https?:/i.test(v) ? v : SOC[k][1] + v.replace(/^@/, '')); return u ? `<a class="btn${cls ? ' ' + cls : ''}" href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(SOC[k][0])} ↗</a>` : ''; }).join('');
}
function vStore() {
  const s = storeOf(S.route.id);
  if (!s || s.hidden) return S.ready ? notFound() : '';
  const fl = liveFlyers().filter((f) => f.storeId === s.id), on = safeUrl(s.online);
  return `${storeStrip(s.id)}<div class="pagehead"><div class="crumbs"><a href="#stores">${esc(t('stores'))}</a></div>
    <div class="actions" style="justify-content:space-between"><h1 class="sth">${window.STORE_LOGOS[s.id] ? `<img class="hlogo" src="${esc(window.STORE_LOGOS[s.id])}" alt="" onerror="this.remove()">` : ''}${esc(sname(s))}</h1><div class="actions">${socLinks(s)}${safeUrl(s.flyerUrl) ? `<a class="btn" href="${esc(safeUrl(s.flyerUrl))}" target="_blank" rel="noopener nofollow">${esc(t('orig_flyer'))} ↗</a>` : ''}${on ? `<a class="btn" href="${esc(on)}" target="_blank" rel="noopener">${esc(t('shop_online'))} ↗</a>` : ''}<button class="${isFav(s.id) ? 'on' : 'pri'}" data-act="fav" data-s="${esc(s.id)}" aria-pressed="${isFav(s.id)}">${esc(isFav(s.id) ? t('following') : t('follow'))}</button></div></div>
    <p class="sub">${esc(STYPES[s.type] || '')}${s.type ? ' · ' : ''}${(s.emirates || []).length === EM.length ? esc(t('all_emirates')) : esc((s.emirates || []).join(', '))}</p></div>
    ${s.local && !liveOffers().some((o) => o.storeId === s.id) ? `<section class="panel" style="margin:10px 0"><b>${esc(t('local_none_t'))}</b><p class="note">${esc(t('local_none'))}</p><div class="actions" style="margin-top:8px">${on ? `<a class="btn small" href="${esc(on)}" target="_blank" rel="noopener nofollow">${esc(t('local_site'))} ↗</a>` : ''}${socLinks(s, 'small')}${window.__STATIC ? '' : `<a class="btn small" href="#partner">${esc(t('local_owner'))}</a>`}</div></section>` : ''}
    ${branchesBox(s)}
    ${fl.length ? `<section class="sec"><div class="sech"><h2>${esc(t('flyers'))}</h2></div><div class="hrow">${fl.map(flyerCard).join('')}</div></section>` : ''}
    ${s.local && !liveOffers().some((o) => o.storeId === s.id) ? '' : filters() + results({ store: s.id })}`;
}

// ---------- offer ----------
function vOffer() {
  const o = offerOf(S.route.id), st = o && storeOf(o.storeId), f = o && flyerOf(o.flyerId);
  if (!o || !st || st.hidden || !f || f.status !== 'published') return S.ready ? notFound() : '';
  const p = pct(o), d = left(o.end), src = safeUrl(o.url || f.sourceUrl), on = safeUrl(st.online), sv = isSaved(o.id), up = ME.up.includes(o.id);
  const lw = lowestWeeks(o), gd = goodDealCount(o.id), elsewhere = sameProductElsewhere(o), hist = priceHistory(o).slice(0, 8);
  const more = filterOffers(liveOffers(), { store: st.id }).filter((x) => x.id !== o.id).slice(0, 8);
  const shareText = `${o.title} AED ${money(o.now)} at ${st.name} (${endsTxt(o.end)}) ${shareLink('offer-' + o.id)}`;
  const rep = S.report === o.id ? `<form class="panel" id="reportForm" style="display:grid;gap:12px;margin-top:12px"><label>${esc(t('report'))}<select id="rreason">${Object.entries(REASON).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label><textarea id="rnote" maxlength="500" placeholder="…"></textarea><div class="actions"><button class="pri" type="submit">${esc(t('report'))}</button><button type="button" data-act="norep">${esc(t('close'))}</button></div></form>`
    : S.report === 'sent' ? `<p class="panel" style="margin-top:12px">✓</p>` : `<button class="ghost" data-act="report" data-o="${esc(o.id)}" style="margin-top:8px">${esc(t('report'))}</button>`;
  return `<div class="pagehead"><div class="crumbs"><a href="#stores">${esc(t('stores'))}</a> / <a href="#store-${esc(st.id)}">${lname(st)}</a></div></div>
  <div class="detail"><div><div class="tile" style="--k:${CATCOLOR[catKey(o.cat)]}">${art(isSvcStore(st) ? Object.assign({ svc: st.type }, o) : o)}${photo(o, st)}${p ? `<span class="tag">-${p}%</span>` : ''}${o.promo ? `<span class="promo">${esc(o.promo)}</span>` : ''}${d < 0 ? `<span class="wm">${esc(t('ended'))}</span>` : ''}</div>${photoCredit(o, st)}</div>
  <div><h1>${esc(o.title)}</h1>
  <div class="price" style="padding-top:12px">${o.now != null ? `<b style="font-size:34px"><small>AED </small>${esc(money(o.now))}</b>` : ''}${p ? `<s style="font-size:18px">AED ${esc(money(o.was))}</s>` : ''}${o.unit ? `<span class="note">${esc(o.unit)}</span>` : ''}</div>
  <div class="actions" style="margin:8px 0">${lw ? `<span class="badge ok">★ ${esc(t('lowest', { w: lw }))}</span>` : ''}${gd ? `<span class="badge">👍 ${gd}</span>` : ''}</div>
  <div class="actions" style="margin:12px 0"><button class="${sv ? 'on' : 'pri'}" data-act="save" data-o="${esc(o.id)}" aria-pressed="${sv}">${sv ? '♥ ' + esc(t('saved')) : '♡ ' + esc(t('save'))}</button>
    ${Number.isInteger(o.page) ? `<button data-act="inflyer" data-f="${esc(f.id)}" data-i="${o.page}">${esc(t('view_flyer'))}</button>` : (f.pages || []).length ? `<button data-act="inflyer" data-f="${esc(f.id)}" data-i="0">${esc(t('view_flyer'))}</button>` : ''}
    <button data-act="up" data-o="${esc(o.id)}" aria-pressed="${up}" class="${up ? 'on' : ''}">👍 ${esc(t('good_deal'))}</button>
    <button data-act="copy" data-v="${esc(shareLink('offer-' + o.id))}">${esc(t('copy_link'))}</button><a class="btn" href="${esc(waLink(shareText))}" target="_blank" rel="noopener">${esc(t('whatsapp'))}</a></div>
  <table class="facts"><tbody>
    <tr><th>${esc(t('store'))}</th><td><a href="#store-${esc(st.id)}">${lname(st)}</a></td></tr>
    ${o.promo ? `<tr><th>${esc(t('promo'))}</th><td>${esc(o.promo)}</td></tr>` : ''}
    ${o.bb ? `<tr><th>${esc(t('bb_label'))}</th><td>${esc(bbTxt(o))}<div class="note">${esc(t('expiry_note'))}</div></td></tr>` : ''}
    ${o.per ? `<tr><th>${esc(t('unit_price'))}</th><td>${esc(o.per)}</td></tr>` : ''}
    <tr><th>${esc(t('valid'))}</th><td>${esc(fmtD(o.start))} – ${esc(fmtD(o.end))} · <span class="${d <= 1 ? 'hot' : ''}">${esc(endsTxt(o.end))}</span></td></tr>
    <tr><th>${esc(t('where'))}</th><td>${o.card ? esc(t('card_note', { b: o.card, e: (o.emirates || []).join(', ') })) : o.auto ? esc(t('online_note')) : (o.emirates || []).length === EM.length ? esc(t('all_emirates')) : esc((o.emirates || []).join(', '))}</td></tr>
    ${isSvcStore(st) ? `<tr><th>${esc(t('category'))}</th><td><a href="#svc-${esc(st.type)}">${esc(svcName(st.type))}</a></td></tr>` : `<tr><th>${esc(t('category'))}</th><td><a href="#category-${esc(catKey(o.cat))}">${esc(catName(o.cat))}</a></td></tr>`}
    ${src ? `<tr><th>${esc(o.card ? t('card_src', { b: o.card }) : t('source'))}</th><td><a href="${esc(src)}" target="_blank" rel="noopener nofollow">${esc(t('open'))} ↗</a></td></tr>` : ''}
    ${on ? `<tr><th>${esc(t('shop_online'))}</th><td><a href="${esc(on)}" target="_blank" rel="noopener">${esc(sname(st))} ↗</a></td></tr>` : ''}
  </tbody></table>${rep}</div></div>
  ${elsewhere.length ? `<section class="sec"><h2>${esc(t('compare'))}</h2>${typeof nearOnlineHtml === 'function' && o.now != null ? nearOnlineHtml([o, ...elsewhere]) : ''}<div class="tbl"><table class="t"><tbody>${elsewhere.map((x) => `<tr><td><a href="#offer-${esc(x.id)}"><b>${esc(x.title)}</b></a><div class="note">${lname(storeOf(x.storeId))} · ${esc(endsTxt(x.end))}${typeof whereTag === 'function' ? whereTag(x) : ''}</div></td><td class="r"><b>AED ${esc(money(x.now))}</b>${o.now != null ? `<div class="note ${x.now < o.now ? 'okc' : ''}">${x.now < o.now ? '−' : x.now > o.now ? '+' : ''}${esc(money(Math.abs(x.now - o.now)))}</div>` : ''}</td></tr>`).join('')}</tbody></table></div><p class="note cmpdisc">${esc(t('cmp_disc'))} <a href="#terms">${esc(t('terms'))}</a></p></section>` : ''}
  ${hist.length > 1 ? `<section class="sec"><h2>${esc(t('history'))}</h2><div class="hist">${hist.map((x) => { const max = Math.max(...hist.map((h) => h.now)); return `<div class="hrowb"><span>${esc(fmtD(x.start))}</span><span class="bar"><i style="width:${Math.round((x.now / max) * 100)}%;${x.id === o.id ? 'background:var(--red)' : ''}"></i></span><b>AED ${esc(money(x.now))}</b></div>`; }).join('')}</div></section>` : ''}
  ${more.length ? `<section class="sec"><h2>${esc(t('more_from', { store: sname(st) }))}</h2><div class="hrow">${more.map(card).join('')}</div></section>` : ''}`;
}

// ---------- coupons & events ----------
function vCoupons() {
  const list = S.coupons.filter((c) => !c.expires || left(c.expires) >= 0).filter((c) => !storeOf(c.storeId)?.hidden).sort((a, b) => String(a.expires || '9').localeCompare(String(b.expires || '9')));
  return `<div class="pagehead"><div class="actions" style="justify-content:space-between"><h1>${esc(t('coupons_title'))}</h1><a class="btn" href="#events">${esc(t('events'))}</a></div>${hl([[list.length, 'hl_coupons'], [new Set(list.map((c) => c.storeId)).size, 'hl_stores']])}</div>
  <div class="cgrid">${list.length ? list.map((c) => { const st = storeOf(c.storeId), u = safeUrl(c.url); return `<div class="coupon"><div class="cl1">${st ? `<a class="cpl" href="#store-${esc(st.id)}" title="${esc(sname(st))}"><span class="mono" style="--k:${CATCOLOR[catKey(st.cat)]}">${mark(st)}</span></a>` : ''}<b class="disc">${esc(c.discount || '')}</b><span>${esc(sname(st))}</span></div><div class="grow"><h3>${esc(c.title)}</h3>${c.terms ? `<p class="note">${esc(c.terms)}</p>` : ''}<p class="note">${c.expires ? esc(t('expires', { d: fmtD(c.expires) })) : ''}</p>
    <div class="actions">${c.code ? `<button class="code" data-act="copy" data-v="${esc(c.code)}" data-m="${esc(t('copied'))}">${esc(c.code)} · ${esc(t('copy_code'))}</button>` : `<span class="note">${esc(t('no_code'))}</span>`}${u ? `<a class="btn small" href="${esc(u)}" target="_blank" rel="noopener">${esc(t('shop_online'))} ↗</a>` : ''}</div></div></div>`; }).join('') : `<div class="empty"><b>${esc(t('no_coupons'))}</b></div>`}</div>`;
}
function vEvents() {
  const list = S.events.filter((e) => !e.end || left(e.end) >= 0).sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
  return `<div class="pagehead"><div class="crumbs"><a href="#coupons">${esc(t('coupons'))}</a></div><h1>${esc(t('events'))}</h1></div>
  <div class="cgrid">${list.length ? list.map((e) => { const u = safeUrl(e.url); return `<div class="coupon"><div class="cl1"><b class="disc">${e.kind === 'contest' ? '🏆' : '📅'}</b><span>${esc(storeOf(e.storeId)?.name || '')}</span></div><div class="grow"><h3>${esc(e.title)}</h3><p class="note">${esc(fmtD(e.start))}${e.end ? ' – ' + esc(fmtD(e.end)) : ''}</p>${e.details ? `<p>${esc(e.details)}</p>` : ''}${u ? `<a class="btn small" href="${esc(u)}" target="_blank" rel="noopener">${esc(t('open'))} ↗</a>` : ''}</div></div>`; }).join('') : `<div class="empty"><b>${esc(t('no_events'))}</b></div>`}</div>`;
}

// ---------- shopping list ----------
function bestStore() {
  const items = ME.list.filter((i) => !i.done); if (!items.length) return null;
  const per = new Map();
  for (const it of items) {
    const base = it.offerId ? offerOf(it.offerId) : null;
    const cands = base ? [base, ...sameProductElsewhere(base)].filter((x) => isLive(x)) : dealsForText(it.text);
    const byStore = new Map();
    for (const c of cands) if (c.now != null && (!byStore.has(c.storeId) || c.now < byStore.get(c.storeId).now)) byStore.set(c.storeId, c);
    for (const [sid, c] of byStore) { const e = per.get(sid) || { n: 0, t: 0 }; e.n++; e.t += c.now; per.set(sid, e); }
  }
  let best = null;
  for (const [sid, e] of per) if (!best || e.n > best.n || (e.n === best.n && e.t < best.t)) best = { sid, ...e };
  return best && { ...best, m: items.length };
}
// Your list priced at each store: reuses the basket's matching (sizes, staples) in "my list" mode.
function listAtStores() {
  if (typeof computeBasket !== 'function' || !ME.list.some((i) => !i.done)) return '';
  const prev = S.bk; S.bk = 'mine'; let B; try { B = computeBasket(); } finally { S.bk = prev; }
  const m = B.items.length, sp = B.split.filter(Boolean), spN = new Set(sp.map((p) => p.o.storeId)).size;
  if (!B.perStore.length) return `<div class="panel best"><h2>${esc(t('ls_title'))}</h2><p class="note">${esc(t('bk_none'))}</p></div>`;
  const row = (x) => `<li class="row"><div class="grow"><b>${lname(x.st)}</b><div class="note">${esc(t('bk_found', { n: x.n, m }))}${x.km != null ? ' · ' + esc(kmTxt(x.km)) : ''}</div></div><b>AED ${esc(money(Math.round(x.total * 100) / 100))}</b></li>`;
  return `<div class="panel best"><h2>${esc(t('ls_title'))}</h2><p class="note">${esc(t('ls_sub', { e: S.loc ? (S.loc.area ? placeLabel() : t('bk_you')) : S.pf.em || t('all_uae') }))}</p>
    <ul class="list">${B.perStore.slice(0, 4).map(row).join('')}</ul>
    ${sp.length ? `<p class="note" style="margin-top:8px">${esc(t('ls_split', { n: sp.length, m, k: spN, t: money(Math.round(sp.reduce((s2, p) => s2 + p.cost, 0) * 100) / 100) }))}</p>` : ''}
    <button class="small" data-act="lsfull" style="margin-top:8px">${esc(t('ls_full'))}</button></div>`;
}
function vList() {
  const groups = new Map();
  for (const it of ME.list) { const k = catKey(it.cat || (it.offerId && offerOf(it.offerId)?.cat) || 'groc'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  const b = bestStore();
  const text = ME.list.filter((i) => !i.done).map((i) => { const o = i.offerId && offerOf(i.offerId); return '• ' + i.text + (o ? ` – AED ${money(o.now)} @ ${storeOf(o.storeId)?.name || ''}` : ''); }).join('\n');
  return `<div class="pagehead"><h1>${esc(t('list_title'))}</h1><p class="note">${esc(meMode === 'account' ? t('stored_acct') : t('stored_here'))}</p></div>
  <div class="cols"><section>
    <form class="actions" id="listForm" style="flex-wrap:nowrap"><input id="litem" placeholder="${esc(t('add_item'))}" maxlength="80"><button class="pri" type="submit">${esc(t('add'))}</button></form>
    ${ME.list.length ? [...groups.entries()].map(([k, items]) => `<h3 class="aisle" style="--k:${CATCOLOR[k]}"><i></i>${esc(catName(k))}</h3><ul class="list">${items.map((it) => { const o = it.offerId && offerOf(it.offerId); const live = o && isLive(o); const deals = !o ? dealsForText(it.text).slice(0, 3) : [];
      return `<li class="row li ${it.done ? 'done' : ''}"><input class="tick" type="checkbox" data-act="ltick" data-l="${esc(it.id)}" ${it.done ? 'checked' : ''} aria-label="${esc(it.text)}"><div class="grow"><b>${esc(it.text)}</b>${o ? `<div class="note">${live ? `<a href="#offer-${esc(o.id)}">AED ${esc(money(o.now))} · ${lname(storeOf(o.storeId))} · ${esc(endsTxt(o.end))}</a>` : `<span class="hot">${esc(t('ended'))}</span>`}</div>` : `<div class="note">${deals.length ? esc(t('deals_for')) + ': ' + deals.map((x) => `<a href="#offer-${esc(x.id)}">${lname(storeOf(x.storeId))} AED ${esc(money(x.now))}</a>`).join(' · ') : esc(t('no_deals'))}</div>`}</div><button class="ghost small" data-act="ldel" data-l="${esc(it.id)}" aria-label="${esc(t('remove'))}">✕</button></li>`; }).join('')}</ul>`).join('')
      : `<div class="empty" style="margin-top:12px"><b>${esc(t('list_empty'))}</b></div>`}
    ${ME.list.length ? `<div class="actions" style="margin-top:12px"><button class="small" data-act="lclear">${esc(t('clear_done'))}</button><button class="small" data-act="copy" data-v="${esc(text)}">${esc(t('copy_link'))}</button><a class="btn small" href="${esc(waLink(t('list_title') + ':\n' + text))}" target="_blank" rel="noopener">${esc(t('share_list'))} · ${esc(t('whatsapp'))}</a></div>` : ''}
  </section><aside>
    ${typeof quickLists === 'function' ? quickLists() : ''}
    ${listAtStores()}
    <div class="panel"><h2>${esc(t('watches'))}</h2><form class="actions" id="watchForm" style="flex-wrap:nowrap"><input id="witem" placeholder="${esc(t('watch_ph'))}" maxlength="60"><button type="submit">${esc(t('watch'))}</button></form>
      <ul class="list" style="margin-top:10px">${ME.watches.map((w) => { const n = filterOffers(liveOffers(), { q: w }).length; return `<li class="row"><a class="grow" href="#home" data-act="wsearch" data-w="${esc(w)}"><b>${esc(w)}</b> <span class="note">${esc(t('matches', { n }))}</span></a><button class="ghost small" data-act="wdel" data-w="${esc(w)}">✕</button></li>`; }).join('')}</ul></div>
  </aside></div>`;
}

// ---------- wallet ----------
function vWallet() {
  const sc = S.cardShow && ME.cards.find((c) => c.id === S.cardShow);
  return `<div class="pagehead"><h1>${esc(t('wallet'))}</h1><p class="note">${esc(meMode === 'account' ? t('stored_acct') : t('stored_here'))}</p></div>
  ${sc ? `<div class="panel cardshow"><div class="actions" style="justify-content:space-between"><h2>${esc(sc.store)}</h2><button data-act="cardhide">${esc(t('close'))}</button></div>${ean13Svg(sc.number) || ''}<p class="cardnum">${esc(sc.number)}</p><p class="note">${esc(sc.name || '')} · ${esc(t('show_card'))}</p></div>` : ''}
  <div class="cols"><section class="panel"><h2>${esc(t('cards'))}</h2>
    <div class="cards">${ME.cards.map((c) => `<div class="lcard"><button class="lc" data-act="cardshow" data-c="${esc(c.id)}"><b>${esc(c.store)}</b><span>•••• ${esc(String(c.number).slice(-4))}</span></button><button class="ghost small" data-act="carddel" data-c="${esc(c.id)}" aria-label="${esc(t('remove'))}">✕</button></div>`).join('')}</div>
    <form id="cardForm" class="form" style="margin-top:12px"><label>${esc(t('card_store'))}<input id="cstore" required maxlength="40"></label><label>${esc(t('card_number'))}<input id="cnum" required maxlength="30" inputmode="numeric"></label><label class="full">${esc(t('note'))}<input id="cname" maxlength="40"></label><div class="full"><button class="pri" type="submit">${esc(t('add_card'))}</button></div></form>
  </section><section class="panel"><h2>${esc(t('receipts'))}</h2>
    <ul class="list">${ME.receipts.slice().sort((a, b) => String(a.warrantyEnd || '9').localeCompare(String(b.warrantyEnd || '9'))).map((r) => { const d = left(r.warrantyEnd); return `<li class="row"><div class="grow"><b>${esc(r.item)}</b><div class="note">${esc(r.store || '')} · ${esc(fmtD(r.date))}${r.amount ? ' · AED ' + esc(money(r.amount)) : ''}</div>${r.warrantyEnd ? `<div class="note ${d != null && d <= 30 ? 'hot' : ''}">${esc(t('warranty_end'))}: ${esc(fmtD(r.warrantyEnd))}</div>` : ''}${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}</div><button class="ghost small" data-act="rdel" data-r="${esc(r.id)}" aria-label="${esc(t('remove'))}">✕</button></li>`; }).join('')}</ul>
    <form id="receiptForm" class="form" style="margin-top:12px"><label>${esc(t('item'))}<input id="ritem" required maxlength="60"></label><label>${esc(t('store'))}<input id="rstore" maxlength="40"></label><label>${esc(t('date'))}<input id="rdate" type="date" value="${T}"></label><label>${esc(t('amount'))}<input id="ramount" inputmode="decimal"></label><label>${esc(t('warranty_end'))}<input id="rwar" type="date"></label><label>${esc(t('note'))}<input id="rnote2" maxlength="80"></label><div class="full"><button class="pri" type="submit">${esc(t('add_receipt'))}</button></div></form>
  </section></div>`;
}

// ---------- inbox ----------
function vInbox() {
  const list = notifications(), seen = S.inboxSeenBefore ?? ME.seen;
  return `<div class="pagehead"><h1>${esc(t('inbox'))}</h1></div><div class="panel" style="max-width:760px">${list.length ? `<ul class="list">${list.map((n) => `<li class="row"><a class="grow" href="${esc(n.href)}">${n.ts > seen ? '<span class="dot"></span> ' : ''}${esc(n.text)}</a></li>`).join('')}</ul>` : `<p class="note">${esc(t('caught_up'))}</p>`}
  <p class="note" style="margin-top:14px">${esc(t('your_stores'))}: ${ME.fav.map((id) => lname(storeOf(id))).filter(Boolean).join(' ') || '—'} · ${esc(t('watches'))}: ${ME.watches.map(esc).join(', ') || '—'}</p></div>`;
}

// ---------- shopper events ----------
async function shopSubmit(e) {
  const id = e.target.id;
  if (id === 'searchForm') { render(true); return true; }
  if (id === 'listForm') { const v = $('#litem').value.trim(); if (v) { const d = dealsForText(v)[0]; setMe({ list: [{ id: uid(), text: v.slice(0, 80), offerId: null, cat: d?.cat || 'groc', done: false }, ...ME.list] }); render(true); $('#litem')?.focus(); } return true; }
  if (id === 'watchForm') { const v = $('#witem').value.trim().slice(0, 60); if (v && !ME.watches.includes(v)) { setMe({ watches: [...ME.watches, v] }); render(true); } return true; }
  if (id === 'cardForm') { const n = $('#cnum').value.replace(/\s+/g, ''); setMe({ cards: [...ME.cards, { id: uid(), store: $('#cstore').value.trim().slice(0, 40), number: n.slice(0, 30), name: $('#cname').value.trim().slice(0, 40) }] }); render(true); return true; }
  if (id === 'receiptForm') { setMe({ receipts: [...ME.receipts, { id: uid(), item: $('#ritem').value.trim().slice(0, 60), store: $('#rstore').value.trim().slice(0, 40), date: $('#rdate').value, amount: num($('#ramount').value), warrantyEnd: $('#rwar').value, note: $('#rnote2').value.trim().slice(0, 80) }] }); render(true); return true; }
  if (id === 'rpForm') {
    const r = { reason: $('#rpr').value, item: $('#rpi').value.trim().slice(0, 200), msg: $('#rpm').value.trim().slice(0, 1000), contact: $('#rpc').value.trim().slice(0, 120) };
    if (!r.msg) return true;
    const o = S.rq && S.rq.offer ? offerOf(S.rq.offer) : null;
    if (window.__STATIC || !S.db) {
      const subj = `[Offer Souq] ${t('rp_r_' + r.reason)}: ${r.item}`.slice(0, 150), body = `${t('rp_reason')}: ${t('rp_r_' + r.reason)}\n${t('rp_item')}: ${r.item}\n${o ? 'Offer id: ' + o.id + '\n' : ''}${t('rp_contact')}: ${r.contact}\n\n${r.msg}`;
      const url = window.CONTACT_EMAIL ? `mailto:${window.CONTACT_EMAIL}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}` : `https://github.com/hashmianwaar-ship-it/offer-souq/issues/new?title=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
      window.open(url, '_blank', 'noopener'); S.rqSent = true; render(true); return true;
    }
    try { await S.db.collection('reports').add({ offerId: o ? o.id : '', offerTitle: r.item, reason: r.reason, note: (r.msg + (r.contact ? ' — ' + r.contact : '')).slice(0, 1200), resolved: false, createdAt: Date.now() }); S.rqSent = true; render(true); }
    catch (err) { toast(dbErr(err), true); }
    return true;
  }
  if (id === 'reportForm') {
    const o = offerOf(S.report); if (!o || !S.db) return true;
    try { await S.db.collection('reports').add({ offerId: o.id, offerTitle: o.title, reason: $('#rreason').value, note: $('#rnote').value.trim().slice(0, 500), resolved: false, createdAt: Date.now() }); S.report = 'sent'; render(true); }
    catch (err) { toast(err?.code === 'invalid_argument' ? 'Reporting needs Contributor access to this pilot.' : dbErr(err), true); }
    return true;
  }
  return false;
}
function shopChange(t0) {
  if (t0.id === 'lang') { LANG = t0.value; setMe({ lang: LANG }); render(true); return true; }
  if (t0.id === 'fcat') { S.pf.cat = t0.value; render(true); return true; }
  if (t0.id === 'fem') { S.pf.em = t0.value; setArea(''); setMe({ em: t0.value, area: '' }); render(true); return true; }
  if (t0.id === 'ftype') { S.pf.type = t0.value; render(true); return true; }
  if (t0.id === 'fsort') { S.pf.sort = t0.value; render(true); return true; }
  if (t0.id === 'fmin') { S.pf.min = Number(t0.value) || 0; render(true); return true; }
  return false;
}
async function shopClick(a, b) {
  if (a === 'save') { toggleSave(b.dataset.o); render(true); return true; }
  if (a === 'ftab') { S.ftab = b.dataset.k; render(true); return true; }
  if (a === 'fav') { toggleFav(b.dataset.s); render(true); return true; }
  if (a === 'cat') { S.pf.cat = b.dataset.c; render(true); return true; }
  if (a === 'claim') { S.claim = { name: b.dataset.n, type: b.dataset.c, em: b.dataset.e }; location.hash = '#partner'; return true; }
  if (a === 'nearme') { askLocation(); return true; }
  if (a === 'cbank') { S.cardBank = b.dataset.v; S.cardKind = ''; render(true); return true; }
  if (a === 'sgrp') { S.sgrp = b.dataset.v; render(true); return true; }
  if (a === 'rkind') { S.refKind = b.dataset.v; render(true); return true; }
  if (a === 'ckind') { S.cardKind = b.dataset.v; render(true); return true; }
  if (a === 'nearoff') { if (S.loc && S.loc.area) setMe({ area: '' }); S.loc = null; nearestCache.clear(); render(true); return true; }
  if (a === 'clear') { const hadQ = !!S.pf.q; S.pf = { q: '', cat: '', em: '', type: '', min: 0, sort: 'discount' }; if (hadQ) clearSearch(); else render(true); return true; }
  if (a === 'up') { const id = b.dataset.o; setMe({ up: ME.up.includes(id) ? ME.up.filter((x) => x !== id) : [...ME.up, id] }); render(true); return true; }
  if (a === 'copy') { await copyText(b.dataset.v, b.dataset.m); return true; }
  if (a === 'inflyer') { openViewer(b.dataset.f, +b.dataset.i || 0); return true; }
  if (a === 'report') { if (window.__STATIC) { S.rq = { offer: b.dataset.o }; S.rqSent = false; location.hash = 'report'; return true; } S.report = b.dataset.o; render(true); return true; }
  if (a === 'norep') { S.report = null; render(true); return true; }
  if (a === 'ltick') { setMe({ list: ME.list.map((i) => (i.id === b.dataset.l ? { ...i, done: b.checked } : i)) }); render(true); return true; }
  if (a === 'ldel') { const it = ME.list.find((i) => i.id === b.dataset.l); setMe({ list: ME.list.filter((i) => i.id !== b.dataset.l), saved: it?.offerId ? ME.saved.filter((x) => x !== it.offerId) : ME.saved }); render(true); return true; }
  if (a === 'lclear') { setMe({ list: ME.list.filter((i) => !i.done) }); render(true); return true; }
  if (a === 'wdel') { setMe({ watches: ME.watches.filter((w) => w !== b.dataset.w) }); render(true); return true; }
  if (a === 'wsearch') { S.pf = { ...S.pf, q: b.dataset.w }; return false; }
  if (a === 'cardshow') { S.cardShow = b.dataset.c; render(true); scrollTo({ top: 0 }); return true; }
  if (a === 'cardhide') { S.cardShow = null; render(true); return true; }
  if (a === 'carddel') { setMe({ cards: ME.cards.filter((c) => c.id !== b.dataset.c) }); render(true); return true; }
  if (a === 'rdel') { setMe({ receipts: ME.receipts.filter((r) => r.id !== b.dataset.r) }); render(true); return true; }
  if (a === 'bprev' || a === 'bnext') { const el = $('#banners'); if (el) el.scrollBy({ left: (a === 'bnext' ? 1 : -1) * el.clientWidth * (document.documentElement.dir === 'rtl' ? -1 : 1), behavior: 'smooth' }); return true; }
  return false;
}

// Feedback button (every page): opens the report form set to "Suggestion or feedback", noting the page it came from.
document.addEventListener('click', (e) => { const b = e.target.closest('[data-fb]'); if (!b) return; e.preventDefault(); S.rq = { reason: 'idea', page: (location.hash || '#home').slice(1) || 'home' }; S.rqSent = false; location.hash = 'report'; });

document.addEventListener('click', (e) => { if (!e.target.closest('[data-act="lsfull"]')) return; e.preventDefault(); S.bk = 'mine'; location.hash = 'compare'; setTimeout(() => document.getElementById('basket')?.scrollIntoView({ behavior: 'smooth' }), 400); });
