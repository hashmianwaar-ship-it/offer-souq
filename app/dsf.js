// Dubai Shopping Festival: a seasonal page (dsf.json gives the dates and the stores' own DSF pages) with live offers
// that mention DSF, the stores' DSF sale pages, and a home banner while the festival runs.
const dsfData = () => window.DSF && window.DSF.start ? window.DSF : null;
const dsfToday = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
function dsfLive() { const d = dsfData(); if (!d) return false; const t0 = dsfToday(); return t0 >= d.start && t0 <= d.end; }
function dsfDaysLeft() { const d = dsfData(); return d ? Math.max(0, Math.round((new Date(d.end + 'T00:00:00Z') - new Date(dsfToday() + 'T00:00:00Z')) / 864e5)) : 0; }
const DSF_RX = /\bDSF\b|shopping festival|مهرجان دبي للتسوق/i;
function dsfOffers() {
  const ids = new Set(((dsfData() || {}).pages || []).filter((p) => p.offers).map((p) => p.storeId));
  return liveServiceOffers().concat(liveCardOffers(), liveOffers()).filter((o) => o.dsf || DSF_RX.test((o.title || '') + ' ' + (o.promo || '') + ' ' + (o.note || '')) || (o.sourceId && ids.has(o.storeId) && /dsf/i.test(o.sourceId)));
}
const dsfDate = (s) => { try { return new Date(s + 'T00:00:00Z').toLocaleDateString(S.lang === 'ar' ? 'ar-AE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); } catch { return s; } };

function dsfHomeBanner() {
  if (!dsfLive()) return '';
  const n = dsfDaysLeft();
  return `<a class="dsfbanner" href="#dsf"><span class="dsfmark" aria-hidden="true">DSF</span><span><b>${esc(t('ds_banner'))}</b><br><small>${esc(t('ds_left', { n }))}</small></span><span class="dsfgo">${esc(t('ds_see'))}</span></a>`;
}

function vDsf() {
  const d = dsfData();
  if (!d) return `<div class="pagehead"><h1>${esc(t('ds_title'))}</h1></div><p class="note">${esc(t('au_loading'))}</p>`;
  const offers = dsfOffers(), live = dsfLive();
  const pages = (d.pages || []).map((p) => ({ ...p, s: S.stores.find((s) => s.id === p.storeId) })).filter((p) => p.s && !p.s.hidden);
  const cat = S.dsfCat || '';
  const cats = [...new Set(pages.map((p) => p.s.cat))].filter(Boolean);
  const shownPages = pages.filter((p) => !cat || p.s.cat === cat);
  return `<div class="pagehead dsfhead"><h1>${esc(t('ds_title'))}</h1>
      <p class="sub">${esc(t('ds_dates', { a: dsfDate(d.start), b: dsfDate(d.end) }))}${live ? ' · ' + esc(t('ds_left', { n: dsfDaysLeft() })) : ''}</p>
      <p class="sub">${esc(t('ds_sub'))} <a href="${esc(safeUrl(d.official))}" target="_blank" rel="noopener">${esc(t('ds_official'))}</a></p></div>
    ${(d.highlights || []).length ? `<section class="sec"><div class="sech"><h2>${esc(t('ds_high'))}</h2></div><ul class="dsfhigh">${d.highlights.map((h) => `<li><b>${esc(S.lang === 'ar' && h.title_ar ? h.title_ar : h.title)}</b><span class="note">${esc(S.lang === 'ar' && h.when_ar ? h.when_ar : h.when || '')}</span>${h.note ? `<p class="note">${esc(S.lang === 'ar' && h.note_ar ? h.note_ar : h.note)}</p>` : ''}</li>`).join('')}</ul></section>` : ''}
    ${offers.length ? `<section class="sec"><div class="sech"><h2>${esc(t('ds_offers'))}</h2><span class="note">${esc(t('n_offers', { n: offers.length }))}</span></div>${grid(offers.slice(0, S.dsfAll ? 200 : 24), '')}${offers.length > 24 && !S.dsfAll ? `<p><button data-act="dsfAll">${esc(t('fu_more', { n: offers.length - 24 }))}</button></p>` : ''}</section>` : ''}
    <section class="sec"><div class="sech"><h2>${esc(t('ds_pages'))}</h2><span class="note">${esc(t('ds_pages_n', { n: shownPages.length }))}</span></div>
      ${cats.length > 1 ? `<div class="chips" role="group"><button class="chip ${!cat ? 'on' : ''}" data-act="dsfCat" data-c="">${esc(t('all'))}</button>${cats.map((c) => `<button class="chip ${cat === c ? 'on' : ''}" data-act="dsfCat" data-c="${esc(c)}">${esc(catName(c))}</button>`).join('')}</div>` : ''}
      ${shownPages.length ? `<ul class="list fuel">${shownPages.map((p) => `<li class="frow"><a class="fmark" href="#store-${esc(p.s.id)}" aria-label="${esc(p.s.name)}">${mark(p.s)}</a><div class="grow"><b>${esc(p.s.name)}</b><div class="note">${esc(S.lang === 'ar' && p.title_ar ? p.title_ar : p.title)}</div></div><a class="btn small" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener nofollow">${esc(t('ds_open'))}</a></li>`).join('')}</ul>` : `<p class="note">${esc(t('ds_none'))}</p>`}
      <p class="note">${esc(t('ds_note', { when: d.checked || '' }))}</p></section>`;
}

function dsfClick(a, b) {
  if (a === 'dsfAll') { S.dsfAll = true; render(true); return true; }
  if (a === 'dsfCat') { S.dsfCat = b.dataset.c; render(true); return true; }
  return false;
}
