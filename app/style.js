// Jewellery, abayas & accessories: offers from fashion-jewellery and abaya stores, the stores themselves, and a finder
// for abaya and accessories shops mapped on OpenStreetMap (app/style.json, loaded on first visit).

const STYLE_KINDS = [['fashacc', '💍'], ['abaya', '🧕']];
// Abaya and accessories sections of big stores we already list (their own category pages).
const STYLE_SHOPS = [['namshi', 'https://www.namshi.com/uae-en/abayas-modestwear/'], ['centrepoint', 'https://www.centrepointstores.com/ae/en/c/women-arabicclothing-abayas']];
const styleStores = (k) => S.stores.filter((s) => !s.hidden && (k ? s.type === k : STYLE_KINDS.some(([x]) => x === s.type)));
let _styleLoading = false;
function styleLoad() {
  if (window.STYLE || _styleLoading) return; _styleLoading = true;
  fetch('style.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { window.STYLE = j || { places: [] }; render(true); }).catch(() => { window.STYLE = { places: [] }; render(true); });
}

function vStyle() {
  styleLoad();
  const f = S.sy || (S.sy = { kind: '' });
  const ids = new Set(styleStores().map((s) => s.id));
  const offers = liveServiceOffers().concat(liveCardOffers(), liveOffers()).filter((o) => ids.has(o.storeId));
  const em = S.pf.em;
  const rows = window.STYLE ? (window.STYLE.places || []).map(([name, kind, emirate, lat, lng, phone, web, store]) => ({ name, kind, emirate, lat, lng, phone, web, store }))
    .filter((b) => (!em || b.emirate === em) && (!f.kind || b.kind === f.kind)).map((b) => ({ b, km: S.loc ? kmBetween(S.loc, b) : null })) : null;
  if (rows && S.loc) rows.sort((a, b) => a.km - b.km);
  const shown = rows ? rows.slice(0, S.syMore ? 300 : 30) : [];
  const st = (id) => S.stores.find((s) => s.id === id);
  const tiles = (list) => `<div class="aushops">${list.map((s) => `<a class="aushop" href="#store-${esc(s.id)}">${mark(s)}<span>${esc(sname(s))}</span></a>`).join('')}</div>`;
  const card = ({ b, km }) => { const s = b.store && st(b.store);
    return `<li class="frow">${s ? `<a class="fmark" href="#store-${esc(s.id)}" aria-label="${esc(sname(s))}">${mark(s)}</a>` : `<span class="fmark aukind" aria-hidden="true">${(STYLE_KINDS.find((k) => k[0] === b.kind) || ['', '🛍️'])[1]}</span>`}<div class="grow"><b>${esc(b.name)}</b>
      <div class="note">${esc(t('sy_k_' + b.kind))} · ${esc([areaNear(b), b.emirate].filter(Boolean).join(', '))}${km != null ? ' · ' + esc(km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') : ''}</div>
      ${b.phone ? `<div class="note"><a href="tel:${esc(b.phone.replace(/[^+\d]/g, ''))}">${esc(b.phone)}</a></div>` : ''}</div>
      <a class="btn small" href="https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}" target="_blank" rel="noopener nofollow">${esc(t('fu_directions'))}</a></li>`; };
  const big = STYLE_SHOPS.map(([id, url]) => { const s = st(id); return s ? `<a class="aushop" href="${esc(safeUrl(url))}" target="_blank" rel="noopener nofollow">${mark(s)}<span>${esc(sname(s))}</span></a>` : ''; }).join('');
  return `<div class="pagehead"><h1>${esc(t('sy_title'))}</h1><p class="sub">${esc(t('sy_sub'))}</p></div>
    ${offers.length ? `<section class="sec"><div class="sech"><h2>${esc(t('sy_offers'))}</h2><span class="note">${esc(t('n_offers', { n: offers.length }))}</span></div>${grid(offers.slice(0, 24), '')}</section>` : ''}
    <section class="sec"><div class="sech"><h2>${esc(t('sy_k_fashacc'))}</h2></div>${tiles(styleStores('fashacc'))}</section>
    <section class="sec"><div class="sech"><h2>${esc(t('sy_k_abaya'))}</h2></div>${tiles(styleStores('abaya'))}${big ? `<p class="note" style="margin-top:10px">${esc(t('sy_big'))}</p><div class="aushops">${big}</div>` : ''}</section>
    <section class="sec"><div class="sech"><h2>${esc(t('sy_find'))}</h2>${rows ? `<span class="note">${esc(t('au_count', { n: rows.length }))}</span>` : ''}</div>
      ${svcNearbyHint()}
      <div class="chips" role="group"><button class="chip ${!f.kind ? 'on' : ''}" data-act="syKind" data-k="">${esc(t('all'))}</button>${STYLE_KINDS.map(([k, i]) => `<button class="chip ${f.kind === k ? 'on' : ''}" data-act="syKind" data-k="${k}" aria-pressed="${f.kind === k}">${i} ${esc(t('sy_k_' + k))}</button>`).join('')}</div>
      ${!rows ? `<p class="note">${esc(t('au_loading'))}</p>` : rows.length ? `<ul class="list fuel">${shown.map(card).join('')}</ul>${rows.length > shown.length ? `<p><button data-act="syMore">${esc(t('fu_more', { n: rows.length - shown.length }))}</button></p>` : ''}` : `<p class="note">${esc(t('fu_none'))}</p>`}
      <p class="note">${esc(t('au_osm'))}</p></section>`;
}

function styleClick(a, b) {
  if (a === 'syKind') { (S.sy || (S.sy = { kind: '' })).kind = b.dataset.k; S.syMore = false; render(true); return true; }
  if (a === 'syMore') { S.syMore = true; render(true); return true; }
  return false;
}
