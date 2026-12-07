// Petrol stations: this month's UAE fuel prices, car-care offers and rewards, and a station finder showing what is at
// each station (convenience store, car wash, oil change, tyres, cafés, ATM, EV charging…), from OpenStreetMap.

const FUEL_GRADES = [['super98', 'Super 98'], ['special95', 'Special 95'], ['eplus91', 'E-Plus 91'], ['diesel', 'Diesel']];
const FUEL_SVCS = [['Convenience store', '🛒'], ['Car wash', '🚿'], ['Oil change', '🛢️'], ['Tyres', '🛞'], ['Café', '☕'], ['Food', '🍔'], ['ATM', '🏧'], ['Pharmacy', '💊'], ['EV charging', '🔌'], ['Vehicle testing', '📋'], ['Air', '💨']];
const fuelStores = () => S.stores.filter((s) => s.cat === 'fuel' && !s.hidden);
const svcLabel = (k) => t('fs_' + k.toLowerCase().replace(/[^a-z]+/g, '_'));

function fuelPricesCard() {
  const F = window.FUEL; if (!F || !F.prices) return '';
  const month = new Date(F.month + '-01T00:00:00').toLocaleDateString(LANG === 'ar' ? 'ar-AE' : 'en-GB', { month: 'long', year: 'numeric' });
  const rows = FUEL_GRADES.map(([k, n]) => { const p = F.prices[k], q = (F.prev || {})[k]; if (p == null) return ''; const d = q != null ? Math.round((p - q) * 100) / 100 : null;
    return `<div class="fp"><div class="fpn">${esc(n)}</div><div class="fpv">AED <b>${esc(p.toFixed(2))}</b><small>/${esc(t('fu_litre'))}</small></div>${d ? `<div class="fpd ${d < 0 ? 'down' : 'up'}">${d < 0 ? '▼' : '▲'} ${esc(Math.abs(d).toFixed(2))} ${esc(t('fu_vs_last'))}</div>` : ''}</div>`; }).join('');
  const tank = F.prices.special95 ? `<p class="note">${esc(t('fu_tank', { l: 60, p: money(F.prices.special95 * 60) }))}</p>` : '';
  return `<section class="panel fuelp"><div class="sech"><h2>${esc(t('fu_prices', { m: month }))}</h2></div><div class="fpgrid">${rows}</div>${tank}
    <p class="note">${esc(t('fu_same'))} ${(F.sources || []).map((s) => `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener nofollow">${esc(sname(s))}</a>`).join(' · ')}</p></section>`;
}

function fuelHomeStrip() {
  const F = window.FUEL; if (!F || !F.prices || !F.prices.special95) return '';
  return `<a class="fuelstrip" href="#fuel"><span aria-hidden="true">⛽</span><span>${esc(t('fu_strip', { a: F.prices.super98.toFixed(2), b: F.prices.special95.toFixed(2), c: F.prices.eplus91.toFixed(2), d: F.prices.diesel.toFixed(2) }))}</span><b>${esc(t('fu_find'))}</b></a>`;
}

// Name of the nearest area in our list (within ~6 km), for a station's location line.
const _areaNear = new Map();
function areaNear(b) {
  const A = window.AREAS; if (!A || b.lat == null) return '';
  const k = b.lat + ',' + b.lng; if (_areaNear.has(k)) return _areaNear.get(k);
  let best = null; for (const a of A[b.emirate] || []) { const d = kmBetween(b, { lat: a[2], lng: a[3] }); if (!best || d < best[0]) best = [d, a[0]]; }
  const r = best && best[0] < 6 ? best[1] : ''; _areaNear.set(k, r); return r;
}
function fuelStations() {
  const f = S.fu || (S.fu = { brand: '', svc: [] });
  const em = S.pf.em, rows = [];
  for (const st of fuelStores()) {
    if (f.brand && st.id !== f.brand) continue;
    for (const b of st.branches || []) {
      if (b.lat == null || (em && b.emirate !== em)) continue;
      const sv = b.services || [];
      if (f.svc.length && !f.svc.every((x) => sv.includes(x))) continue;
      rows.push({ st, b, km: S.loc ? kmBetween(S.loc, b) : null });
    }
  }
  if (S.loc) rows.sort((a, b) => a.km - b.km);
  return rows;
}

