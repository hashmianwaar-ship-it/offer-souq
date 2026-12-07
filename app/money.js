// Money transfer: today's AED exchange rates for the countries UAE residents send money to most (fx.json, mid-market,
// refreshed three times a day), an amount converter, exchange houses with their offers, and a branch finder (money.json).
const FX_LIST = [['PKR', '🇵🇰'], ['INR', '🇮🇳'], ['PHP', '🇵🇭'], ['BDT', '🇧🇩'], ['NPR', '🇳🇵'], ['LKR', '🇱🇰'], ['EGP', '🇪🇬'], ['JOD', '🇯🇴'], ['KES', '🇰🇪'], ['NGN', '🇳🇬'], ['ETB', '🇪🇹'], ['IDR', '🇮🇩'], ['USD', '🇺🇸'], ['GBP', '🇬🇧'], ['EUR', '🇪🇺'], ['SAR', '🇸🇦']];
const fxData = () => window.FX && window.FX.rates ? window.FX : null;
let _moneyLoading = false;
function moneyLoad() {
  if (window.MONEYPL || _moneyLoading) return; _moneyLoading = true;
  fetch('money.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { window.MONEYPL = j || { places: [] }; render(true); }).catch(() => { window.MONEYPL = { places: [] }; render(true); });
}
const fxFmt = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: n >= 100 ? 2 : 4, minimumFractionDigits: 2 });
function fxPrev(f, c) { const p = (f.history || []).filter((x) => x.d < f.date).pop(); return p && p[c] ? p[c] : null; }

function moneyHomeStrip() {
  const f = fxData(); if (!f) return '';
  const c = S.mn && S.mn.c || 'PKR';
  return `<a class="fuelstrip moneystrip" href="#money"><span aria-hidden="true">💸</span><span>${esc(t('mn_strip', { pkr: fxFmt(f.rates.PKR), inr: fxFmt(f.rates.INR), php: fxFmt(f.rates.PHP) }))}</span><b>${esc(t('mn_more'))}</b></a>`;
}

