// Offer Souq pilot: team console (views, actions). Team text is English.
const catEn = (k) => CAT_NAMES.en[catKey(k)];

function connNote() {
  if (!S.db) return `<p class="flash bad">Open this page in Claude, signed in, to load and save data.</p>`;
  if (S.canWrite === false && !S.canEdit) return `<p class="flash bad">You can view but not change data. Ask the owner for Contributor or Editor access.</p>`;
  return '';
}
const isDue = (c) => { if (!c.last) return true; const n = -(left(c.last) ?? 99); return c.cadence === 'weekly' ? n >= 7 : n >= 1; };

// ---------- today ----------
function cToday() {
  const due = []; for (const s of S.stores) if (!s.hidden) for (const c of (s.channels || [])) if (isDue(c)) due.push({ s, c });
  const rev = S.flyers.filter((f) => flyerState(f) === 'review'), cap = S.flyers.filter((f) => flyerState(f) === 'capture'), lo = liveOffers(), open = S.reports.filter((r) => !r.resolved);
  const ending = S.flyers.filter((f) => flyerState(f) === 'live' && left(f.end) <= 2).sort((a, b) => String(a.end).localeCompare(String(b.end)));
  const followers = new Set(S.saves.map((s) => s.id)).size;
  return `<div class="pagehead"><h1>Today</h1><p class="sub">${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}. Check channels, add flyers, review what the AI read, publish.</p></div>${connNote()}
  <div class="stats">
    <div class="stat ${due.length ? 'hot' : ''}"><b>${due.length}</b><span>channels to check</span></div>
    <div class="stat ${rev.length ? 'hot' : ''}"><b>${rev.length}</b><span>flyers to review</span></div>
    <div class="stat"><b>${lo.length}</b><span>offers live now</span></div>
    <div class="stat ${open.length ? 'hot' : ''}"><b>${open.length}</b><span>shopper reports</span></div>
    <div class="stat"><b>${followers}</b><span>shoppers saving offers</span></div>
  </div>
  <div class="cols"><section class="panel"><h2>Channels to check</h2>
    ${!S.stores.length ? `<p class="note">No stores yet. <a href="#c-store-new">Add the first store</a>.</p>` : !due.length ? `<p class="note">All caught up.</p>` :
      `<ul class="list">${due.map(({ s, c }) => { const u = safeUrl(c.url); return `<li class="row"><div class="grow"><h3>${esc(s.name)}</h3><div class="note">${esc(CH[c.type] || 'Channel')} · ${c.cadence} · ${c.last ? 'checked ' + esc(fmtD(c.last)) : 'never checked'}</div></div>
      <div class="actions">${u ? `<a class="btn small" href="${esc(u)}" target="_blank" rel="noopener">Open ↗</a>` : ''}<button class="small" data-act="checked" data-s="${esc(s.id)}" data-c="${esc(c.id)}">Nothing new</button><button class="small pri" data-act="newflyer" data-s="${esc(s.id)}" data-c="${esc(c.id)}">Add flyer</button></div></li>`; }).join('')}</ul>`}
  </section><div>
    <section class="panel"><h2>To review</h2>${rev.length ? rev.map(flyerBtn).join('') : `<p class="note">Nothing waiting.</p>`}</section>
    ${cap.length ? `<section class="panel"><h2>Links to capture</h2>${cap.map(flyerBtn).join('')}</section>` : ''}
    <section class="panel"><h2>Ending in 2 days</h2>${ending.length ? `<ul class="list">${ending.map((f) => `<li class="row"><div class="grow"><h3>${esc(f.title || 'Flyer')}</h3><div class="note">${esc(storeOf(f.storeId)?.name || '')} · ${f.count || 0} offers</div></div><span class="badge red">ends ${esc(fmtD(f.end))}</span></li>`).join('')}</ul>` : `<p class="note">No live flyer ends soon.</p>`}</section>
  </div></div>`;
}

