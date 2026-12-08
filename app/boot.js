// Offer Souq pilot: routing, event wiring, data connection.

function route() {
  const prev = S.route && S.route.name;
  S.route = parseHash(); const r = S.route.name;
  if (r !== 'report' || prev !== 'report') S.rqSent = false; if (r !== 'report') S.rq = null; // the report form starts fresh each visit
  // The search only belongs to the results pages: going anywhere else (or to Home from another page) clears it.
  if (r !== 'deals' && r !== 'category' && !(r === 'home' && prev === 'home')) { S.pf.q = ''; S.searchBack = null; }
  if (!team() && S.ready && r.startsWith('c-') && S.canWrite !== null) { /* render shows the access note */ }
  if (r === 'c-flyer') { const f = flyerOf(S.route.id); if (f && (!S.fd || S.fd.id !== f.id)) S.fd = fromFlyer(f); }
  else if (r === 'c-flyers') S.fd = null;
  if (r === 'c-store') { const s = S.route.id === 'new' ? null : storeOf(S.route.id); S.sd = s ? Object.assign(blankStore(), clone(s), { id: s.id }) : blankStore(); if (!S.sd.channels.length) S.sd.channels = blankStore().channels; }
  if (r !== 'c-coupons' && r !== 'c-events') S.edit = null;
  if (r === 'inbox') { S.inboxSeenBefore = ME.seen || 0; setMe({ seen: Date.now() }); } else S.inboxSeenBefore = null;
  if (r !== 'wallet') S.cardShow = null;
  S.confirm = null; S.flash = null; S.report = null;
  render(true); scrollTo({ top: 0 });
  if (r === 'fly') { const f = flyerOf(S.route.id); if (f && flyerState(f) === 'live' && (f.pages || []).length) openViewer(f.id, 0); }
}

