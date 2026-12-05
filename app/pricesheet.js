// Store price sheets: a store downloads our template (or exports from its till), uploads or pastes it, sees what we
// read and what needs fixing, and sends it for review. Rows are matched by barcode against the shared catalogue
// (every barcode already live on Offer Souq), so the same product compares exactly across stores.

const PS_COLS = ['barcode', 'item_name', 'brand', 'size', 'category', 'normal_price', 'offer_price', 'offer_start', 'offer_end', 'branch'];
// Column names stores' own systems use, mapped to ours.
const PS_SYN = {
  barcode: /^(barcode|bar ?code|ean|ean ?13|upc|gtin|item ?code|sku|plu|product ?code|code)$/,
  item_name: /^(item ?name|name|description|item ?description|product|product ?name|item|desc|article)$/,
  brand: /^(brand|brand ?name|make|manufacturer)$/,
  size: /^(size|pack ?size|weight|volume|uom|unit|pack|qty|quantity|net ?(wt|weight))$/,
  category: /^(category|dept|department|group|section|class|family)$/,
  normal_price: /^(normal ?price|price|regular ?price|rsp|retail ?price|selling ?price|mrp|unit ?price|price ?aed|old ?price|was)$/,
  offer_price: /^(offer ?price|promo ?price|sale ?price|special ?price|discount ?price|offer|promo|now|new ?price)$/,
  offer_start: /^(offer ?start|start|start ?date|from|valid ?from|promo ?start)$/,
  offer_end: /^(offer ?end|end|end ?date|to|until|valid ?(to|until)|promo ?end|expiry)$/,
  branch: /^(branch|store|outlet|location|shop)$/,
};
const PS_MAX = 600;

function psTemplate() {
  const ex = [
    ['6281007031107', 'Full Cream Fresh Milk', 'Almarai', '2 L', 'Fresh food', '10.50', '9.25', '2026-12-04', '2026-12-10', ''],
    ['', 'Onion India', '', '1 kg', 'Fresh food', '2.95', '', '', '', 'All branches'],
  ];
  return [PS_COLS, ...ex].map((r) => r.map((v) => (/[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v)).join(',')).join('\r\n') + '\r\n';
}

// CSV / tab-separated text (Excel "Save as CSV", or rows copied from Excel and pasted) into rows of cells.
function psSplit(text) {
  text = String(text || '').replace(/^﻿/, '');
  const first = text.split(/\r?\n/).find((l) => l.trim()) || '';
  const d = (first.match(/\t/g) || []).length ? '\t' : (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"' && cell === '') { q = true; continue; }
    if (c === d) { row.push(cell); cell = ''; continue; }
    if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x));
}

// Barcode check digit (GTIN-8/12/13/14), so typos are caught before they reach the catalogue.
function psGtinOk(b) {
  if (!/^\d{8}$|^\d{12,14}$/.test(b)) return false;
  const d = b.split('').map(Number), chk = d.pop(); let s = 0;
  d.reverse().forEach((n, i) => { s += n * (i % 2 === 0 ? 3 : 1); });
  return (10 - (s % 10)) % 10 === chk;
}
const psPrice = (v) => { const n = Number(String(v || '').replace(/aed|dhs?|د\.إ|,/gi, '').trim()); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
// Dates: 2026-12-04, 04/12/2026 or 4-12-26 (day first, as in the UAE), or an Excel serial number.
function psDate(v) {
  v = String(v || '').trim(); if (!v) return ''; let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(v))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  if (/^\d{5}$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + Number(v) * 864e5); return d.toISOString().slice(0, 10); }
  return 'bad';
}
const PS_CAT = [['fresh', /fresh|fruit|veg|meat|poultry|fish|dairy|bakery|bread|egg/], ['bev', /bever|drink|juice|water|soda|tea|coffee/], ['house', /house|clean|laundry|detergent|tissue/], ['beau', /beauty|cosmetic|personal|hair|skin|perfume/], ['baby', /baby|diaper|infant/], ['health', /health|pharma|vitamin|medic/], ['elec', /electr|tv|computer|laptop/], ['mobile', /mobile|phone|tablet/], ['appl', /appliance/], ['home', /home|kitchen|furniture/], ['fash', /fashion|cloth|apparel|shoe/], ['kids', /toy|kid/], ['sports', /sport|fitness|outdoor/], ['pets', /pet|cat food|dog/], ['stat', /station|book|office/], ['eye', /eye|optic|lens/]];
function psCat(v, fallback) { const s = String(v || '').toLowerCase(); if (CATKEYS.includes(s)) return s; for (const [k, re] of PS_CAT) if (re.test(s)) return k; for (const k of CATKEYS) if (catName(k).toLowerCase() === s) return k; return fallback || 'groc'; }