function vFuel() {
  const f = S.fu || (S.fu = { brand: '', svc: [] });
  const rows = fuelStations(), shown = rows.slice(0, S.fuMore ? 300 : 40);
  const brands = fuelStores();
  const offers = liveServiceOffers().concat(liveCardOffers(), liveOffers()).filter((o) => brands.some((s) => s.id === o.storeId) || o.cat === 'fuel');
  const near = areaNear;
  const card = ({ st, b, km }) => `<li class="frow"><a class="fmark" href="#store-${esc(st.id)}" aria-label="${esc(sname(st))}">${mark(st)}</a><div class="grow"><b>${esc(b.name && b.name !== st.name ? b.name : st.name)}</b>
      <div class="note">${esc([near(b), b.emirate].filter(Boolean).join(', '))}${km != null ? ' · ' + esc(km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') : ''}${b.h24 ? ' · ' + esc(t('fu_24h')) : ''}</div>
      ${(b.services || []).length ? `<div class="fsvc">${b.services.map((s) => `<span>${(FUEL_SVCS.find((x) => x[0] === s) || ['', ''])[1]} ${esc(svcLabel(s))}</span>`).join('')}</div>` : ''}
      ${(b.shops || []).length ? `<div class="note">${esc(t('fu_at_station'))}: ${esc(b.shops.join(', '))}</div>` : ''}</div>
      <a class="btn small" href="https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}" target="_blank" rel="noopener nofollow">${esc(t('fu_directions'))}</a></li>`;
  return `<div class="pagehead"><h1>${esc(t('fu_title'))}</h1><p class="sub">${esc(t('fu_sub'))}</p></div>
    ${fuelPricesCard()}
    ${offers.length ? `<section class="sec"><div class="sech"><h2>${esc(t('fu_offers'))}</h2></div>${grid(offers.slice(0, 12), '')}</section>` : ''}
    <section class="sec"><div class="sech"><h2>${esc(t('fu_find_title'))}</h2><span class="note">${esc(t('fu_count', { n: rows.length }))}</span></div>
      ${svcNearbyHint()}
      <div class="chips" role="group" aria-label="${esc(t('fu_brand'))}"><button class="chip ${!f.brand ? 'on' : ''}" data-act="fuBrand" data-b="">${esc(t('all'))}</button>${brands.map((s) => `<button class="chip ${f.brand === s.id ? 'on' : ''}" data-act="fuBrand" data-b="${esc(s.id)}">${esc(sname(s))} <small>${(s.branches || []).length}</small></button>`).join('')}</div>
      <div class="chips" role="group" aria-label="${esc(t('fu_need'))}">${FUEL_SVCS.map(([k, i]) => `<button class="chip ${f.svc.includes(k) ? 'on' : ''}" data-act="fuSvc" data-s="${esc(k)}" aria-pressed="${f.svc.includes(k)}">${i} ${esc(svcLabel(k))}</button>`).join('')}</div>
      ${rows.length ? `<ul class="list fuel">${shown.map(card).join('')}</ul>${rows.length > shown.length ? `<p><button data-act="fuMore">${esc(t('fu_more', { n: rows.length - shown.length }))}</button></p>` : ''}` : `<p class="note">${esc(t('fu_none'))}</p>`}
      <p class="note">${esc(t('fu_osm'))} <a href="#auto">${esc(t('au_from_fuel'))}</a></p></section>`;
}

function fuelClick(a, b) {
  if (a === 'fuBrand') { S.fu = S.fu || { brand: '', svc: [] }; S.fu.brand = b.dataset.b; S.fuMore = false; render(true); return true; }
  if (a === 'fuSvc') { S.fu = S.fu || { brand: '', svc: [] }; const k = b.dataset.s, i = S.fu.svc.indexOf(k); if (i < 0) S.fu.svc.push(k); else S.fu.svc.splice(i, 1); S.fuMore = false; render(true); return true; }
  if (a === 'fuMore') { S.fuMore = true; render(true); return true; }
  return false;
}