// ---------- events ----------
const V = $('#view');
V.addEventListener('submit', async (e) => {
  e.preventDefault();
  try { if (await partnerSubmit(e)) return; if (await shopSubmit(e)) return; if (team()) { if (e.target.id === 'srcForm') { await srcSubmit(); return; } await conSubmit(e); } } catch (err) { console.error(err); toast(dbErr(err), true); }
});
V.addEventListener('input', (e) => {
  const t0 = e.target;
  if (t0.id === 'fmin') { const m = $('#minv'); if (m) m.textContent = t0.value + '%'; return; }
  if (S.pu && ['pfTitle', 'pfStart', 'pfEnd'].includes(t0.id)) { S.pu[{ pfTitle: 'title', pfStart: 'start', pfEnd: 'end' }[t0.id]] = t0.value; return; }
  conInput(t0);
});
V.addEventListener('change', (e) => { const t0 = e.target; if (partnerChange(t0)) return; if (shopChange(t0)) return; if (team() && subsChange(t0)) return; conChange(t0); });
document.addEventListener('change', (e) => {
  if (e.target.id === 'lang') shopChange(e.target);
  if (e.target.id === 'city') { S.pf.em = e.target.value; setArea(''); setMe({ em: e.target.value, area: '' }); render(true); }
  if (e.target.id === 'area') { setArea(e.target.value); setMe({ area: e.target.value }); render(true); }
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'gsearch') return;
  e.preventDefault(); const q = $('#gq').value.trim().slice(0, 80); $('#gq').blur();
  if (!q) { clearSearch(); return; }
  S.pf.q = q; if (typeof anSearch === 'function') anSearch(q, searchCount(q));
  if (S.route.name !== 'deals' && S.route.name !== 'category' && S.route.name !== 'home') { S.searchBack = location.hash || '#home'; location.hash = 'deals'; } else render(true);
});
V.addEventListener('dragover', (e) => { const d = e.target.closest('#drop'); if (d) { e.preventDefault(); d.classList.add('on'); } });
V.addEventListener('dragleave', (e) => { const d = e.target.closest('#drop'); if (d) d.classList.remove('on'); });
V.addEventListener('drop', (e) => { const d = e.target.closest('#drop'); if (d) { e.preventDefault(); d.classList.remove('on'); takeFiles(e.dataTransfer.files); return; } const pd0 = e.target.closest('#pdrop'); if (pd0) { e.preventDefault(); S.pu = S.pu || { pages: [], rows: null, title: '', start: '', end: '', busy: '' }; partnerTake(e.dataTransfer.files); } });
V.addEventListener('dragover', (e) => { if (e.target.closest('#pdrop')) e.preventDefault(); });
document.addEventListener('paste', (e) => {
  const r = S.route.name;
  if (!(r === 'c-flyers' || (r === 'c-flyer' && S.fd && flyerState(flyerOf(S.fd.id) || {}) === 'capture')) || !$('#vw').hidden) return;
  const files = [...(e.clipboardData?.files || [])].filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type));
  if (!files.length) return; e.preventDefault(); takeFiles(files); toast(files.length + ' screenshot' + (files.length > 1 ? 's' : '') + ' added');
});
V.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a !== 'delflyer' && a !== 'delstore') S.confirm = null;
  try {
    if (typeof fuelClick === 'function' && fuelClick(a, b)) { e.preventDefault(); return; }
    if (typeof autoClick === 'function' && autoClick(a, b)) { e.preventDefault(); return; }
    if (typeof styleClick === 'function' && styleClick(a, b)) { e.preventDefault(); return; }
    if (typeof dsfClick === 'function' && dsfClick(a, b)) { e.preventDefault(); return; }
    if (typeof goldClick === 'function' && goldClick(a, b)) { e.preventDefault(); return; }
    if (typeof moneyClick === 'function' && moneyClick(a, b)) { e.preventDefault(); return; }
    if (await partnerClick(a, b)) { e.preventDefault(); return; }
    if (team() && ((await colClick(a, b)) || (await subsClick(a, b)))) { e.preventDefault(); return; }
    if (await shopClick(a, b)) { if (b.tagName === 'A' || b.tagName === 'BUTTON') { if (b.tagName === 'BUTTON' || a !== 'wsearch') e.preventDefault(); } return; }
    if (a === 'wsearch') return; // link continues to #home with the query set
    if (team()) await conClick(a, b);
  } catch (err) { console.error(err); S.busy = ''; toast(dbErr(err), true); render(true); }
});

// ---------- viewer ----------
VW.el = $('#vw'); VW.sc = $('#vwsc');
$('#vwc').addEventListener('click', () => { closeViewer(); if (S.route.name === 'fly') history.replaceState(null, '', '#flyers'), (S.route = parseHash(), render(true)); });
$('#vwp').addEventListener('click', () => vwShow(vwIdx() - 1));
$('#vwx').addEventListener('click', () => vwShow(vwIdx() + 1));
VW.sc.addEventListener('scroll', () => { clearTimeout(VW.t); VW.t = setTimeout(() => vwMeta(vwIdx()), 80); });
$('#vwpop').addEventListener('click', (e) => {
  const b = e.target.closest('[data-vact]'); if (!b) return;
  if (b.dataset.vact === 'save') { toggleSave(b.dataset.o); showHot(b.dataset.o); render(true); }
  else if (b.dataset.vact === 'go') closeViewer();
});
document.addEventListener('keydown', (e) => {
  if (VW.el.hidden) return;
  if (e.key === 'Escape') { if (!$('#vwpop').hidden) $('#vwpop').hidden = true; else $('#vwc').click(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); vwShow(vwIdx() + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); vwShow(vwIdx() - 1); }
});
window.addEventListener('hashchange', () => { if (!VW.el.hidden && S.route.name !== 'fly') closeViewer(); else if (!VW.el.hidden) closeViewer(); route(); });