// The shared catalogue: every barcode already live on Offer Souq (from any store), plus the bundled seed list.
function psCatalog() {
  const m = new Map(Object.entries(window.CATALOG || {}));
  for (const o of S.offers) if (o.barcode && !m.has(o.barcode)) m.set(o.barcode, { n: o.title, b: o.brand || '', s: o.size || '' });
  return m;
}

function psRead(text, storeCat) {
  const grid = psSplit(text); if (!grid.length) return { rows: [], problems: [{ row: 0, msg: t('ps_empty') }], map: {} };
  const head = grid[0].map((h) => h.toLowerCase().replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim());
  const map = {}; head.forEach((h, i) => { for (const [k, re] of Object.entries(PS_SYN)) if (map[k] == null && re.test(h)) { map[k] = i; break; } });
  const problems = [];
  if (map.item_name == null) problems.push({ row: 1, msg: t('ps_no_name_col') });
  if (map.normal_price == null && map.offer_price == null) problems.push({ row: 1, msg: t('ps_no_price_col') });
  if (problems.length) return { rows: [], problems, map };
  const cat = psCatalog(), rows = [], seen = new Set();
  for (let i = 1; i < grid.length && rows.length < PS_MAX; i++) {
    const g = (k) => (map[k] != null ? grid[i][map[k]] || '' : '');
    const r = { line: i + 1, b: g('barcode').replace(/\s+/g, ''), n: g('item_name').slice(0, 140), br: g('brand').slice(0, 40), sz: g('size').slice(0, 30), c: psCat(g('category'), storeCat), p: psPrice(g('normal_price')), o: psPrice(g('offer_price')), s: psDate(g('offer_start')), e: psDate(g('offer_end')), w: g('branch').slice(0, 60), issues: [] };
    if (!r.n && !r.b) continue;
    if (!r.n) r.issues.push(t('ps_i_name'));
    if (!r.p && !r.o) r.issues.push(t('ps_i_price'));
    if (r.b && !psGtinOk(r.b)) { r.issues.push(t('ps_i_barcode')); r.bad = true; }
    if (r.p && r.o && r.o >= r.p) r.issues.push(t('ps_i_offer_high'));
    if (r.p && r.o && r.o < r.p * 0.2) r.issues.push(t('ps_i_offer_low'));
    if (r.s === 'bad' || r.e === 'bad') { r.issues.push(t('ps_i_date')); if (r.s === 'bad') r.s = ''; if (r.e === 'bad') r.e = ''; }
    if (r.o && !r.e) r.issues.push(t('ps_i_no_end'));
    if (r.s && r.e && r.e < r.s) r.issues.push(t('ps_i_date_order'));
    const key = (r.b || r.n.toLowerCase()) + '|' + r.w; if (seen.has(key)) r.issues.push(t('ps_i_dup')); seen.add(key);
    if (r.b && !r.bad && cat.has(r.b)) { r.known = cat.get(r.b); }
    rows.push(r);
  }
  if (grid.length - 1 > PS_MAX) problems.push({ row: 0, msg: t('ps_too_many', { n: PS_MAX }) });
  return { rows, problems, map };
}

function psSummary(rows) {
  return { total: rows.length, offers: rows.filter((r) => r.o && (!r.p || r.o < r.p)).length, regular: rows.filter((r) => r.p && !r.o).length, known: rows.filter((r) => r.known).length, barcodes: rows.filter((r) => r.b && !r.bad).length, issues: rows.filter((r) => r.issues.length).length };
}
const psCompact = (r) => ({ b: r.b && !r.bad ? r.b : '', n: r.n, br: r.br, sz: r.sz, c: r.c, p: r.p, o: r.o, s: r.s, e: r.e, w: r.w });