// ---------- flyers ----------
function flyerBtn(f) {
  const st = flyerState(f), img = (f.pages || [])[0];
  return `<button class="fl" data-act="openflyer" data-f="${esc(f.id)}">${img ? `<img alt="" src="/_blob/${esc(img)}">` : `<span class="ph"></span>`}
  <span class="grow"><b style="display:block">${esc(f.title || 'Untitled flyer')}</b><span class="note">${esc(storeOf(f.storeId)?.name || f.storeName || '')} · ${f.start ? esc(fmtD(f.start)) + ' – ' + esc(fmtD(f.end)) : 'dates not set'}${f.featured ? ' · ★ featured' : ''}${f.campaign ? ' · ' + esc(CAMPAIGNS[f.campaign] || '') : ''}</span><br>
  <span class="note">${st === 'capture' ? 'link waiting for pages' : st === 'review' ? ((f.draft || []).length + ' offers found') : ((f.count || 0) + ' offers')}</span></span>
  <span class="badge ${st === 'live' ? 'ok' : st === 'review' || st === 'capture' ? 'warn' : st === 'rejected' ? 'red' : ''}">${{ live: 'Live', expired: 'Expired', review: 'To review', rejected: 'Rejected', capture: 'To capture' }[st]}</span></button>`;
}
function cFlyers() {
  const groups = { review: [], capture: [], live: [], expired: [], rejected: [] };
  for (const f of [...S.flyers].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))) groups[flyerState(f)].push(f);
  const up = S.up && !S.up.attachTo ? S.up : (S.up = { storeId: S.up?.storeId || '', pages: [], title: '', sourceUrl: '', attachTo: null });
  return `<div class="pagehead"><h1>Flyers</h1><p class="sub">Upload a PDF or paste screenshots; the AI reads every offer and where it sits on the page. Check it against the flyer and publish.</p></div>${connNote()}
  <div class="cols"><section>
    <div class="tabs">${[['review', 'To review'], ['capture', 'Links to capture'], ['live', 'Live'], ['expired', 'Expired'], ['rejected', 'Rejected']].map(([k, l]) => `<button class="small" data-act="fstat" data-k="${k}" aria-pressed="${S.fstat === k}">${l} (${groups[k].length})</button>`).join('')}</div>
    ${groups[S.fstat].length ? groups[S.fstat].map(flyerBtn).join('') : `<div class="empty"><b>Nothing here</b></div>`}
  </section><section>
    <form class="panel" id="linkForm"><h2>Add from a link</h2><p class="note" style="margin-top:0">Paste a public link (PDF, store page, Calaméo, Instagram). The pilot can't download from other websites, so it is queued under Links to capture.</p>
      <div class="form"><label>Store<select id="lstore" required><option value="">Choose a store…</option>${S.stores.map((s) => `<option value="${esc(s.id)}" ${up.storeId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label><label>Link<input id="lurl" type="url" placeholder="https://…" required></label></div>
      <div class="actions" style="margin-top:12px"><button class="pri" type="submit">Add link</button></div></form>
    <section class="panel"><h2>Upload a flyer</h2>${!S.assets ? `<p class="flash bad">Uploading needs Contributor or Editor access.</p>` : ''}
      <div class="form"><label class="full">Store<select data-uf="storeId"><option value="">Choose a store…</option>${S.stores.map((s) => `<option value="${esc(s.id)}" ${up.storeId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        <div class="full drop" id="drop"><p style="margin:0 0 10px;font-weight:600">Drop a PDF or page images, or paste a screenshot (Ctrl+V / ⌘V)</p><label class="btn" style="display:inline-flex;width:auto">Choose files<input id="file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple style="position:absolute;opacity:0;width:1px;height:1px"></label><p class="note" style="margin-bottom:0">PDFs are split into pages (first 12).</p></div>
        ${up.pages.length ? `<div class="full"><div class="thumbs" id="upthumbs"></div><span class="note">${up.pages.length} page(s) ready</span> <button class="ghost" data-act="clearup">Clear</button></div>` : ''}
        <label class="full">Flyer title (optional)<input data-uf="title" value="${esc(up.title)}"></label>
        <label class="full">Store's page for this flyer (optional)<input data-uf="sourceUrl" value="${esc(up.sourceUrl)}" placeholder="https://"></label></div>
      <div class="actions" style="margin-top:14px"><button class="pri" data-act="saveflyer" ${(!S.assets || !up.storeId || !up.pages.length || S.busy) ? 'disabled' : ''}>${S.sample ? 'Upload and read with AI' : 'Upload flyer'}</button>${S.busy ? `<span class="prog"><span class="spin"></span>${esc(S.busy)}</span>` : ''}</div>
      ${!S.sample ? `<p class="note">AI reading isn't available in this view; you'll type offers by hand.</p>` : ''}</section>
  </section></div>`;
}
function paintThumbs() { const box = $('#upthumbs'); if (!box || !S.up) return; box.replaceChildren(...S.up.pages.map((p, i) => { const im = new Image(); im.alt = 'Page ' + (i + 1); im.src = p.url; return im; })); }
function fromFlyer(f) {
  const d = Object.assign({ title: '', start: '', end: '', emirates: [], pages: [], draft: [], sourceUrl: '', campaign: '', featured: false }, clone(f), { id: f.id });
  if (f.status === 'published' && !(f.draft || []).length) d.draft = S.offers.filter((o) => o.flyerId === f.id).map((o) => ({ inc: true, title: o.title, brand: o.brand || '', cat: o.cat, was: o.was ?? null, now: o.now ?? null, unit: o.unit || '', promo: o.promo || '', page: o.page ?? null, box: o.box || null }));
  if (!d.emirates.length) d.emirates = (storeOf(f.storeId)?.emirates || []).slice();
  return d;
}
function cFlyer() {
  const f = flyerOf(S.route.id);
  if (!f) return S.ready ? `<div class="pagehead"><h1>Flyer not found</h1><p><a href="#c-flyers">Back to flyers</a></p></div>` : '';
  if (!S.fd || S.fd.id !== f.id) S.fd = fromFlyer(f);
  const fd = S.fd, st = flyerState(f), store = storeOf(f.storeId);
  if (st === 'capture') {
    const u = safeUrl(f.sourceUrl), ready = S.up && S.up.attachTo === f.id && S.up.pages.length;
    return `<div class="pagehead"><div class="crumbs"><a href="#c-flyers">Flyers</a> / ${esc(store?.name || '')}</div><h1>Capture this flyer</h1><p class="sub">Open the link, then drop the PDF here, choose files, or paste a screenshot. The AI then reads it.</p></div>
    <div class="panel" style="max-width:760px">${u ? `<p><a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Open the link ↗</a> <span class="note">${esc(u)}</span></p>` : `<p class="note">${esc(f.sourceUrl || '')}</p>`}
    ${!S.assets ? `<p class="flash bad">Attaching pages needs Contributor or Editor access.</p>` : ''}
    <div class="drop" id="drop"><p style="margin:0 0 10px;font-weight:600">Drop the PDF or screenshots here</p><label class="btn" style="display:inline-flex;width:auto">Choose files<input id="file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple style="position:absolute;opacity:0;width:1px;height:1px"></label></div>
    ${ready ? `<div class="thumbs" id="upthumbs"></div><p class="note">${S.up.pages.length} page(s) ready</p>` : ''}
    <div class="actions" style="margin-top:14px"><button class="pri" data-act="attach" ${(!S.assets || !ready || S.busy) ? 'disabled' : ''}>${S.sample ? 'Attach and read with AI' : 'Attach pages'}</button>${S.busy ? `<span class="prog"><span class="spin"></span>${esc(S.busy)}</span>` : ''}
    <button class="ghost" data-act="delflyer">${S.confirm === f.id ? 'Click again to remove this link' : 'Remove link'}</button></div></div>`;
  }
  const inc = fd.draft.filter((r) => r.inc && String(r.title || '').trim() && (r.now || r.promo)).length;
  const located = fd.draft.filter((r) => Array.isArray(r.box)).length;
  return `<div class="pagehead"><div class="crumbs"><a href="#c-flyers">Flyers</a> / ${esc(store?.name || '')}</div>
  <div class="actions" style="justify-content:space-between"><h1>${esc(fd.title || 'Untitled flyer')}</h1><span class="badge ${st === 'live' ? 'ok' : 'warn'}">${{ live: 'Live', expired: 'Expired', review: 'Not published', rejected: 'Rejected' }[st]}</span></div></div>
  ${S.flash ? `<p class="flash ${S.flash.ok ? 'ok' : 'bad'}">${esc(S.flash.text)}</p>` : ''}
  <div class="cols" style="grid-template-columns:minmax(0,1fr) minmax(0,1.4fr)">
  <section><div class="thumbs" style="flex-wrap:wrap">${(fd.pages || []).map((p, i) => `<button data-act="inflyer" data-f="${esc(fd.id)}" data-i="${i}" aria-label="View page ${i + 1}"><img alt="Flyer page ${i + 1}" src="/_blob/${esc(p)}" style="height:${fd.pages.length > 1 ? 200 : 420}px"></button>`).join('')}</div>
    <p class="note">Tap a page to read it full screen.${located ? ` ${located} offers are pinned to their spot on the page, so shoppers can tap them in the flyer.` : ''}</p></section>
  <section class="panel"><div class="form">
    <label class="full">Flyer title<input data-ff="title" value="${esc(fd.title)}"></label>
    <label>Valid from<input type="date" data-ff="start" value="${esc(fd.start)}"></label><label>Valid until<input type="date" data-ff="end" value="${esc(fd.end)}"></label>
    <div class="full"><label style="margin-bottom:6px">Emirates</label><div class="checks">${EM.map((e) => `<label><input type="checkbox" data-fem="${esc(e)}" ${fd.emirates.includes(e) ? 'checked' : ''}>${esc(e)}</label>`).join('')}</div></div>
    <label>Season or campaign<select data-ff="campaign"><option value="">None</option>${Object.entries(CAMPAIGNS).map(([k, v]) => `<option value="${k}" ${fd.campaign === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <label style="display:flex;gap:8px;align-items:center;align-self:end"><input class="tick" type="checkbox" data-ff="featured" ${fd.featured ? 'checked' : ''}>Feature on the home banner</label>
    <label class="full">Store's page for this flyer (shown to shoppers)<input data-ff="sourceUrl" value="${esc(fd.sourceUrl || '')}" placeholder="https://"></label></div>
    <div class="actions" style="justify-content:space-between;margin:18px 0 8px"><h3 data-count>Offers (${inc} of ${fd.draft.length} will publish)</h3>
      <div class="actions">${S.sample ? `<button class="small" data-act="reread" ${S.busy ? 'disabled' : ''}>${fd.draft.length ? 'Read again with AI' : 'Read with AI'}</button>` : ''}<button class="small" data-act="addrow">Add offer</button></div></div>
    ${S.busy ? `<p class="prog"><span class="spin"></span>${esc(S.busy)}</p>` : ''}
    ${fd.draft.length ? `<div class="tbl"><table class="t"><thead><tr><th>Use</th><th>Product</th><th>Brand</th><th>Category</th><th>Was</th><th>Now (AED)</th><th>Unit</th><th>Promo</th><th>Pin</th></tr></thead><tbody>
    ${fd.draft.map((r, i) => `<tr class="${r.inc ? '' : 'off'}"><td class="ck"><input class="tick" type="checkbox" data-ri="${i}" data-rf="inc" ${r.inc ? 'checked' : ''} aria-label="Include"></td>
      <td><input data-ri="${i}" data-rf="title" value="${esc(r.title)}" style="min-width:13em"></td><td><input data-ri="${i}" data-rf="brand" value="${esc(r.brand || '')}" style="width:7em"></td>
      <td><select data-ri="${i}" data-rf="cat">${CATKEYS.map((k) => `<option value="${k}" ${catKey(r.cat) === k ? 'selected' : ''}>${esc(catEn(k))}</option>`).join('')}</select></td>
      <td class="num"><input inputmode="decimal" data-ri="${i}" data-rf="was" value="${r.was ?? ''}"></td><td class="num"><input inputmode="decimal" data-ri="${i}" data-rf="now" value="${r.now ?? ''}"></td>
      <td><input data-ri="${i}" data-rf="unit" value="${esc(r.unit || '')}" placeholder="per kg" style="width:6em"></td><td><input data-ri="${i}" data-rf="promo" value="${esc(r.promo || '')}" style="min-width:8em"></td>
      <td class="note">${Array.isArray(r.box) ? 'p.' + ((r.page ?? 0) + 1) : '—'}</td></tr>`).join('')}
    </tbody></table></div>` : `<p class="note">No offers yet. ${S.sample ? 'Run the AI or add offers by hand.' : 'Add offers by hand.'}</p>`}
    <div class="actions" style="margin-top:16px"><button class="pri" data-act="publish" ${S.busy || !inc ? 'disabled' : ''}>${st === 'live' || st === 'expired' ? 'Update live offers' : 'Publish to site'}</button><button data-act="savedraft" ${S.busy ? 'disabled' : ''}>Save draft</button>${f.status === 'published' ? `<button data-act="unpublish" ${S.busy ? 'disabled' : ''}>Take offline</button>` : ''}</div>
    <p class="note">Offers publish with the flyer's dates and emirates and leave the site by themselves after the end date. Past offers stay as price history.</p>
  </section></div>
  <div class="actions" style="margin-top:20px">${f.status !== 'rejected' ? `<button class="small" data-act="reject" ${S.busy ? 'disabled' : ''}>Reject (not a flyer, duplicate, or no permission)</button>` : ''}<button class="small ghost" data-act="delflyer" ${S.busy ? 'disabled' : ''}>${S.confirm === fd.id ? 'Click again to delete for good' : 'Delete flyer'}</button></div>`;
}

// ---------- stores ----------
function blankStore() { return { name: '', cat: 'groc', type: 'super', emirates: EM.slice(), perm: 'not-asked', website: '', online: '', notes: '', hidden: false, channels: [{ id: uid(), type: 'website', url: '', cadence: 'daily', last: '' }], branches: [] }; }
function cStores() {
  const list = [...S.stores].sort((a, b) => String(a.name).localeCompare(String(b.name))), lo = liveOffers();
  return `<div class="pagehead actions" style="justify-content:space-between"><h1>Stores</h1><a class="btn pri" href="#c-store-new">Add a store</a></div>${connNote()}
  <div class="tbl" style="margin-top:14px"><table class="t"><thead><tr><th>Store</th><th>Type</th><th>Channels</th><th>Branches</th><th>Permission</th><th>Live offers</th><th>Status</th></tr></thead><tbody>
  ${list.map((s) => { const p = PERM[s.perm] || PERM['not-asked']; return `<tr><td><a href="#c-store-${esc(s.id)}"><b>${esc(s.name)}</b></a></td><td>${esc(STYPES[s.type] || '—')}</td><td>${(s.channels || []).map((c) => esc(CH[c.type] || 'Other')).join(', ') || '—'}</td><td>${(s.branches || []).length}</td><td><span class="badge ${p[1]}">${p[0]}</span></td><td>${lo.filter((o) => o.storeId === s.id).length}</td><td>${s.hidden ? '<span class="badge red">Hidden</span>' : '<span class="badge ok">Visible</span>'}</td></tr>`; }).join('') || '<tr><td colspan="7">No stores yet.</td></tr>'}
  </tbody></table></div>`;
}
function cEditStore() {
  if (!S.sd || (S.route.id !== 'new' && S.sd.id !== S.route.id)) { const s = S.route.id === 'new' ? null : storeOf(S.route.id); S.sd = s ? Object.assign(blankStore(), clone(s), { id: s.id }) : blankStore(); }
  const sd = S.sd;
  return `<div class="pagehead"><div class="crumbs"><a href="#c-stores">Stores</a> / ${esc(sd.name || 'New store')}</div><h1>${esc(sd.name || 'New store')}</h1></div>${connNote()}
  <div class="panel" style="margin-top:14px"><div class="form">
    <label class="full">Store name<input data-sf="name" value="${esc(sd.name)}" maxlength="80"></label>
    <label>Store type<select data-sf="type">${Object.entries(STYPES).map(([k, v]) => `<option value="${k}" ${sd.type === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <label>Main category<select data-sf="cat">${CATKEYS.map((k) => `<option value="${k}" ${catKey(sd.cat) === k ? 'selected' : ''}>${esc(catEn(k))}</option>`).join('')}</select></label>
    <label>Permission to list<select data-sf="perm">${Object.entries(PERM).map(([k, v]) => `<option value="${k}" ${sd.perm === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>
    <label>Online shop link (shown to shoppers)<input data-sf="online" value="${esc(sd.online || '')}" placeholder="https://"></label>
    <div class="full"><label style="margin-bottom:6px">Emirates with branches</label><div class="checks">${EM.map((e) => `<label><input type="checkbox" data-sem="${esc(e)}" ${(sd.emirates || []).includes(e) ? 'checked' : ''}>${esc(e)}</label>`).join('')}</div></div>
    <div class="full"><label style="margin-bottom:8px">Channels where this store publishes flyers</label>
      ${sd.channels.map((c, i) => `<div class="chrow"><select data-ci="${i}" data-cf="type" aria-label="Channel type">${Object.entries(CH).map(([k, v]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select><input class="u" data-ci="${i}" data-cf="url" value="${esc(c.url || '')}" placeholder="https://…" aria-label="Link"><select data-ci="${i}" data-cf="cadence" aria-label="How often"><option value="daily" ${c.cadence !== 'weekly' ? 'selected' : ''}>Daily</option><option value="weekly" ${c.cadence === 'weekly' ? 'selected' : ''}>Weekly</option></select><button class="ghost" data-act="rmch" data-i="${i}">Remove</button></div>`).join('')}
      <button class="small" data-act="addch">Add channel</button></div>
    <div class="full"><label style="margin-bottom:8px">Branches (shown with hours and directions)</label>
      ${(sd.branches || []).map((b, i) => `<div class="brow"><input data-bi="${i}" data-bf="name" value="${esc(b.name || '')}" placeholder="Branch name, e.g. Al Barsha"><select data-bi="${i}" data-bf="emirate">${EM.map((e) => `<option ${b.emirate === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select><input data-bi="${i}" data-bf="address" value="${esc(b.address || '')}" placeholder="Address or landmark"><input data-bi="${i}" data-bf="hours" value="${esc(b.hours || '')}" placeholder="Hours, e.g. 8am–12am"><input data-bi="${i}" data-bf="phone" value="${esc(b.phone || '')}" placeholder="Phone"><button class="ghost" data-act="rmbr" data-i="${i}">Remove</button></div>`).join('')}
      <button class="small" data-act="addbr">Add branch</button></div>
    <label class="full">Notes<textarea data-sf="notes">${esc(sd.notes || '')}</textarea></label>
    <label class="full" style="display:flex;gap:8px;align-items:center"><input class="tick" type="checkbox" data-sf="hidden" ${sd.hidden ? 'checked' : ''}>Hide this store and all its offers from shoppers (removal requests)</label>
  </div><div class="actions" style="margin-top:16px"><button class="pri" data-act="savestore" ${S.busy ? 'disabled' : ''}>Save store</button><a class="btn" href="#c-stores">Cancel</a>${sd.id ? `<button class="ghost" data-act="delstore" style="margin-left:auto">${S.confirm === sd.id ? 'Click again: deletes the store, its flyers and offers' : 'Delete store'}</button>` : ''}</div></div>`;
}

// ---------- coupons & events ----------
function cCoupons() {
  const e = S.edit && S.edit.kind === 'coupon' ? S.edit : null;
  return `<div class="pagehead actions" style="justify-content:space-between"><h1>Coupons</h1><div class="actions"><a class="btn" href="#c-events">Events & contests</a><button class="pri" data-act="newcoupon">Add coupon</button></div></div>${connNote()}
  ${e ? `<form class="panel" id="couponForm" style="margin:14px 0"><h2>${e.id ? 'Edit coupon' : 'New coupon'}</h2><div class="form">
    <label>Store<select id="cpstore">${S.stores.map((s) => `<option value="${esc(s.id)}" ${e.storeId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label>Discount label<input id="cpdisc" value="${esc(e.discount || '')}" placeholder="e.g. 15% off, AED 20 off" maxlength="30"></label>
    <label class="full">Title<input id="cptitle" value="${esc(e.title || '')}" required maxlength="100" placeholder="e.g. 15% off your first online order"></label>
    <label>Code (leave empty if none)<input id="cpcode" value="${esc(e.code || '')}" maxlength="40"></label><label>Expires<input id="cpexp" type="date" value="${esc(e.expires || '')}"></label>
    <label class="full">Link<input id="cpurl" value="${esc(e.url || '')}" placeholder="https://"></label><label class="full">Terms<input id="cpterms" value="${esc(e.terms || '')}" maxlength="200"></label></div>
    <div class="actions" style="margin-top:12px"><button class="pri" type="submit">Save coupon</button><button type="button" data-act="cancel">Cancel</button></div></form>` : ''}
  <div class="tbl" style="margin-top:14px"><table class="t"><thead><tr><th>Coupon</th><th>Store</th><th>Code</th><th>Expires</th><th></th></tr></thead><tbody>
  ${S.coupons.map((c) => `<tr><td><b>${esc(c.title)}</b><div class="note">${esc(c.discount || '')}</div></td><td>${esc(storeOf(c.storeId)?.name || '')}</td><td>${esc(c.code || '—')}</td><td>${c.expires ? esc(fmtD(c.expires)) + (left(c.expires) < 0 ? ' <span class="badge red">expired</span>' : '') : '—'}</td><td><div class="actions"><button class="small" data-act="editcoupon" data-id="${esc(c.id)}">Edit</button><button class="small ghost" data-act="delcoupon" data-id="${esc(c.id)}">Delete</button></div></td></tr>`).join('') || '<tr><td colspan="5">No coupons yet.</td></tr>'}
  </tbody></table></div>`;
}
function cEvents() {
  const e = S.edit && S.edit.kind === 'event' ? S.edit : null;
  return `<div class="pagehead actions" style="justify-content:space-between"><h1>Events & contests</h1><div class="actions"><a class="btn" href="#c-coupons">Coupons</a><button class="pri" data-act="newevent">Add event</button></div></div>${connNote()}
  ${e ? `<form class="panel" id="eventForm" style="margin:14px 0"><h2>${e.id ? 'Edit' : 'New'} event or contest</h2><div class="form">
    <label>Store<select id="evstore">${S.stores.map((s) => `<option value="${esc(s.id)}" ${e.storeId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label>Kind<select id="evkind"><option value="event" ${e.kind2 !== 'contest' ? 'selected' : ''}>Event</option><option value="contest" ${e.kind2 === 'contest' ? 'selected' : ''}>Contest / prize draw</option></select></label>
    <label class="full">Title<input id="evtitle" value="${esc(e.title || '')}" required maxlength="100"></label>
    <label>Starts<input id="evstart" type="date" value="${esc(e.start || '')}"></label><label>Ends<input id="evend" type="date" value="${esc(e.end || '')}"></label>
    <label class="full">Details<textarea id="evdet" maxlength="400">${esc(e.details || '')}</textarea></label><label class="full">Link<input id="evurl" value="${esc(e.url || '')}" placeholder="https://"></label></div>
    <div class="actions" style="margin-top:12px"><button class="pri" type="submit">Save</button><button type="button" data-act="cancel">Cancel</button></div></form>` : ''}
  <div class="tbl" style="margin-top:14px"><table class="t"><thead><tr><th>Title</th><th>Store</th><th>Dates</th><th></th></tr></thead><tbody>
  ${S.events.map((v) => `<tr><td><b>${esc(v.title)}</b><div class="note">${v.kind === 'contest' ? 'Contest' : 'Event'}</div></td><td>${esc(storeOf(v.storeId)?.name || '')}</td><td>${esc(fmtD(v.start))}${v.end ? ' – ' + esc(fmtD(v.end)) : ''}</td><td><div class="actions"><button class="small" data-act="editevent" data-id="${esc(v.id)}">Edit</button><button class="small ghost" data-act="delevent" data-id="${esc(v.id)}">Delete</button></div></td></tr>`).join('') || '<tr><td colspan="4">No events yet.</td></tr>'}
  </tbody></table></div>`;
}

// ---------- reports ----------
function cReports() {
  const open = S.reports.filter((r) => !r.resolved).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return `<div class="pagehead"><h1>Shopper reports</h1><p class="sub">Check each against the flyer. Fix the offer from its flyer, remove it, or dismiss.</p></div>${connNote()}
  <div class="tbl" style="margin-top:14px"><table class="t"><thead><tr><th>Offer</th><th>Problem</th><th>When</th><th></th></tr></thead><tbody>
  ${open.map((r) => { const o = offerOf(r.offerId); return `<tr><td>${o ? `<a href="#offer-${esc(o.id)}"><b>${esc(o.title)}</b></a><div class="note">${esc(storeOf(o.storeId)?.name || '')}${o.now != null ? ' · AED ' + esc(money(o.now)) : ''}</div>` : `<b>${esc(r.offerTitle || 'Removed offer')}</b>`}</td><td>${esc(REASON[r.reason] || r.reason)}${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}</td><td>${esc(new Date(r.createdAt || 0).toLocaleString('en-GB'))}</td>
    <td><div class="actions">${o ? `<a class="btn small" href="#c-flyer-${esc(o.flyerId)}">Open flyer</a><button class="small" data-act="rmoffer" data-o="${esc(o.id)}" data-r="${esc(r.id)}">Remove offer</button>` : ''}<button class="small" data-act="dismiss" data-r="${esc(r.id)}">Dismiss</button></div></td></tr>`; }).join('') || '<tr><td colspan="4">No open reports.</td></tr>'}
  </tbody></table></div>`;
}

// ---------- console events ----------
async function conSubmit(e) {
  const id = e.target.id;
  if (id === 'linkForm') {
    const st = storeOf($('#lstore').value), url = $('#lurl').value.trim();
    if (!st || !/^https?:\/\/\S+\.\S+/i.test(url)) { toast('Choose a store and paste a full link starting with https://', true); return true; }
    if (S.flyers.some((f) => f.storeId === st.id && f.sourceUrl === url)) { toast('That link was already added for this store.', true); return true; }
    try { await S.db.collection('flyers').add({ storeId: st.id, storeName: st.name, title: '', sourceUrl: url.slice(0, 500), start: '', end: '', emirates: (st.emirates || []).slice(), pages: [], status: 'capture', draft: [], count: 0, createdAt: Date.now() }); toast('Link added under Links to capture.'); S.fstat = 'capture'; render(true); } catch (err) { toast(dbErr(err), true); }
    return true;
  }
  if (id === 'couponForm') {
    const body = { storeId: $('#cpstore').value, discount: $('#cpdisc').value.trim().slice(0, 30), title: $('#cptitle').value.trim().slice(0, 100), code: $('#cpcode').value.trim().slice(0, 40), expires: pd($('#cpexp').value) ? $('#cpexp').value : '', url: /^https:\/\//i.test($('#cpurl').value.trim()) ? $('#cpurl').value.trim().slice(0, 400) : '', terms: $('#cpterms').value.trim().slice(0, 200), createdAt: S.edit.createdAt || Date.now() };
    try { if (S.edit.id) await S.db.doc('coupons/' + S.edit.id).set(body); else await S.db.collection('coupons').add(body); S.edit = null; toast('Coupon saved'); render(true); } catch (err) { toast(dbErr(err), true); }
    return true;
  }
  if (id === 'eventForm') {
    const body = { storeId: $('#evstore').value, kind: $('#evkind').value === 'contest' ? 'contest' : 'event', title: $('#evtitle').value.trim().slice(0, 100), start: pd($('#evstart').value) ? $('#evstart').value : '', end: pd($('#evend').value) ? $('#evend').value : '', details: $('#evdet').value.trim().slice(0, 400), url: /^https:\/\//i.test($('#evurl').value.trim()) ? $('#evurl').value.trim().slice(0, 400) : '', createdAt: S.edit.createdAt || Date.now() };
    try { if (S.edit.id) await S.db.doc('events/' + S.edit.id).set(body); else await S.db.collection('events').add(body); S.edit = null; toast('Saved'); render(true); } catch (err) { toast(dbErr(err), true); }
    return true;
  }
  return false;
}
function conInput(t0) {
  const d = t0.dataset;
  if (d.sf && S.sd) { S.sd[d.sf] = t0.type === 'checkbox' ? t0.checked : t0.value; return true; }
  if (d.ci != null && S.sd) { S.sd.channels[+d.ci][d.cf] = t0.value; return true; }
  if (d.bi != null && S.sd) { S.sd.branches[+d.bi][d.bf] = t0.value; return true; }
  if (d.uf && S.up) { S.up[d.uf] = t0.value; return true; }
  if (d.ff && S.fd) { S.fd[d.ff] = t0.type === 'checkbox' ? t0.checked : t0.value; return true; }
  if (d.ri != null && S.fd) { const r = S.fd.draft[+d.ri]; if (d.rf === 'inc') { r.inc = t0.checked; render(true); } else { r[d.rf] = d.rf === 'was' || d.rf === 'now' ? num(t0.value) : t0.value; syncPublish(); } return true; }
  return false;
}
function conChange(t0) {
  const d = t0.dataset;
  if (d.sem && S.sd) { const a = new Set(S.sd.emirates); t0.checked ? a.add(d.sem) : a.delete(d.sem); S.sd.emirates = EM.filter((x) => a.has(x)); return true; }
  if (d.fem && S.fd) { const a = new Set(S.fd.emirates); t0.checked ? a.add(d.fem) : a.delete(d.fem); S.fd.emirates = EM.filter((x) => a.has(x)); return true; }
  if (t0.id === 'file') { takeFiles(t0.files); return true; }
  if (t0.tagName === 'SELECT' && (d.uf || d.rf || d.sf || d.cf || d.bf || d.ff)) { setTimeout(() => render(true), 0); return true; }
  return false;
}
function syncPublish() {
  const fd = S.fd; if (!fd) return;
  const inc = fd.draft.filter((r) => r.inc && String(r.title || '').trim() && (r.now || r.promo)).length;
  const btn = document.querySelector('[data-act=publish]'); if (btn) btn.disabled = !!S.busy || !inc;
  const h = document.querySelector('[data-count]'); if (h) h.textContent = `Offers (${inc} of ${fd.draft.length} will publish)`;
}
async function conClick(a, b) {
  switch (a) {
    case 'checked': case 'newflyer': {
      const s = storeOf(b.dataset.s); if (!s || !S.db) return true;
      const ch = clone(s.channels || []); const c = ch.find((x) => x.id === b.dataset.c); if (c) c.last = T;
      await S.db.doc('stores/' + s.id).update({ channels: ch });
      if (a === 'newflyer') { S.up = { storeId: s.id, pages: [], title: '', sourceUrl: '', attachTo: null }; location.hash = 'c-flyers'; toast('Drop the flyer PDF, or paste a screenshot'); } else toast(s.name + ' marked as checked');
      return true;
    }
    case 'fstat': S.fstat = b.dataset.k; render(true); return true;
    case 'openflyer': location.hash = 'c-flyer-' + b.dataset.f; return true;
    case 'clearup': S.up.pages = []; render(true); return true;
    case 'saveflyer': await saveFlyer(); return true;
    case 'attach': await attachPages(); return true;
    case 'addrow': S.fd.draft.push({ inc: true, title: '', brand: '', cat: storeOf(S.fd.storeId)?.cat || 'groc', was: null, now: null, unit: '', promo: '', page: null, box: null }); render(true); return true;
    case 'reread': await reread(); return true;
    case 'savedraft': await saveDraft(); toast('Draft saved'); return true;
    case 'publish': await publish(); return true;
    case 'unpublish': await unpublish(); return true;
    case 'reject': await clearOffers(S.fd.id); await S.db.doc('flyers/' + S.fd.id).update({ status: 'rejected', count: 0 }); S.busy = ''; toast('Flyer rejected'); location.hash = 'c-flyers'; return true;
    case 'delflyer': if (S.confirm !== S.fd.id) { S.confirm = S.fd.id; render(true); return true; } await deleteFlyer(S.fd); return true;
    case 'addch': S.sd.channels.push({ id: uid(), type: 'website', url: '', cadence: 'daily', last: '' }); render(true); return true;
    case 'rmch': S.sd.channels.splice(+b.dataset.i, 1); render(true); return true;
    case 'addbr': (S.sd.branches = S.sd.branches || []).push({ id: uid(), name: '', emirate: 'Dubai', address: '', hours: '', phone: '' }); render(true); return true;
    case 'rmbr': S.sd.branches.splice(+b.dataset.i, 1); render(true); return true;
    case 'savestore': await saveStore(); return true;
    case 'delstore': if (S.confirm !== S.sd.id) { S.confirm = S.sd.id; render(true); return true; } await deleteStore(S.sd.id); return true;
    case 'dismiss': await S.db.doc('reports/' + b.dataset.r).update({ resolved: true }); toast('Report dismissed'); return true;
    case 'rmoffer': await S.db.doc('offers/' + b.dataset.o).delete(); await S.db.doc('reports/' + b.dataset.r).update({ resolved: true }); toast('Offer removed'); return true;
    case 'newcoupon': S.edit = { kind: 'coupon', storeId: S.stores[0]?.id }; render(true); return true;
    case 'editcoupon': { const c = S.coupons.find((x) => x.id === b.dataset.id); S.edit = { kind: 'coupon', ...clone(c) }; render(true); return true; }
    case 'delcoupon': await S.db.doc('coupons/' + b.dataset.id).delete(); toast('Coupon deleted'); return true;
    case 'newevent': S.edit = { kind: 'event', storeId: S.stores[0]?.id }; render(true); return true;
    case 'editevent': { const v = S.events.find((x) => x.id === b.dataset.id); S.edit = { kind: 'event', ...clone(v), kind2: v.kind }; render(true); return true; }
    case 'delevent': await S.db.doc('events/' + b.dataset.id).delete(); toast('Deleted'); return true;
    case 'cancel': S.edit = null; render(true); return true;
  }
  return false;
}

// ---------- console actions ----------
async function saveStore() {
  const sd = S.sd; if (!S.db) { toast('Open this page in Claude to save.', true); return; }
  if (!String(sd.name).trim()) { toast('Add a store name first.', true); return; }
  const body = {
    name: String(sd.name).trim().slice(0, 80), cat: catKey(sd.cat), type: STYPES[sd.type] ? sd.type : 'other', emirates: EM.filter((e) => (sd.emirates || []).includes(e)), perm: PERM[sd.perm] ? sd.perm : 'not-asked',
    online: /^https:\/\//i.test(sd.online || '') ? String(sd.online).trim().slice(0, 300) : '', website: String(sd.website || '').slice(0, 300), notes: String(sd.notes || '').slice(0, 1000), hidden: !!sd.hidden,
    channels: sd.channels.filter((c) => String(c.url || '').trim() || c.type === 'whatsapp' || c.type === 'email').map((c) => ({ id: c.id || uid(), type: CH[c.type] ? c.type : 'other', url: String(c.url || '').trim().slice(0, 400), cadence: c.cadence === 'weekly' ? 'weekly' : 'daily', last: c.last || '' })),
    branches: (sd.branches || []).filter((b) => String(b.name || b.address || '').trim()).map((b) => ({ id: b.id || uid(), name: String(b.name || '').slice(0, 60), emirate: EM.includes(b.emirate) ? b.emirate : 'Dubai', address: String(b.address || '').slice(0, 140), hours: String(b.hours || '').slice(0, 60), phone: String(b.phone || '').slice(0, 30) })),
  };
  S.busy = 'Saving'; render(true);
  if (sd.id) { body.createdAt = storeOf(sd.id)?.createdAt || Date.now(); await S.db.doc('stores/' + sd.id).set(body); } else { body.createdAt = Date.now(); await S.db.collection('stores').add(body); }
  S.busy = ''; S.sd = null; toast('Store saved'); location.hash = 'c-stores';
}
async function deleteStore(id) {
  for (const f of S.flyers.filter((f) => f.storeId === id)) { await clearOffers(f.id); await S.db.doc('flyers/' + f.id).delete(); if (S.assets) for (const p of f.pages || []) { try { await S.assets.delete(p); } catch (x) {} } }
  await S.db.doc('stores/' + id).delete(); S.busy = ''; S.sd = null; toast('Store deleted'); location.hash = 'c-stores';
}
async function takeFiles(list) {
  const files = [...(list || [])]; if (!files.length) return;
  const attach = S.route.name === 'c-flyer' && S.fd ? S.fd.id : null;
  if (!S.up || (attach && S.up.attachTo !== attach) || (!attach && S.up.attachTo)) S.up = { storeId: S.up?.storeId || '', pages: [], title: '', sourceUrl: '', attachTo: attach };
  const up = S.up; S.busy = 'Preparing pages'; render(true);
  try {
    for (const f of files) {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        if (!window.pdfjsLib) throw new Error('pdf');
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
        const doc = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
        const n = Math.min(doc.numPages, 12 - up.pages.length);
        for (let i = 1; i <= n; i++) {
          S.busy = `Rendering page ${i} of ${n}`; render(true);
          const pg = await doc.getPage(i); const v0 = pg.getViewport({ scale: 1 }); const v = pg.getViewport({ scale: Math.min(2.2, 1500 / v0.width) });
          const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
          const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
          await pg.render({ canvasContext: cx, viewport: v }).promise;
          const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
          up.pages.push({ blob, url: URL.createObjectURL(blob) });
        }
      } else if (/^image\/(png|jpeg|webp)$/.test(f.type) && up.pages.length < 12) up.pages.push({ blob: f, url: URL.createObjectURL(f) });
    }
  } catch (err) { console.error(err); toast('That file could not be read. Try page screenshots (JPG or PNG).', true); }
  S.busy = ''; render(true);
}
async function uploadPages(pages) { const ids = []; for (let i = 0; i < pages.length; i++) { S.busy = `Uploading page ${i + 1} of ${pages.length}`; render(true); const p = pages[i]; ids.push((await S.assets.upload(p.blob, { type: p.blob.type || 'image/jpeg' })).id); } return ids; }
async function saveFlyer() {
  const up = S.up, st = storeOf(up.storeId); if (!st || !up.pages.length || !S.assets || !S.db) return;
  const ids = await uploadPages(up.pages);
  const body = { storeId: st.id, storeName: st.name, title: String(up.title || '').trim().slice(0, 100), sourceUrl: /^https?:\/\//i.test(up.sourceUrl || '') ? up.sourceUrl.trim().slice(0, 500) : '', start: '', end: '', emirates: (st.emirates || []).slice(), pages: ids, status: 'review', draft: [], count: 0, campaign: '', featured: false, createdAt: Date.now() };
  const ref = await S.db.collection('flyers').add(body);
  const blobs = up.pages.map((p) => p.blob);
  S.up = null; S.fd = Object.assign(clone(body), { id: ref.id }); S.busy = ''; location.hash = 'c-flyer-' + ref.id;
  if (S.sample) await extract(blobs); else toast('Flyer saved. Add its offers.');
}
async function attachPages() {
  const up = S.up, f = flyerOf(up?.attachTo); if (!f || !up.pages.length || !S.assets) return;
  const ids = await uploadPages(up.pages);
  await S.db.doc('flyers/' + f.id).update({ pages: ids, status: 'review' });
  const blobs = up.pages.map((p) => p.blob); S.up = null; S.fd = Object.assign(fromFlyer(f), { pages: ids, status: 'review' }); S.busy = ''; render(true);
  if (S.sample) await extract(blobs); else toast('Pages attached. Add the offers.');
}
async function reread() { const fd = S.fd; S.busy = 'Loading pages'; render(true); const blobs = []; for (const p of fd.pages || []) { const r = await fetch('/_blob/' + p); if (r.ok) blobs.push(await r.blob()); } await extract(blobs); }
const guessCat = (v) => { v = String(v || '').toLowerCase(); if (CATKEYS.includes(v)) return v; for (const [k, re] of [['fresh', /fresh|fruit|veg|meat|fish|bakery|dairy/], ['bev', /bever|drink|juice|water|soda|coffee|tea/], ['house', /house|clean|laundry|detergent/], ['baby', /baby|diaper|infant/], ['health', /health|pharm|vitamin|medic/], ['mobile', /mobile|phone|tablet/], ['appl', /appliance|washer|fridge|air ?con|oven/], ['elec', /elec|tv|laptop|audio|camera|gaming/], ['beau', /beaut|personal|cosmet|skin|hair/], ['fash', /fash|cloth|shoe|apparel|wear/], ['kids', /kid|toy/], ['sports', /sport|outdoor|fitness|bike/], ['pets', /pet|cat food|dog/], ['stat', /station|book|school|office/], ['home', /home|kitchen|furn|bed|decor/]]) if (re.test(v)) return k; return 'groc'; };
async function aiRead(blobs, storeName) {
  const max = Math.max(1, S.limits?.images?.maxCount || 4);
  const out = []; let meta = {};
  for (let i = 0; i < blobs.length; i += max) {
    const batch = blobs.slice(i, i + max);
    S.busy = `AI is reading page${batch.length > 1 ? 's' : ''} ${i + 1}${batch.length > 1 ? '–' + (i + batch.length) : ''} of ${blobs.length}`; render(true);
    const prompt = `These ${batch.length} image(s) are pages ${i + 1} to ${i + batch.length} of a promotional flyer from "${storeName}", a retailer in the United Arab Emirates. Today is ${T}.
Read every product offer and reply with ONLY a JSON object:
{"title": "short flyer title as printed, or null", "valid_from": "YYYY-MM-DD or null", "valid_to": "YYYY-MM-DD or null", "emirates": ["any of: ${EM.join(', ')} that the flyer names"], "campaign": "one of: ${Object.keys(CAMPAIGNS).join(', ')} if the flyer is for that occasion, else null",
"offers": [{"product": "product name and size in English, e.g. Full Cream Milk 1L x 4", "brand": "brand or null", "category": "one of: ${CATKEYS.join(', ')}", "was": 12.5, "now": 9.95, "unit": "per kg, or null", "promo": "short text such as Buy 1 Get 1, or null", "page": 1, "box": [0.1, 0.2, 0.3, 0.25]}]}
Category keys: groc=packaged grocery, fresh=fruit/veg/meat/fish/bakery/dairy, bev=beverages, house=household & cleaning, beau=beauty & personal care, baby=baby & mom, health=health & pharmacy, elec=electronics, mobile=mobiles & tablets, appl=home appliances, home=home & kitchen, fash=fashion, kids=toys & kids, sports=sports, pets=pets, stat=stationery & books.
"page" is the image number in this batch (1 = first image). "box" is the item's area on that page as fractions of the page width and height: [left, top, width, height], each between 0 and 1.
Rules: prices are AED numbers without symbols; "was" is the crossed-out or regular price (null if none is printed); never guess prices; include an item only if it has a readable offer price or a clear promotion; if a date has no year, use the year closest to today; translate Arabic names to English and keep brand names; no other text.`;
    const res = await S.sample.json(prompt, { images: batch, modelTier: 'default' });
    if (res && typeof res === 'object') {
      meta = { title: meta.title || res.title, from: meta.from || res.valid_from, to: meta.to || res.valid_to, campaign: meta.campaign || res.campaign, em: [...new Set([...(meta.em || []), ...(Array.isArray(res.emirates) ? res.emirates : [])])] };
      for (const o of (Array.isArray(res.offers) ? res.offers : [])) {
        const title = String(o?.product || '').trim().slice(0, 140); if (!title) continue;
        const was = num(o.was), now = num(o.now), promo = o.promo ? String(o.promo).slice(0, 60) : '';
        if (!now && !promo) continue;
        const pg = Number.isInteger(o.page) && o.page >= 1 && o.page <= batch.length ? i + o.page - 1 : null;
        const box = Array.isArray(o.box) && o.box.length === 4 && o.box.every((v) => typeof v === 'number' && v >= 0 && v <= 1) ? o.box.map((v) => Math.round(v * 1000) / 1000) : null;
        out.push({ inc: true, title, brand: o.brand ? String(o.brand).slice(0, 40) : '', cat: guessCat(o.category), was: was && now && was > now ? was : null, now, unit: o.unit ? String(o.unit).slice(0, 30) : '', promo, page: box ? pg : null, box: pg != null ? box : null });
      }
    }
  }
  const seen = new Set();
  return { meta, rows: out.filter((r) => { const k = r.title.toLowerCase() + '|' + r.now; if (seen.has(k)) return false; seen.add(k); return true; }) };
}
async function extract(blobs) {
  const fd = S.fd; if (!S.sample || !blobs.length) return;
  const st = storeOf(fd.storeId);
  try {
    const { meta, rows } = await aiRead(blobs, st ? st.name : fd.storeName);
    fd.draft = rows;
    if (!fd.title && meta.title) fd.title = String(meta.title).slice(0, 100);
    if (meta.from && pd(String(meta.from))) fd.start = String(meta.from);
    if (meta.to && pd(String(meta.to))) fd.end = String(meta.to);
    if (!fd.campaign && CAMPAIGNS[meta.campaign]) fd.campaign = meta.campaign;
    const em = (meta.em || []).map(String).filter((x) => EM.includes(x)); if (em.length) fd.emirates = EM.filter((x) => em.includes(x));
    S.busy = ''; await saveDraft();
    S.flash = { ok: true, text: `The AI found ${fd.draft.length} offers${fd.draft.filter((r) => r.box).length ? ` and pinned ${fd.draft.filter((r) => r.box).length} to the page` : ''}. Check them against the flyer, then publish.` }; render(true);
  } catch (err) {
    console.error(err); S.busy = ''; const c = err && err.code;
    S.flash = { ok: false, text: c === 'not_granted' || c === 'sampling_disabled' ? 'AI reading is turned off for this page. Add offers by hand.' : c === 'rate_limited' ? 'The AI is busy or your usage limit is reached. Try again later.' : c === 'image_rejected' ? 'The AI could not open these pages. Try clearer images.' : c === 'invalid_json' ? 'The AI reply was unreadable. Press Read again.' : 'AI reading failed. Press Read again or add offers by hand.' };
    render(true);
  }
}
const cleanRow = (r) => ({ inc: !!r.inc, title: String(r.title || '').slice(0, 140), brand: String(r.brand || '').slice(0, 40), cat: catKey(r.cat), was: num(r.was), now: num(r.now), unit: String(r.unit || '').slice(0, 30), promo: String(r.promo || '').slice(0, 60), page: Number.isInteger(r.page) ? r.page : null, box: Array.isArray(r.box) ? r.box : null, barcode: /^\d{8,14}$/.test(String(r.barcode || '')) ? String(r.barcode) : '', shelf: !!r.shelf });
async function saveDraft() {
  const fd = S.fd; if (!S.db || !fd) return;
  await S.db.doc('flyers/' + fd.id).update({ title: String(fd.title || '').slice(0, 100), start: pd(fd.start) ? fd.start : '', end: pd(fd.end) ? fd.end : '', emirates: fd.emirates, sourceUrl: /^https?:\/\//i.test(fd.sourceUrl || '') ? String(fd.sourceUrl).slice(0, 500) : '', campaign: CAMPAIGNS[fd.campaign] ? fd.campaign : '', featured: !!fd.featured, draft: fd.draft.slice(0, 300).map(cleanRow) });
}
async function clearOffers(fid) { const mine = S.offers.filter((o) => o.flyerId === fid); for (let i = 0; i < mine.length; i++) { S.busy = `Removing old offers ${i + 1} of ${mine.length}`; render(true); await S.db.doc('offers/' + mine[i].id).delete(); } }
async function publish() {
  const fd = S.fd;
  if (!pd(fd.start) || !pd(fd.end)) { toast('Set the valid from and until dates first.', true); return; }
  if (fd.end < fd.start) { toast('The end date is before the start date.', true); return; }
  if (!fd.emirates.length) { toast('Pick at least one emirate.', true); return; }
  const rows = fd.draft.filter((r) => r.inc && String(r.title || '').trim() && (r.now || r.promo)).map(cleanRow);
  S.busy = 'Saving'; render(true);
  await saveDraft();
  // Keep old offers of this flyer only as history when its dates change; otherwise replace them.
  await clearOffers(fd.id);
  for (let i = 0; i < rows.length; i++) {
    S.busy = `Publishing offer ${i + 1} of ${rows.length}`; render(true); const r = rows[i];
    await S.db.collection('offers').add({ flyerId: fd.id, storeId: fd.storeId, title: r.title.trim(), brand: r.brand, cat: r.cat, was: r.was && r.now && r.was > r.now ? r.was : null, now: r.now, unit: r.unit.trim(), promo: r.promo.trim(), start: fd.start, end: fd.end, emirates: fd.emirates, campaign: CAMPAIGNS[fd.campaign] ? fd.campaign : '', page: r.page, box: r.box, barcode: r.barcode || '', shelf: !!r.shelf, createdAt: Date.now() });
  }
  await S.db.doc('flyers/' + fd.id).update({ status: 'published', count: rows.length, publishedAt: Date.now() });
  S.busy = ''; S.flash = { ok: true, text: `${rows.length} offers are live in the shopper app.` }; render(true);
}
async function unpublish() { const fd = S.fd; S.busy = 'Taking offline'; render(true); await clearOffers(fd.id); await S.db.doc('flyers/' + fd.id).update({ status: 'review', count: 0 }); S.busy = ''; S.flash = { ok: true, text: 'Offers removed from the shopper app.' }; render(true); }
async function deleteFlyer(fd) { S.busy = 'Deleting'; render(true); await clearOffers(fd.id); await S.db.doc('flyers/' + fd.id).delete(); if (S.assets) for (const p of fd.pages || []) { try { await S.assets.delete(p); } catch (x) {} } S.busy = ''; S.fd = null; S.confirm = null; toast('Flyer deleted'); location.hash = 'c-flyers'; }
