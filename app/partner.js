// Offer Souq: store portal. A retailer signs in, describes their store once, uploads a flyer
// (PDF or page images), lets the AI read the offers, and sends it to the team for review.
// Each store writes only its own document: submissions/<their id>.

async function renderFiles(files, room) {
  const out = [];
  for (const f of [...(files || [])]) {
    if (out.length >= room) break;
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      if (!window.pdfjsLib) throw new Error('pdf');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
      const doc = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
      const n = Math.min(doc.numPages, room - out.length);
      for (let i = 1; i <= n; i++) {
        S.pu.busy = t('p_rendering', { i, n }); render(true);
        const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(2.2, 1500 / v0.width) });
        const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
        const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: cx, viewport: v }).promise;
        out.push(await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86)));
      }
    } else if (/^image\/(png|jpeg|webp)$/.test(f.type)) out.push(f);
  }
  return out;
}

const subFlyers = () => (S.sub?.flyers || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
function subStatus(x) {
  if (x.status === 'rejected') return ['p_st_changes', 'red'];
  if (x.status === 'imported') { const f = flyerOf(x.flyerId); if (f && flyerState(f) === 'live') return ['p_st_live', 'ok']; if (f && flyerState(f) === 'expired') return ['p_st_ended', '']; return ['p_st_review', 'warn']; }
  return ['p_st_waiting', 'warn'];
}

function vPartner() {
  if (!S.ready) return `<div class="grid"><div class="empty"><b>…</b></div></div>`;
  const head = `<div class="pagehead"><h1>${esc(t('p_title'))}</h1><p class="sub">${esc(t('p_sub'))}</p></div>`;
  if (!S.db || !S.uid) return head + `<p class="flash bad">${esc(t('p_signin'))}</p>`;
  if (S.canWrite === false && !S.canEdit) return head + `<p class="flash bad">${esc(t('p_access'))}</p>`;
  const s = Object.assign({}, S.claim && !(S.sub && S.sub.name) ? { name: S.claim.name, type: S.claim.type, emirates: [S.claim.em] } : {}, S.sub || {}), pu = S.pu || (S.pu = { pages: [], rows: null, title: '', start: '', end: '', busy: '' });
  const linked = s.storeId && storeOf(s.storeId);
  const profile = `<section class="panel"><h2>${esc(t('p_store'))}</h2>${linked ? `<p class="flash">${esc(t('p_linked', { s: linked.name }))}</p>` : ''}
    <form id="pStore" class="form">
      <label>${esc(t('p_name'))}<input id="pName" required maxlength="80" value="${esc(s.name || '')}"></label>
      <label>${esc(t('p_type'))}<select id="pType">${Object.entries(STYPES).map(([k, v]) => `<option value="${k}" ${s.type === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      <label>${esc(t('p_web'))}<input id="pWeb" type="url" maxlength="200" placeholder="https://" value="${esc(s.website || '')}"></label>
      <label>${esc(t('p_phone'))}<input id="pPhone" type="tel" maxlength="30" value="${esc(s.phone || '')}"></label>
      <fieldset class="full"><legend>${esc(t('p_emirates'))}</legend><div class="chips">${EM.map((e) => `<label class="chip"><input type="checkbox" name="pEm" value="${esc(e)}" ${(s.emirates || EM).includes(e) ? 'checked' : ''}> ${esc(e)}</label>`).join('')}</div></fieldset>
      <p class="note full">${esc(t('p_consent'))}</p>
      <div class="full"><button class="pri" type="submit">${esc(t(s.name ? 'p_save' : 'p_create'))}</button></div></form></section>`;
  const thumbs = pu.pages.length ? `<div class="thumbs">${pu.pages.map((p, i) => `<figure><img alt="${esc(t('p_page', { n: i + 1 }))}" src="${esc(p.url)}"><button class="small" data-act="pDropPage" data-i="${i}" aria-label="${esc(t('remove'))}">×</button></figure>`).join('')}</div>` : '';
  const rows = pu.rows ? `<h3>${esc(t('p_found', { n: pu.rows.length }))}</h3>${pu.rows.length ? `<ul class="list">${pu.rows.map((r, i) => `<li class="row"><div class="grow"><b>${esc(r.title)}</b><div class="note">${r.now != null ? 'AED ' + esc(money(r.now)) : ''}${r.was ? ` <s>${esc(money(r.was))}</s>` : ''}${r.promo ? ' · ' + esc(r.promo) : ''}</div></div><button class="small" data-act="pDropRow" data-i="${i}">${esc(t('remove'))}</button></li>`).join('')}</ul>` : `<p class="note">${esc(t('p_none_found'))}</p>`}` : '';
  const upload = s.name ? `<section class="panel"><h2>${esc(t('p_upload'))}</h2>
    <form id="pFlyer" class="form">
      <label class="full">${esc(t('p_ftitle'))}<input id="pfTitle" maxlength="100" value="${esc(pu.title)}" placeholder="${esc(t('p_ftitle_ph'))}"></label>
      <label>${esc(t('p_from'))}<input id="pfStart" type="date" value="${esc(pu.start)}"></label>
      <label>${esc(t('p_until'))}<input id="pfEnd" type="date" value="${esc(pu.end)}"></label>
      <label class="full drop" id="pdrop">${esc(t('p_files'))}<input id="pfile" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple></label>
      <div class="full">${thumbs}${pu.busy ? `<p class="flash">${esc(pu.busy)}</p>` : ''}${rows}</div>
      <div class="full actions">${pu.pages.length && !pu.rows && S.sample ? `<button type="button" data-act="pRead" ${pu.busy ? 'disabled' : ''}>${esc(t('p_read'))}</button>` : ''}
        <button class="pri" type="submit" ${!pu.pages.length || pu.busy ? 'disabled' : ''}>${esc(t('p_send'))}</button></div>
      ${!S.sample && pu.pages.length ? `<p class="note full">${esc(t('p_no_ai'))}</p>` : ''}
    </form></section>` : '';
  const svcForm = s.name && SVC_KEYS.includes(s.type) ? `<section class="panel"><h2>${esc(t('p_svc_t'))}</h2><p class="note">${esc(t('p_svc_sub'))}</p>
    <form id="pSvc" class="form">
      <label class="full">${esc(t('p_svc_title'))}<input id="psTitle" required maxlength="100" placeholder="${esc(t('p_svc_ph'))}"></label>
      <label>${esc(t('p_svc_now'))}<input id="psNow" type="number" min="0" step="0.01" inputmode="decimal"></label>
      <label>${esc(t('p_svc_was'))}<input id="psWas" type="number" min="0" step="0.01" inputmode="decimal"></label>
      <label>${esc(t('p_from'))}<input id="psStart" type="date"></label>
      <label>${esc(t('p_until'))}<input id="psEnd" type="date" required></label>
      <label class="full">${esc(t('p_svc_where'))}<input id="psWhere" maxlength="120" placeholder="${esc(t('p_svc_where_ph'))}"></label>
      <div class="full"><button class="pri" type="submit">${esc(t('p_send'))}</button></div></form></section>` : '';
  const list = subFlyers();
  const mine = `<section class="panel"><h2>${esc(t('p_yours'))}</h2>${list.length ? `<ul class="list">${list.map((x) => { const [k, cls] = subStatus(x); const f = x.flyerId && flyerOf(x.flyerId); return `<li class="row"><div class="grow"><h3>${esc(x.title || t('p_untitled'))}</h3><div class="note">${x.start ? esc(fmtD(x.start)) + ' – ' + esc(fmtD(x.end)) + ' · ' : ''}${esc(t('n_offers', { n: (x.rows || []).length }))} · ${esc(t('p_pages', { n: (x.pages || []).length }))}</div>${x.note ? `<div class="note">${esc(x.note)}</div>` : ''}</div><span class="badge ${cls}">${esc(t(k))}</span>${f && flyerState(f) === 'live' ? `<a class="btn small" href="#fly-${esc(f.id)}">${esc(t('open'))}</a>` : ''}</li>`; }).join('')}</ul>` : `<p class="note">${esc(t('p_none_yet'))}</p>`}</section>`;
  return head + `<div class="cols">${profile}<div>${svcForm}${upload}${mine}</div></div>`;
}

async function partnerTake(files) {
  const pu = S.pu; if (!pu) return;
  try { const blobs = await renderFiles(files, 12 - pu.pages.length); for (const b of blobs) pu.pages.push({ blob: b, url: URL.createObjectURL(b) }); pu.rows = null; }
  catch (e) { console.error(e); toast(t('p_bad_file'), true); }
  pu.busy = ''; render(true);
}
async function partnerSubmit(e) {
  const id = e.target.id;
  if (id === 'pStore') {
    const name = $('#pName').value.trim(); if (!name) return true;
    const em = [...document.querySelectorAll('input[name=pEm]:checked')].map((x) => x.value).filter((x) => EM.includes(x));
    const web = $('#pWeb').value.trim();
    const body = Object.assign({}, S.sub || {}, { name: name.slice(0, 80), type: STYPES[$('#pType').value] ? $('#pType').value : 'other', website: /^https:\/\//i.test(web) ? web.slice(0, 200) : '', phone: $('#pPhone').value.trim().slice(0, 30), emirates: em.length ? em : EM.slice(), flyers: S.sub?.flyers || [], updatedAt: Date.now() });
    await S.db.doc('submissions/' + S.uid).set(body); toast(t('p_saved')); return true;
  }
  if (id === 'pSvc') {
    const title = $('#psTitle').value.trim(), now = Number($('#psNow').value) || null, was = Number($('#psWas').value) || null, start = $('#psStart').value, end = $('#psEnd').value, where = $('#psWhere').value.trim();
    if (!title || !pd(end)) { toast(t('p_dates'), true); return true; }
    if (start && end < start) { toast(t('p_dates'), true); return true; }
    const item = { id: uid(), kind: 'service', title: title.slice(0, 100), start: pd(start) ? start : '', end, pages: [], rows: [Object.assign(cleanRow({ title: title + (where ? ' (' + where + ')' : ''), now, was }), { inc: true })], status: 'submitted', at: Date.now() };
    await S.db.doc('submissions/' + S.uid).update({ flyers: [item, ...(S.sub?.flyers || [])].slice(0, 20), updatedAt: Date.now() });
    toast(t('p_sent')); e.target.reset(); render(true); return true;
  }
  if (id === 'pFlyer') {
    const pu = S.pu; if (!pu || !pu.pages.length || !S.assets) { if (!S.assets) toast(t('p_access'), true); return true; }
    pu.title = $('#pfTitle').value.trim(); pu.start = $('#pfStart').value; pu.end = $('#pfEnd').value;
    if (pu.start && pu.end && pu.end < pu.start) { toast(t('p_dates'), true); return true; }
    const ids = [];
    for (let i = 0; i < pu.pages.length; i++) { pu.busy = t('p_uploading', { i: i + 1, n: pu.pages.length }); render(true); ids.push((await S.assets.upload(pu.pages[i].blob, { type: pu.pages[i].blob.type || 'image/jpeg' })).id); }
    const item = { id: uid(), title: pu.title.slice(0, 100), start: pd(pu.start) ? pu.start : '', end: pd(pu.end) ? pu.end : '', pages: ids, rows: (pu.rows || []).map(cleanRow).slice(0, 120), status: 'submitted', at: Date.now() };
    const flyers = [item, ...(S.sub?.flyers || [])].slice(0, 20);
    await S.db.doc('submissions/' + S.uid).update({ flyers, updatedAt: Date.now() });
    S.pu = null; toast(t('p_sent')); render(true); return true;
  }
  return false;
}
async function partnerClick(a, b) {
  const pu = S.pu;
  if (a === 'pDropPage' && pu) { pu.pages.splice(Number(b.dataset.i), 1); pu.rows = null; render(true); return true; }
  if (a === 'pDropRow' && pu && pu.rows) { pu.rows.splice(Number(b.dataset.i), 1); render(true); return true; }
  if (a === 'pRead' && pu && S.sample) {
    pu.title = $('#pfTitle')?.value.trim() || pu.title; pu.start = $('#pfStart')?.value || pu.start; pu.end = $('#pfEnd')?.value || pu.end;
    pu.busy = t('p_reading'); render(true);
    try {
      const { meta, rows } = await aiRead(pu.pages.map((p) => p.blob), S.sub?.name || 'this store');
      pu.rows = rows; if (!pu.title && meta.title) pu.title = String(meta.title).slice(0, 100);
      if (!pu.start && meta.from && pd(String(meta.from))) pu.start = String(meta.from);
      if (!pu.end && meta.to && pd(String(meta.to))) pu.end = String(meta.to);
    } catch (e) { console.error(e); toast(e && e.code === 'rate_limited' ? t('p_ai_busy') : t('p_ai_fail'), true); }
    S.busy = ''; pu.busy = ''; render(true); return true;
  }
  return false;
}
function partnerChange(el) { if (el.id === 'pfile') { S.pu = S.pu || { pages: [], rows: null, title: '', start: '', end: '', busy: '' }; S.pu.busy = t('p_preparing'); render(true); partnerTake(el.files); return true; } return false; }

// ---------- console: store submissions ----------
function cSubs() {
  const subs = S.submissions.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const waiting = subs.reduce((n, s) => n + (s.flyers || []).filter((x) => x.status === 'submitted').length, 0);
  return `<div class="pagehead"><h1>Store uploads</h1><p class="sub">Flyers that stores sent through the store portal (${esc(APP_URL)}#partner). Open one to check the AI's reading and publish it. ${waiting} waiting.</p></div>${connNote()}
  ${subs.length ? subs.map((s) => { const st = s.storeId && storeOf(s.storeId); return `<section class="panel"><div class="colhead"><div><h2 style="margin:0">${esc(s.name || 'Unnamed store')}</h2><div class="note">${esc(STYPES[s.type] || '')}${s.phone ? ' · ' + esc(s.phone) : ''}${safeUrl(s.website) ? ` · <a href="${esc(safeUrl(s.website))}" target="_blank" rel="noopener nofollow">website</a>` : ''} · ${st ? 'linked to ' + esc(st.name) : 'not linked yet'}</div></div>
    <label class="note">Link to<select data-act="subLink" data-id="${esc(s.id)}"><option value="">New store from this profile</option>${S.stores.map((x) => `<option value="${esc(x.id)}" ${s.storeId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>
    <ul class="list">${(s.flyers || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0)).map((x) => { const [k, cls] = subStatus(x); return `<li class="row"><div class="grow"><h3>${esc(x.title || 'Untitled flyer')}</h3><div class="note">${x.start ? esc(fmtD(x.start)) + ' – ' + esc(fmtD(x.end)) + ' · ' : 'no dates · '}${(x.rows || []).length} offers read · ${(x.pages || []).length} pages · sent ${esc(new Date(x.at || 0).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</div></div>
      <span class="badge ${cls}">${esc(STR.en[k])}</span>${x.status === 'submitted' ? `<button class="small pri" data-act="subOpen" data-id="${esc(s.id)}" data-f="${esc(x.id)}">Review</button><button class="small" data-act="subReject" data-id="${esc(s.id)}" data-f="${esc(x.id)}">Ask for changes</button>` : x.flyerId && flyerOf(x.flyerId) ? `<a class="btn small" href="#c-flyer-${esc(x.flyerId)}">Open</a>` : ''}</li>`; }).join('') || '<li class="note">No flyers yet.</li>'}</ul></section>`; }).join('') : `<section class="panel"><p class="note">No store has used the portal yet. Share ${esc(APP_URL)}#partner with a store and give them Contributor access.</p></section>`}`;
}
async function subOpen(subId, fid) {
  const s = S.submissions.find((x) => x.id === subId), x = s && (s.flyers || []).find((f) => f.id === fid); if (!x) return;
  S.busy = 'Preparing review'; render(true);
  let st = s.storeId && storeOf(s.storeId);
  if (!st) {
    let id = slug(s.name).slice(0, 50) || 'store-' + uid(); if (storeOf(id)) id += '-' + uid().slice(0, 4);
    await S.db.doc('stores/' + id).set({ name: s.name, cat: SVC_KEYS.includes(s.type) ? s.type : s.type === 'elec' ? 'elec' : s.type === 'fashion' ? 'fash' : s.type === 'pharmacy' ? 'health' : s.type === 'home' ? 'home' : 'groc', type: s.type || 'other', emirates: s.emirates || EM.slice(), perm: 'granted', online: safeUrl(s.website), notes: 'Joined through the store portal; uploads its own flyers.', channels: [], branches: [], createdAt: Date.now() });
    st = { id, name: s.name, emirates: s.emirates || EM.slice() };
  } else if (st.perm !== 'granted') await S.db.doc('stores/' + st.id).update({ perm: 'granted' });
  const ref = await S.db.collection('flyers').add({ storeId: st.id, storeName: st.name, title: x.title || '', sourceUrl: '', start: x.start || '', end: x.end || '', emirates: (s.emirates || st.emirates || EM).slice(), pages: x.pages || [], status: 'review', draft: (x.rows || []).map((r) => Object.assign({ inc: true }, r)), campaign: '', featured: false, source: 'portal', createdAt: Date.now() });
  const flyers = (s.flyers || []).map((f) => (f.id === fid ? Object.assign({}, f, { status: 'imported', flyerId: ref.id }) : f));
  await S.db.doc('submissions/' + subId).update({ storeId: st.id, flyers });
  S.busy = ''; location.hash = 'c-flyer-' + ref.id;
}
async function subsClick(a, b) {
  if (a === 'subOpen') { await subOpen(b.dataset.id, b.dataset.f); return true; }
  if (a === 'subReject') {
    const s = S.submissions.find((x) => x.id === b.dataset.id); if (!s) return true;
    const note = 'Please upload clearer pages or add the offer dates.';
    await S.db.doc('submissions/' + s.id).update({ flyers: (s.flyers || []).map((f) => (f.id === b.dataset.f ? Object.assign({}, f, { status: 'rejected', note }) : f)) });
    toast('The store will see that changes are needed.'); return true;
  }
  return false;
}
function subsChange(el) {
  if (el.dataset.act !== 'subLink') return false;
  S.db.doc('submissions/' + el.dataset.id).update({ storeId: el.value || null }).catch((e) => toast(dbErr(e), true)); return true;
}