function vPriceSheet(s) {
  const ps = S.ps || {};
  const sum = ps.rows ? psSummary(ps.rows) : null;
  const shown = ps.rows ? (ps.onlyIssues ? ps.rows.filter((r) => r.issues.length) : ps.rows).slice(0, 80) : [];
  const table = ps.rows && ps.rows.length ? `<div class="tbl"><table class="t"><thead><tr><th>${esc(t('ps_c_line'))}</th><th>${esc(t('ps_c_item'))}</th><th>${esc(t('ps_c_barcode'))}</th><th class="r">${esc(t('ps_c_normal'))}</th><th class="r">${esc(t('ps_c_offer'))}</th><th>${esc(t('ps_c_dates'))}</th><th>${esc(t('ps_c_check'))}</th></tr></thead><tbody>${shown.map((r) => `<tr><td>${r.line}</td><td class="psitem"><b>${esc(r.n)}</b>${r.br || r.sz ? `<div class="note">${esc([r.br, r.sz].filter(Boolean).join(' · '))}</div>` : ''}${r.known ? `<div class="note">✓ ${esc(t('ps_known', { n: r.known.n }))}</div>` : ''}</td><td>${esc(r.b || '—')}</td><td class="r">${r.p ? esc(money(r.p)) : ''}</td><td class="r">${r.o ? esc(money(r.o)) : ''}</td><td class="note">${r.s || r.e ? esc((r.s ? fmtD(r.s) : '…') + ' – ' + (r.e ? fmtD(r.e) : '…')) : ''}</td><td>${r.issues.length ? `<span class="badge warn">${esc(r.issues.join('; '))}</span>` : '<span class="badge ok">OK</span>'}</td></tr>`).join('')}</tbody></table></div>${(ps.onlyIssues ? sum.issues : ps.rows.length) > shown.length ? `<p class="note">${esc(t('ps_more', { n: (ps.onlyIssues ? sum.issues : ps.rows.length) - shown.length }))}</p>` : ''}` : '';
  const sheets = (s.sheets || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
  return `<section class="panel" id="psPanel"><h2>${esc(t('ps_title'))}</h2><p class="note">${esc(t('ps_sub'))}</p>
    <div class="actions"><button type="button" class="small" data-act="psTemplate">${esc(t('ps_download'))}</button><span class="note">${esc(t('ps_cols'))}</span></div>
    <form id="pSheet" class="form">
      <label class="full drop">${esc(t('ps_file'))}<input id="psFile" type="file" accept=".csv,.txt,.tsv,text/csv,text/plain"></label>
      <label class="full">${esc(t('ps_paste'))}<textarea id="psPaste" rows="4" placeholder="${esc(t('ps_paste_ph'))}">${esc(ps.text && !ps.fromFile ? ps.text : '')}</textarea></label>
      <div class="full actions"><button type="button" data-act="psCheck">${esc(t('ps_check'))}</button>${ps.rows ? `<button type="button" class="small" data-act="psClear">${esc(t('ps_clear'))}</button>` : ''}</div>
      ${ps.problems && ps.problems.length ? `<div class="full flash bad">${ps.problems.map((p) => esc(p.msg)).join('<br>')}</div>` : ''}
      ${sum ? `<div class="full">${hl([[sum.total, 'ps_h_rows'], [sum.offers, 'ps_h_offers'], [sum.regular, 'ps_h_regular'], [sum.known, 'ps_h_known'], [sum.issues || null, 'ps_h_issues']])}
        ${sum.issues ? `<label class="note chk"><input type="checkbox" data-act="psOnlyIssues" ${ps.onlyIssues ? 'checked' : ''}> ${esc(t('ps_only_issues'))}</label>` : ''}${table}
        ${sum.barcodes < sum.total ? `<p class="note">${esc(t('ps_no_barcode_note', { n: sum.total - sum.barcodes }))}</p>` : ''}</div>
      <label class="full chk"><input type="checkbox" id="psConfirm" required> ${esc(t('ps_confirm'))}</label>
      <div class="full"><button class="pri" type="submit" ${!sum.total ? 'disabled' : ''}>${esc(t('ps_send', { n: sum.total }))}</button></div>` : ''}
    </form>
    ${sheets.length ? `<h3>${esc(t('ps_sent_list'))}</h3><ul class="list">${sheets.map((x) => `<li class="row"><div class="grow"><b>${esc(t('ps_sheet_of', { d: new Date(x.at || 0).toLocaleDateString(LANG === 'ar' ? 'ar-AE' : 'en-GB', { day: 'numeric', month: 'short' }) }))}</b><div class="note">${esc(t('ps_sheet_line', { n: x.count || (x.rows || []).length, o: x.offers || 0, r: x.regular || 0 }))}</div>${x.note ? `<div class="note">${esc(x.note)}</div>` : ''}</div><span class="badge ${x.status === 'imported' ? 'ok' : x.status === 'rejected' ? 'red' : 'warn'}">${esc(t(x.status === 'imported' ? 'ps_st_live' : x.status === 'rejected' ? 'p_st_changes' : 'p_st_waiting'))}</span></li>`).join('')}</ul>` : ''}
  </section>`;
}

function psCheck(text, fromFile) {
  const s = S.sub || {};
  const storeCat = s.storeId && storeOf(s.storeId) ? storeOf(s.storeId).cat : (s.cats && s.cats[0]) || 'groc';
  const res = psRead(text, storeCat);
  S.ps = Object.assign({ text, fromFile: !!fromFile, onlyIssues: false }, res);
  render(true);
}
async function psSubmit() {
  const ps = S.ps; if (!ps || !ps.rows || !ps.rows.length || !S.db || !S.uid) return;
  if (!$('#psConfirm')?.checked) { toast(t('ps_confirm_first'), true); return; }
  const sum = psSummary(ps.rows);
  let file = '';
  if (S.assets) { try { file = (await S.assets.upload(new Blob([ps.text], { type: 'text/csv' }), { type: 'text/csv' })).id; } catch (e) { console.warn(e); } }
  const item = { id: uid(), at: Date.now(), status: 'submitted', count: sum.total, offers: sum.offers, regular: sum.regular, known: sum.known, file, rows: ps.rows.map(psCompact) };
  await S.db.doc('submissions/' + S.uid).update({ sheets: [item, ...((S.sub && S.sub.sheets) || [])].slice(0, 8), updatedAt: Date.now() });
  S.ps = null; toast(t('ps_sent')); render(true);
}
function psDownloadTemplate() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + psTemplate()], { type: 'text/csv;charset=utf-8' }));
  a.download = 'offer-souq-price-sheet.csv'; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---------- console: turn a price sheet into a reviewable flyer ----------