function vMoney() {
  moneyLoad();
  const f = fxData(), m = S.mn || (S.mn = { c: 'PKR', amt: '1000' });
  const houses = S.stores.filter((s) => !s.hidden && s.type === 'money');
  const ids = new Set(houses.map((s) => s.id));
  const offers = liveServiceOffers().concat(liveCardOffers(), liveOffers()).filter((o) => ids.has(o.storeId));
  const amt = Math.max(0, Number(m.amt) || 0);
  const em = S.pf.em, pl = window.MONEYPL ? (window.MONEYPL.places || []).map(([name, kind, emirate, lat, lng, phone, web, store]) => ({ name, kind, emirate, lat, lng, phone, web, store }))
    .filter((b) => !em || b.emirate === em).filter((b) => !m.h || b.store === m.h).map((b) => ({ b, km: S.loc ? kmBetween(S.loc, b) : null })) : null;
  if (pl && S.loc) pl.sort((a, b) => a.km - b.km);
  const st = (id) => S.stores.find((s) => s.id === id);
  const shown = pl ? pl.slice(0, S.mnMore ? 300 : 25) : [];
  const card = ({ b, km }) => { const s = b.store && st(b.store);
    return `<li class="frow">${s ? `<a class="fmark" href="#store-${esc(s.id)}" aria-label="${esc(sname(s))}">${mark(s)}</a>` : `<span class="fmark aukind" aria-hidden="true">💱</span>`}<div class="grow"><b>${esc(b.name)}</b>
      <div class="note">${esc([areaNear(b), b.emirate].filter(Boolean).join(', '))}${km != null ? ' · ' + esc(km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') : ''}</div></div>
      <a class="btn small" href="https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}" target="_blank" rel="noopener nofollow">${esc(t('fu_directions'))}</a></li>`; };
  const hist = f ? (f.history || []).slice(-90).map((p) => ({ d: p.d, v: p[m.c] })).filter((p) => p.v) : [];
  const chains = houses.filter((s) => (s.branches || []).length).sort((a, b) => b.branches.length - a.branches.length);
  return `<div class="pagehead"><h1>${esc(t('mn_title'))}</h1><p class="sub">${esc(t('mn_sub'))}</p></div>
    ${f ? `<section class="sec fuelprices"><div class="sech"><h2>${esc(t('mn_today'))}</h2><span class="note">${esc(t('gd_updated', { when: goldWhen(f.updated) }))}</span></div>
      <div class="mnconv"><label>${esc(t('mn_send'))}<input id="mnAmt" type="number" inputmode="decimal" min="0" step="50" value="${esc(m.amt)}"></label><span class="note">AED</span></div>
      <table class="goldtbl fxtbl"><thead><tr><th scope="col">${esc(t('mn_cur'))}</th><th scope="col">${esc(t('mn_per_aed'))}</th><th scope="col">${esc(t('mn_receive', { amt: amt.toLocaleString('en-US') }))}</th><th scope="col">${esc(t('gd_change'))}</th></tr></thead>
      <tbody>${FX_LIST.filter(([c]) => f.rates[c]).map(([c, flag]) => `<tr class="${m.c === c ? 'on' : ''}"><th scope="row"><button class="linkbtn" data-act="mnCur" data-c="${c}">${flag} ${esc(t('cur_' + c))} <small>${c}</small></button></th><td><b>${fxFmt(f.rates[c])}</b></td><td>${fxFmt(f.rates[c] * amt)} ${c}</td><td>${goldChange(f.rates[c], fxPrev(f, c))}</td></tr>`).join('')}</tbody></table>
      <p class="note">${esc(t('mn_note'))} <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">${esc(t('mn_attr'))}</a></p></section>
    <section class="sec"><div class="sech"><h2>${esc(t('mn_trend', { c: m.c }))}</h2></div><div class="trendbox">${trendSvg(hist, t('mn_trend', { c: m.c }))}</div></section>` : `<p class="note">${esc(t('mn_none'))}</p>`}
    ${offers.length ? `<section class="sec"><div class="sech"><h2>${esc(t('mn_offers'))}</h2><span class="note">${esc(t('n_offers', { n: offers.length }))}</span></div>${grid(offers.slice(0, 24), '')}</section>` : ''}
    ${houses.length ? `<section class="sec"><div class="sech"><h2>${esc(t('mn_houses'))}</h2></div><p class="note">${esc(t('mn_houses_note'))}</p><div class="aushops">${houses.sort((a, b) => (b.branches || []).length - (a.branches || []).length).map((s) => `<a class="aushop" href="#store-${esc(s.id)}">${mark(s)}<span>${esc(sname(s))}</span></a>`).join('')}</div></section>` : ''}
    <section class="sec"><div class="sech"><h2>${esc(t('mn_find'))}</h2>${pl ? `<span class="note">${esc(t('au_count', { n: pl.length }))}</span>` : ''}</div>${svcNearbyHint()}
      ${chains.length ? `<div class="chips" role="group"><button class="chip ${!m.h ? 'on' : ''}" data-act="mnHouse" data-h="">${esc(t('au_any'))}</button>${chains.map((s) => `<button class="chip ${m.h === s.id ? 'on' : ''}" data-act="mnHouse" data-h="${esc(s.id)}">${esc(sname(s))} <small>${s.branches.length}</small></button>`).join('')}</div>` : ''}
      ${!pl ? `<p class="note">${esc(t('au_loading'))}</p>` : pl.length ? `<ul class="list fuel">${shown.map(card).join('')}</ul>${pl.length > shown.length ? `<p><button data-act="mnMore">${esc(t('fu_more', { n: pl.length - shown.length }))}</button></p>` : ''}` : `<p class="note">${esc(t('fu_none'))}</p>`}
      <p class="note">${esc(t('au_osm'))}</p></section>`;
}

function moneyClick(a, b) {
  const m = S.mn || (S.mn = { c: 'PKR', amt: '1000' });
  if (a === 'mnCur') { m.c = b.dataset.c; render(true); return true; }
  if (a === 'mnHouse') { m.h = b.dataset.h; S.mnMore = false; render(true); return true; }
  if (a === 'mnMore') { S.mnMore = true; render(true); return true; }
  return false;
}
document.addEventListener('input', (e) => {
  if (!e.target || e.target.id !== 'mnAmt') return;
  (S.mn || (S.mn = { c: 'PKR', amt: '1000' })).amt = e.target.value;
  clearTimeout(moneyClick._t); moneyClick._t = setTimeout(() => { render(true); const i = document.getElementById('mnAmt'); if (i) i.focus(); }, 300);
});
