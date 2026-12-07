// Car care & parts: offers from service chains, tyre shops and car washes, plus a finder for every workshop, tyre shop,
// spare-parts / accessories shop and car wash mapped on OpenStreetMap (app/auto.json, loaded on first visit).

const AUTO_KINDS = [['service', '🔧'], ['tyres', '🛞'], ['parts', '⚙️'], ['wash', '🚿'], ['moto', '🏍️']];
const AUTO_TYPES = ['autocare', 'autoparts', 'carwash', 'motoparts'];
// Car sections of big stores we already list (their own category pages).
const AUTO_SHOPS = [['noon', 'https://www.noon.com/uae-en/automotive/'], ['amazon-ae', 'https://www.amazon.ae/s?i=automotive'], ['sharaf-dg', 'https://uae.sharafdg.com/c/automobile/']];
const autoStores = () => S.stores.filter((s) => s.cat === 'auto' && !s.hidden);
let _autoLoading = false;
function autoLoad() {
  if (window.AUTO || _autoLoading) return; _autoLoading = true;
  fetch('auto.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { window.AUTO = j || { places: [] }; render(true); }).catch(() => { window.AUTO = { places: [] }; render(true); });
}

function autoPlaces() {
  const f = S.au || (S.au = { kind: '', chain: '', q: '' });
  const em = S.pf.em, q = f.q.trim().toLowerCase(), rows = [];
  for (const p of (window.AUTO || {}).places || []) {
    const [name, kind, emirate, lat, lng, phone, web, store] = p;
    if (em && emirate !== em) continue;
    if (f.kind && kind !== f.kind) continue;
    if (f.chain && store !== f.chain) continue;
    if (q && !name.toLowerCase().includes(q)) continue;
    const b = { name, kind, emirate, lat, lng, phone, web, store };
    rows.push({ b, km: S.loc ? kmBetween(S.loc, b) : null });
  }
  if (S.loc) rows.sort((a, b) => a.km - b.km);
  return rows;
}

function autoHomeStrip() {
  const n = autoStores().length; if (!n) return '';
  return `<a class="fuelstrip autostrip" href="#auto"><span aria-hidden="true">🔧</span><span>${esc(t('au_strip'))}</span><b>${esc(t('au_find'))}</b></a>`;
}

function vAuto() {
  autoLoad();
  const f = S.au || (S.au = { kind: '', chain: '', q: '' });
  const chains = autoStores().filter((s) => (s.branches || []).length).sort((a, b) => b.branches.length - a.branches.length);
  const ids = new Set(autoStores().map((s) => s.id));
  const offers = liveServiceOffers().concat(liveCardOffers(), liveOffers()).filter((o) => ids.has(o.storeId) || o.cat === 'auto');
  const rows = window.AUTO ? autoPlaces() : null, shown = rows ? rows.slice(0, S.auMore ? 400 : 40) : [];
  const st = (id) => S.stores.find((s) => s.id === id);
  const card = ({ b, km }) => { const s = b.store && st(b.store);
    return `<li class="frow">${s ? `<a class="fmark" href="#store-${esc(s.id)}" aria-label="${esc(sname(s))}">${mark(s)}</a>` : `<span class="fmark aukind" aria-hidden="true">${(AUTO_KINDS.find((k) => k[0] === b.kind) || ['', '🔧'])[1]}</span>`}<div class="grow"><b>${esc(b.name)}</b>
      <div class="note">${esc(t('au_k_' + b.kind))} · ${esc([areaNear(b), b.emirate].filter(Boolean).join(', '))}${km != null ? ' · ' + esc(km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') : ''}</div>
      ${b.phone || b.web ? `<div class="note">${b.phone ? `<a href="tel:${esc(b.phone.replace(/[^+\d]/g, ''))}">${esc(b.phone)}</a>` : ''}${b.phone && b.web ? ' · ' : ''}${b.web ? `<a href="${esc(safeUrl(b.web))}" target="_blank" rel="noopener nofollow">${esc(t('au_site'))}</a>` : ''}</div>` : ''}</div>
      <a class="btn small" href="https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}" target="_blank" rel="noopener nofollow">${esc(t('fu_directions'))}</a></li>`; };
  const shops = AUTO_SHOPS.map(([id, url]) => { const s = st(id); return s ? `<a class="aushop" href="${esc(safeUrl(url))}" target="_blank" rel="noopener nofollow">${mark(s)}<span>${esc(sname(s))}</span></a>` : ''; }).join('');
  const online = autoStores().filter((s) => !(s.branches || []).length);
  return `<div class="pagehead"><h1>${esc(t('au_title'))}</h1><p class="sub">${esc(t('au_sub'))}</p></div>
    ${offers.length ? `<section class="sec"><div class="sech"><h2>${esc(t('au_offers'))}</h2><span class="note">${esc(t('n_offers', { n: offers.length }))}</span></div>${grid(offers.slice(0, S.auAllOffers ? 120 : 12), '')}${offers.length > 12 && !S.auAllOffers ? `<p><button data-act="auAllOffers">${esc(t('fu_more', { n: offers.length - 12 }))}</button></p>` : ''}</section>` : ''}
    ${online.length ? `<section class="sec"><div class="sech"><h2>${esc(t('au_online'))}</h2></div><div class="aushops">${online.map((s) => `<a class="aushop" href="#store-${esc(s.id)}">${mark(s)}<span>${esc(sname(s))}</span></a>`).join('')}</div></section>` : ''}
    ${shops ? `<section class="sec"><div class="sech"><h2>${esc(t('au_big'))}</h2></div><div class="aushops">${shops}</div></section>` : ''}
    <section class="sec"><div class="sech"><h2>${esc(t('au_find_title'))}</h2>${rows ? `<span class="note">${esc(t('au_count', { n: rows.length }))}</span>` : ''}</div>
      ${svcNearbyHint()}
      <div class="chips" role="group" aria-label="${esc(t('au_need'))}"><button class="chip ${!f.kind ? 'on' : ''}" data-act="auKind" data-k="">${esc(t('all'))}</button>${AUTO_KINDS.map(([k, i]) => `<button class="chip ${f.kind === k ? 'on' : ''}" data-act="auKind" data-k="${k}" aria-pressed="${f.kind === k}">${i} ${esc(t('au_k_' + k))}</button>`).join('')}</div>
      ${chains.length ? `<div class="chips" role="group" aria-label="${esc(t('fu_brand'))}"><button class="chip ${!f.chain ? 'on' : ''}" data-act="auChain" data-c="">${esc(t('au_any'))}</button>${chains.map((s) => `<button class="chip ${f.chain === s.id ? 'on' : ''}" data-act="auChain" data-c="${esc(s.id)}">${esc(sname(s))} <small>${s.branches.length}</small></button>`).join('')}</div>` : ''}
      <div class="auq"><input type="search" id="auQ" aria-label="${esc(t('au_search'))}" placeholder="${esc(t('au_search'))}" value="${esc(f.q)}" autocomplete="off"></div>
      ${!rows ? `<p class="note">${esc(t('au_loading'))}</p>` : rows.length ? `<ul class="list fuel">${shown.map(card).join('')}</ul>${rows.length > shown.length ? `<p><button data-act="auMore">${esc(t('fu_more', { n: rows.length - shown.length }))}</button></p>` : ''}` : `<p class="note">${esc(t('fu_none'))}</p>`}
      <p class="note">${esc(t('au_osm'))} <a href="#fuel">${esc(t('au_fuel_link'))}</a></p></section>`;
}

function autoClick(a, b) {
  const f = S.au || (S.au = { kind: '', chain: '', q: '' });
  if (a === 'auKind') { f.kind = b.dataset.k; S.auMore = false; render(true); return true; }
  if (a === 'auChain') { f.chain = b.dataset.c; S.auMore = false; render(true); return true; }
  if (a === 'auMore') { S.auMore = true; render(true); return true; }
  if (a === 'auAllOffers') { S.auAllOffers = true; render(true); return true; }
  return false;
}
// Name search in the finder: re-render after a short pause, keeping focus in the box.
document.addEventListener('input', (e) => {
  if (e.target && e.target.id === 'auQ') {
    const f = S.au || (S.au = { kind: '', chain: '', q: '' }); f.q = e.target.value; S.auMore = false;
    clearTimeout(autoClick._t); autoClick._t = setTimeout(() => { render(true); const i = document.getElementById('auQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250);
  }
});