// Offer rows become offers; normal-price rows become shelf prices (used by compare and the basket, never shown as deals).
async function subSheetOpen(subId, sid) {
  const s = S.submissions.find((x) => x.id === subId), x = s && (s.sheets || []).find((f) => f.id === sid); if (!x) return;
  S.busy = 'Preparing review'; render(true);
  let st = s.storeId && storeOf(s.storeId);
  if (!st) { toast('Link this store to a store on the site first (or review one of its flyers, which creates it).', true); S.busy = ''; render(true); return; }
  const rows = x.rows || [], today = dstr(new Date());
  const starts = rows.map((r) => r.s).filter(Boolean).sort(), ends = rows.map((r) => r.e).filter(Boolean).sort();
  const start = starts[0] || today, end = ends[ends.length - 1] || addDaysStr(today, 7);
  const draft = rows.filter((r) => r.n && (r.o || r.p)).map((r) => {
    const offer = r.o && (!r.p || r.o < r.p), title = [r.br && !String(r.n).toLowerCase().includes(String(r.br).toLowerCase()) ? r.br : '', r.n, r.sz && !String(r.n).toLowerCase().includes(String(r.sz).toLowerCase()) ? r.sz : ''].filter(Boolean).join(' ');
    return { inc: true, title: title.slice(0, 140), brand: r.br || '', cat: r.c || st.cat || 'groc', was: offer ? r.p || null : null, now: offer ? r.o : r.p, unit: r.sz || '', promo: offer ? '' : 'Regular price', barcode: r.b || '', shelf: !offer, page: null, box: null };
  });
  const ref = await S.db.collection('flyers').add({ storeId: st.id, storeName: st.name, title: 'Price list ' + new Date(x.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), sourceUrl: '', start, end, emirates: (s.emirates || st.emirates || EM).slice(), pages: [], status: 'review', draft, campaign: '', featured: false, source: 'pricesheet', createdAt: Date.now() });
  await S.db.doc('submissions/' + subId).update({ sheets: (s.sheets || []).map((f) => (f.id === sid ? Object.assign({}, f, { status: 'imported', flyerId: ref.id }) : f)) });
  S.busy = ''; location.hash = 'c-flyer-' + ref.id;
}
const addDaysStr = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