// ---------- boot ----------
ME = loadLocal(); if (ME.lang && STR[ME.lang]) LANG = ME.lang; if (ME.em) S.pf.em = ME.em;
// A visit starts after 30 minutes away; remember when the previous one started, for "new since your last visit".
if (Date.now() - (ME.visit || 0) > 30 * 60e3) setMe({ prevVisit: ME.visit || 0, visit: Date.now() });
route();
(async () => {
  const c = window.claude;
  if (!c || !c.use) { S.ready = true; render(true); return; }
  // Neighbourhood chains and branch locations (OpenStreetMap) ship as a file with the app and are merged into the store list.
  fetch('stores-extra.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { window.EXTRA_STORES = j; mergeExtraStores(); renderSoon(true); } }).catch(() => {});
  fetch('areas.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.ems) { window.AREAS = j.ems; if (ME.area && !S.loc) setArea(ME.area); renderSoon(true); } }).catch(() => {});
  fetch('logos/logos.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { for (const [k, v] of Object.entries(j)) window.STORE_LOGOS[k] = (window.LOGO_PACK && window.LOGO_PACK[k]) || v.file; renderSoon(true); } }).catch(() => {});
  // In the app, logos come bundled in logos-pack-*.json (keeps it under its file limit); the site uses the files.
  if (!window.__STATIC) Promise.all([1, 2].map((n) => fetch('logos-pack-' + n + '.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})))).then((ps) => { const k = Object.assign({}, ...ps); if (Object.keys(k).length) { window.LOGO_PACK = k; Object.assign(window.STORE_LOGOS, k); renderSoon(true); } });
  fetch('store-names-ar.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { window.STORE_AR = j; if (LANG === 'ar') renderSoon(true); } }).catch(() => {});
  fetch('dsf.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.start) { window.DSF = j; renderSoon(true); } }).catch(() => {});
  fetch('gold.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.rates) { window.GOLD = j; renderSoon(true); } }).catch(() => {});
  fetch('fx.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.rates) { window.FX = j; renderSoon(true); } }).catch(() => {});
  fetch('fuel.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.prices) { window.FUEL = j; renderSoon(true); } }).catch(() => {});
  fetch('prices.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.items) { window.SHELF_PRICES = j; renderSoon(true); } }).catch(() => {});
  fetch('logos/banks.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { for (const [k, v] of Object.entries(j)) window.BANK_LOGOS[k] = v.file; renderSoon(true); } }).catch(() => {});
  fetch('card-offers.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) { window.CARD_OFFERS = j; mergeCardOffers(); renderSoon(true); } }).catch(() => {});
  // Demo flyers: page images taken from each store's own website, shipped as files with the app.
  Promise.all([1, 2].map((n) => fetch('kinds-pack-' + n + '.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})))).then((ps) => { const k = Object.assign({}, ...ps); if (Object.keys(k).length) { window.KIND_PACK = k; renderSoon(true); } });
  fetch('flyers-demo.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && Array.isArray(j.flyers)) { window.DEMO_FLYERS = j.flyers; mergeDemoFlyers(); renderSoon(true); } }).catch(() => {});
  const db = await c.use('db');
  if (!db) { S.ready = true; render(true); return; }
  S.db = db;
  const names = ['stores', 'flyers', 'offers', 'reports', 'coupons', 'events', 'saves', 'sources', 'runs', 'submissions'];
  const must = ['stores', 'flyers', 'offers'];
  const got = Object.fromEntries(names.map((n) => [n, false]));
  const timer = setTimeout(() => { if (!S.ready) { S.ready = true; toast('Still connecting… data may be out of date.', true); render(); } }, 10000);
  for (const name of names) {
    db.collection(name).onSnapshot((snap) => {
      S[name] = snap.docs.map((d) => { const o = Object.assign({ id: d.id }, d.data()); if (name === 'offers') { o.now = o.now == null ? null : Number(o.now); o.was = o.was == null ? null : Number(o.was); } return o; });
      if (name === 'stores') mergeExtraStores();
      if (name === 'flyers') mergeDemoFlyers();
      if (name === 'stores' || name === 'flyers' || name === 'offers') mergeCardOffers();
      if (name === 'offers' || name === 'flyers') deriveAuto();
      if (name === 'sources' || name === 'runs') setTimeout(maybeAutoCollect, 0);
      if (!snap.metadata || !snap.metadata.fromCache) got[name] = true;
      if (must.every((n) => got[n]) && !S.ready) { S.ready = true; clearTimeout(timer); if (S.route.name === 'fly' || S.route.name === 'c-flyer' || S.route.name === 'c-store') route(); }
      if (S.route.name === 'c-flyer' && S.fd && !S.busy) { const f = flyerOf(S.fd.id); if (!f) S.fd = null; }
      renderSoon();
    }, (err) => {
      if (!must.includes(name)) { got[name] = true; return; } // optional collections (reports may be write-only for some viewers)
      clearTimeout(timer); S.ready = true; toast(err && err.code === 'revoked' ? 'Access to this data has ended.' : 'Lost connection to the data. Reload to reconnect.', true); render();
    });
  }
  const user = await c.use('user');
  if (user) {
    S.canEdit = !!(await user.canEdit().catch(() => false));
    const w = await user.can('data.write').catch(() => null); S.canWrite = w == null ? null : !!w;
    try { S.uid = user.id ? await user.id() : null; } catch (e) { S.uid = null; }
    if (S.uid) { try { db.doc('submissions/' + S.uid).onSnapshot((snap) => { S.sub = snap && typeof snap.data === 'function' ? (snap.data() || null) : null; render(); }, () => {}); } catch (e) {} }
    if (S.canEdit) initCollector(c);
    if (S.uid && (S.canEdit || S.canWrite !== false)) {
      try {
        const local = clone(ME); let first = true;
        db.doc(`data/users/${S.uid}/me`).onSnapshot((snap) => {
          const d = snap && (typeof snap.data === 'function' ? snap.data() : null);
          meMode = 'account';
          if (d) { ME = Object.assign(clone(ME0), d); if (ME.lang && STR[ME.lang]) LANG = ME.lang; }
          else if (first) { ME = local; saveMe(); } // move what was kept on this device into the account
          first = false; render();
        }, () => { meMode = 'local'; });
      } catch (e) { meMode = 'local'; }
    }
  }
  S.assets = await c.use('assets');
  const sm = await c.use('sample');
  if (sm) { S.sample = sm; S.limits = await sm.limits().catch(() => null); if (!S.limits?.images) S.sample = null; }
  render();
})();

// Discourage copying: no right-click/drag on pictures and flyers, and copied text carries a notice.
document.addEventListener('contextmenu', (e) => { if (e.target.closest('img, svg, .tile, .vw, .stile, .logo')) e.preventDefault(); });
document.addEventListener('dragstart', (e) => { if (e.target.closest('img, svg, a')) e.preventDefault(); });
document.addEventListener('copy', (e) => {
  const sel = String(window.getSelection() || ''); if (sel.length < 40 || e.target.closest?.('input, textarea')) return;
  e.preventDefault(); e.clipboardData.setData('text/plain', sel + '\n\n' + t('copy_note') + ' © 2026 Offer Souq');
});

// Clearing the search (empty box, the box's ✕, or Clear) goes back to where the search started, or shows Home again.
function clearSearch() {
  const back = S.searchBack; S.pf.q = ''; S.searchBack = null; const g = $('#gq'); if (g) g.value = '';
  if (back && S.route.name === 'deals') location.hash = back.replace(/^#/, ''); else render(true);
}
document.addEventListener('input', (e) => { if (e.target.id === 'gq' && !e.target.value && S.pf.q) clearSearch(); });
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href="#home"]'); if (!a) return;
  if ((S.route.name === 'home') && S.pf.q) { e.preventDefault(); S.pf.q = ''; const g = $('#gq'); if (g) g.value = ''; render(true); scrollTo({ top: 0 }); }
});

if (typeof anStart === 'function') anStart();
