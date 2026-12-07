// Gold: today's Dubai gold rate (Dubai Jewellery Group, gold.json, refreshed three times a day), its trend, a jewellery
// price estimator, jewellery stores with their offers, and a finder for jewellery shops (gold-shops.json).
const GOLD_K = ['24', '22', '21', '18', '14'];
const TOLA = 11.6638; // grams in one tola
const goldData = () => window.GOLD && window.GOLD.rates ? window.GOLD : null;
let _goldShopsLoading = false;
function goldShopsLoad() {
  if (window.GOLDSHOPS || _goldShopsLoading) return; _goldShopsLoading = true;
  fetch('gold-shops.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { window.GOLDSHOPS = j || { places: [] }; render(true); }).catch(() => { window.GOLDSHOPS = { places: [] }; render(true); });
}
const aed2 = (n) => 'AED ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function goldPrev(g, k) { const h = g.history || []; const p = h.filter((x) => x.d < g.date).pop(); return p && p['k' + k] ? p['k' + k] : null; }
function goldChange(now, prev) {
  if (prev == null || now == null) return '';
  const d = now - prev; if (Math.abs(d) < 0.005) return `<span class="note">${esc(t('gd_same'))}</span>`;
  return `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(2)}</span>`;
}
const goldWhen = (iso) => { try { return new Date(iso).toLocaleString(S.lang === 'ar' ? 'ar-AE' : 'en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };

// A small line chart drawn from the history (one point per day). Reads well from two points up.
function trendSvg(points, label) {
  if (points.length < 2) return `<p class="note">${esc(t('gd_chart_soon'))}</p>`;
  const W = 640, H = 170, P = 34, xs = points.map((_, i) => P + (i * (W - 2 * P)) / (points.length - 1));
  const vals = points.map((p) => p.v), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.15 || 1;
  const y = (v) => H - 24 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - 44);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const last = points[points.length - 1];
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
    ${points.map((p, i) => `<circle cx="${xs[i].toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3" fill="currentColor"><title>${esc(p.d)}: ${p.v}</title></circle>`).join('')}
    <text x="${P}" y="${H - 6}" class="tl">${esc(points[0].d)}</text><text x="${W - P}" y="${H - 6}" text-anchor="end" class="tl">${esc(last.d)}</text>
    <text x="${W - P}" y="${(y(last.v) - 10).toFixed(1)}" text-anchor="end" class="tv">${last.v}</text></svg>`;
}

function goldHomeStrip() {
  const g = goldData(); if (!g) return '';
  return `<a class="fuelstrip goldstrip" href="#gold"><span aria-hidden="true">🪙</span><span>${esc(t('gd_strip', { k22: g.rates.k22.toFixed(2), k24: g.rates.k24.toFixed(2) }))}</span>${goldChange(g.rates.k22, goldPrev(g, '22'))}<b>${esc(t('gd_more'))}</b></a>`;
}

function vGold() {
  goldShopsLoad();
  const g = goldData(), f = S.gd || (S.gd = { w: '10', k: '22', mc: '', mct: 'g' });
  const jew = S.stores.filter((s) => !s.hidden && s.type === 'jewel');
  const ids = new Set(jew.map((s) => s.id));
  const offers = liveServiceOffers().concat(liveCardOffers(), liveOffers()).filter((o) => ids.has(o.storeId));
  const rate = g ? g.rates['k' + f.k] : 0, w = Math.max(0, Number(f.w) || 0), mcv = Math.max(0, Number(f.mc) || 0);
  const goldVal = rate * w, mcAmt = f.mct === 'pct' ? (goldVal * mcv) / 100 : mcv * w, vat = (goldVal + mcAmt) * 0.05;
  const em = S.pf.em, sh = window.GOLDSHOPS ? (window.GOLDSHOPS.places || []).map(([name, kind, emirate, lat, lng, phone, web, store]) => ({ name, kind, emirate, lat, lng, phone, web, store }))
    .filter((b) => !em || b.emirate === em).map((b) => ({ b, km: S.loc ? kmBetween(S.loc, b) : null })) : null;
  if (sh && S.loc) sh.sort((a, b) => a.km - b.km);
  const st = (id) => S.stores.find((s) => s.id === id);
  const shown = sh ? sh.slice(0, S.gdMore ? 300 : 25) : [];
  const card = ({ b, km }) => { const s = b.store && st(b.store);
    return `<li class="frow">${s ? `<a class="fmark" href="#store-${esc(s.id)}" aria-label="${esc(sname(s))}">${mark(s)}</a>` : `<span class="fmark aukind" aria-hidden="true">💍</span>`}<div class="grow"><b>${esc(b.name)}</b>
      <div class="note">${esc([areaNear(b), b.emirate].filter(Boolean).join(', '))}${km != null ? ' · ' + esc(km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km') : ''}</div></div>
      <a class="btn small" href="https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}" target="_blank" rel="noopener nofollow">${esc(t('fu_directions'))}</a></li>`; };
  const hist = g ? (g.history || []).slice(-90).map((p) => ({ d: p.d, v: p['k' + (f.ck || '22')] })).filter((p) => p.v) : [];
  return `<div class="pagehead"><h1>${esc(t('gd_title'))}</h1><p class="sub">${esc(t('gd_sub'))}</p></div>
    ${g ? `<section class="sec fuelprices"><div class="sech"><h2>${esc(t('gd_today'))}</h2><span class="note">${esc(t('gd_updated', { when: goldWhen(g.updated) }))}</span></div>
      <table class="goldtbl"><thead><tr><th scope="col">${esc(t('gd_karat'))}</th><th scope="col">${esc(t('gd_gram'))}</th><th scope="col">${esc(t('gd_tola'))}</th><th scope="col">${esc(t('gd_change'))}</th></tr></thead>
      <tbody>${GOLD_K.filter((k) => g.rates['k' + k]).map((k) => `<tr><th scope="row">${k}K</th><td><b>${aed2(g.rates['k' + k])}</b></td><td>${aed2(g.rates['k' + k] * TOLA)}</td><td>${goldChange(g.rates['k' + k], goldPrev(g, k))}</td></tr>`).join('')}</tbody></table>
      <p class="note">${esc(t('gd_src'))} <a href="${esc(g.sourceUrl)}" target="_blank" rel="noopener">${esc(g.source)}</a>. ${esc(t('gd_note'))}</p></section>
    <section class="sec"><div class="sech"><h2>${esc(t('gd_trend'))}</h2><div class="chips">${['24', '22', '18'].map((k) => `<button class="chip ${(f.ck || '22') === k ? 'on' : ''}" data-act="gdChart" data-k="${k}">${k}K</button>`).join('')}</div></div>
      <div class="trendbox">${trendSvg(hist, t('gd_trend'))}</div></section>
    <section class="sec"><div class="sech"><h2>${esc(t('gd_calc'))}</h2></div>
      <div class="gdcalc"><label>${esc(t('gd_weight'))}<input id="gdW" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(f.w)}"></label>
        <label>${esc(t('gd_karat'))}<select id="gdK">${GOLD_K.filter((k) => g.rates['k' + k]).map((k) => `<option value="${k}" ${f.k === k ? 'selected' : ''}>${k}K</option>`).join('')}</select></label>
        <label>${esc(t('gd_making'))}<input id="gdMC" type="number" inputmode="decimal" min="0" step="0.5" value="${esc(f.mc)}" placeholder="0"></label>
        <label>${esc(t('gd_making_as'))}<select id="gdMCT"><option value="g" ${f.mct === 'g' ? 'selected' : ''}>${esc(t('gd_per_g'))}</option><option value="pct" ${f.mct === 'pct' ? 'selected' : ''}>${esc(t('gd_pct'))}</option></select></label></div>
      <dl class="gdsum"><div><dt>${esc(t('gd_gold_value'))}</dt><dd>${aed2(goldVal)}</dd></div><div><dt>${esc(t('gd_making_amt'))}</dt><dd>${aed2(mcAmt)}</dd></div><div><dt>${esc(t('gd_vat'))}</dt><dd>${aed2(vat)}</dd></div><div class="tot"><dt>${esc(t('gd_total'))}</dt><dd>${aed2(goldVal + mcAmt + vat)}</dd></div></dl>
      <p class="note">${esc(t('gd_calc_note'))}</p></section>` : `<p class="note">${esc(t('gd_none'))}</p>`}
    ${offers.length ? `<section class="sec"><div class="sech"><h2>${esc(t('gd_offers'))}</h2><span class="note">${esc(t('n_offers', { n: offers.length }))}</span></div>${grid(offers.slice(0, 24), '')}</section>` : ''}
    ${jew.length ? `<section class="sec"><div class="sech"><h2>${esc(t('gd_stores'))}</h2></div><div class="aushops">${jew.sort((a, b) => (b.branches || []).length - (a.branches || []).length).map((s) => `<a class="aushop" href="#store-${esc(s.id)}">${mark(s)}<span>${esc(sname(s))}</span></a>`).join('')}</div></section>` : ''}
    <section class="sec"><div class="sech"><h2>${esc(t('gd_find'))}</h2>${sh ? `<span class="note">${esc(t('au_count', { n: sh.length }))}</span>` : ''}</div>${svcNearbyHint()}
      ${!sh ? `<p class="note">${esc(t('au_loading'))}</p>` : sh.length ? `<ul class="list fuel">${shown.map(card).join('')}</ul>${sh.length > shown.length ? `<p><button data-act="gdMore">${esc(t('fu_more', { n: sh.length - shown.length }))}</button></p>` : ''}` : `<p class="note">${esc(t('fu_none'))}</p>`}
      <p class="note">${esc(t('au_osm'))}</p></section>`;
}

function goldClick(a, b) {
  if (a === 'gdChart') { (S.gd || (S.gd = {})).ck = b.dataset.k; render(true); return true; }
  if (a === 'gdMore') { S.gdMore = true; render(true); return true; }
  return false;
}
// Estimator inputs: update the sums as people type, keeping focus where it was.
document.addEventListener('input', (e) => {
  const id = e.target && e.target.id; if (!['gdW', 'gdK', 'gdMC', 'gdMCT'].includes(id)) return;
  const f = S.gd || (S.gd = { w: '10', k: '22', mc: '', mct: 'g' });
  f[{ gdW: 'w', gdK: 'k', gdMC: 'mc', gdMCT: 'mct' }[id]] = e.target.value;
  clearTimeout(goldClick._t); goldClick._t = setTimeout(() => { render(true); const i = document.getElementById(id); if (i) { i.focus(); if (i.setSelectionRange && i.type === 'text') i.setSelectionRange(i.value.length, i.value.length); } }, 300);
});
document.addEventListener('change', (e) => { if (e.target && (e.target.id === 'gdK' || e.target.id === 'gdMCT')) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
