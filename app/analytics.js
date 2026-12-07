// Privacy-friendly visit and search counts for the public site, through GoatCounter (no cookies, no personal data,
// respects "Do Not Track"). Off until ANALYTICS_CODE is set to the GoatCounter site code (the part before
// .goatcounter.com). Never runs inside the Claude app, which blocks outside requests anyway.
window.ANALYTICS_CODE = 'offersouq';

const AN = { on: false, q: [] };
function anStart() {
  if (!window.__STATIC || !window.ANALYTICS_CODE || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  AN.on = true;
  window.goatcounter = { no_onload: true, allow_local: false };
  const s = document.createElement('script');
  s.async = true; s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = 'https://' + window.ANALYTICS_CODE + '.goatcounter.com/count';
  s.onload = () => { anPage(); AN.q.splice(0).forEach((a) => anSend(...a)); };
  document.head.appendChild(s);
}
function anSend(path, title, event) {
  if (!AN.on) return;
  if (!window.goatcounter || !window.goatcounter.count) { AN.q.push([path, title, event]); return; }
  try { window.goatcounter.count({ path, title, event: !!event }); } catch (e) {}
}
// Page views by section only (store, category, offer pages), not by visitor.
function anPage() { const r = S.route || {}; anSend('/' + (r.name || 'home') + (r.id && ['store', 'category', 'svc', 'campaign'].includes(r.name) ? '/' + r.id : ''), document.title); }
// Search words are cleaned and dropped if they look like personal details (emails, phone or card numbers).
function anTerm(q) { const s = String(q || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40); return !s || /@|\d{6,}/.test(s.replace(/\s/g, '')) ? '' : s; }
function anSearch(q, n) { const s = anTerm(q); if (s) anSend((n ? 'search/' : 'search-none/') + s, n ? 'Search' : 'Search with no results', true); }
function anPick(kind, label) { const s = anTerm(label); if (s) anSend('suggest/' + kind + '/' + s, 'Search suggestion picked', true); }
// How many things a search finds across every section (stores included), to spot searches that find nothing.
function searchCount(q) {
  const words = wordRes(q), st = S.stores.filter((s) => !s.hidden && words.every((w) => w.test(s.name))).length;
  return st + (typeof sgSegments === 'function' ? sgSegments(q).reduce((a, x) => a + x[1], 0) : 0);
}
addEventListener('hashchange', () => setTimeout(anPage, 0));
