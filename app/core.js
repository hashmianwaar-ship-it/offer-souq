// Offer Souq pilot: shared state, helpers, data, personal storage, routing, viewer.
const APP_URL = 'https://claude.ai/artifact/DtT4USc2NXCkHWfT8porRN';
const EM = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah'];
const EM_AR = { 'Abu Dhabi': 'أبوظبي', Dubai: 'دبي', Sharjah: 'الشارقة', Ajman: 'عجمان', 'Umm Al Quwain': 'أم القيوين', 'Ras Al Khaimah': 'رأس الخيمة', Fujairah: 'الفجيرة' };
const emName = (e) => (typeof LANG !== 'undefined' && LANG === 'ar' && EM_AR[e]) || e;
const CATS = [
  ['groc', '#0f8a4a'], ['fresh', '#4b8f17'], ['bev', '#0b6fb8'], ['house', '#4f5fc9'], ['beau', '#0b8a8a'], ['baby', '#c2557e'], ['health', '#c62828'], ['elec', '#23317a'],
  ['mobile', '#37474f'], ['appl', '#546e7a'], ['home', '#e0661b'], ['fash', '#ad1457'], ['kids', '#2a8be0'], ['sports', '#e65100'], ['pets', '#7b5e52'], ['stat', '#6a3d9a'], ['eye', '#0e7490'], ['fuel', '#b45309'], ['auto', '#1d4ed8'], ['gold', '#a16207'], ['money', '#047857'],
];
const CATKEYS = CATS.map((c) => c[0]);
const CATCOLOR = Object.fromEntries(CATS);
const STYPES = { fuel: 'Petrol station', autocare: 'Car service & tyres', autoparts: 'Spare parts & accessories', motoparts: 'Motorbike parts & repair', jewel: 'Gold & jewellery', money: 'Money transfer & exchange', fashacc: 'Fashion jewellery & accessories', abaya: 'Abayas & modest wear', ent: 'Entertainment & cinemas', optical: 'Eyewear & optical', aesthetic: 'Aesthetics & skin clinic', hyper: 'Hypermarket', super: 'Supermarket', elec: 'Electronics', fashion: 'Fashion', pharmacy: 'Pharmacy', home: 'Home & furniture', wholesale: 'Wholesale', salon: 'Salon & spa', laundry: 'Laundry & dry cleaning', carwash: 'Car wash', food: 'Restaurant & café', gym: 'Gym & fitness', clinic: 'Clinic & dental', tailor: 'Tailoring', repair: 'Phone & device repair', vet: 'Pet clinic & grooming', aesthetic: 'Aesthetics & skin clinic', fun: 'Cinema & fun', play: 'Entertainment & play', travel: 'Travel & tourism', refurb: 'Refurbished electronics', other: 'Other' };
// Service businesses (offers posted by the business through the portal; nearby listings from OpenStreetMap)
const SVC = [['salon', '✂️', '#d6457a'], ['laundry', '🧺', '#3b82f6'], ['carwash', '🚗', '#0891b2'], ['food', '🍽️', '#ea580c'], ['gym', '🏋️', '#16a34a'], ['clinic', '🩺', '#dc2626'], ['tailor', '🧵', '#7c3aed'], ['repair', '🔧', '#475569'], ['vet', '🐾', '#a16207'], ['aesthetic', '💉', '#be185d'], ['fun', '🎬', '#9333ea'], ['play', '🎠', '#e8590c'], ['travel', '✈️', '#0284c7']];
const SVC_KEYS = SVC.map((x) => x[0]);
// Refurbished, renewed, open-box and pre-owned items: from refurbished stores, or marked so by the store's own listing
const REFURB_RE = /\b(refurbished|renewed|open[ -]?box|pre-?owned|certified used|like new)\b/i;
const isRefurb = (o) => !!o && (o.refurb || storeOf(o.storeId)?.type === 'refurb' || REFURB_RE.test(o.title || ''));
// Store groups for the Stores page
const STORE_GROUPS = [
  ['expiry', '⏳', (s) => !!s.nearExpiry],
  ['groc', '🛒', (s) => ['hyper', 'super'].includes(s.type) && !/co-?op/i.test(s.name)],
  ['coop', '🏪', (s) => /co-?op|cooperative/i.test(s.name)],
  ['elec', '📱', (s) => s.type === 'elec'],
  ['refurb', '♻️', (s) => s.type === 'refurb'],
  ['fash', '👗', (s) => s.type === 'fashion'],
  ['home', '🛋️', (s) => s.type === 'home'],
  ['health', '💊', (s) => ['pharmacy', 'optical', 'clinic', 'aesthetic'].includes(s.type)],
  ['bulk', '📦', (s) => s.type === 'wholesale'],
  ['ent', '🎬', (s) => s.type === 'ent'],
  ['food', '🍽️', (s) => s.type === 'food'],
  ['svc', '🛎️', (s) => ['salon', 'laundry', 'carwash', 'gym', 'tailor', 'repair', 'vet', 'fun', 'play', 'travel', 'hotel', 'shop', 'jewel'].includes(s.type)],
  ['other', '🏷️', () => true],
];
const storeGroup = (s) => (STORE_GROUPS.find(([, , f]) => f(s)) || ['other'])[0];
const isSvcStore = (st) => !!(st && SVC_KEYS.includes(st.type));
const CAMPAIGNS = { ramadan: 'Ramadan', eid: 'Eid', 'national-day': 'National Day', dsf: 'Dubai Shopping Festival', 'white-friday': 'White Friday', 'back-to-school': 'Back to school', summer: 'Summer sale', 'new-year': 'New Year' };
const CH = { website: 'Website', calameo: 'Calaméo', instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp', email: 'Email inbox', other: 'Other' };
const PERM = { 'not-asked': ['Permission not asked', 'warn'], asked: ['Permission requested', 'warn'], granted: ['Permission granted', 'ok'], refused: ['Permission refused', 'red'] };
const REASON = { wrong_price: 'Price differs in store', expired: 'Offer has ended', not_in_store: 'Not in store', other: 'Other' };

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const T = dstr(new Date());
const pd = (s) => { if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; const [a, b, c] = s.split('-').map(Number); const d = new Date(a, b - 1, c); return d.getMonth() === b - 1 ? d : null; };
const left = (s) => { const d = pd(s); return d ? Math.round((d - pd(T)) / 864e5) : null; };
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return dstr(d); };
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
const money = (n) => (n == null ? '' : Number(n).toLocaleString('en-AE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }));
const safeUrl = (u) => (/^https:\/\//i.test(String(u || '')) ? String(u) : '');
const clone = (o) => JSON.parse(JSON.stringify(o));
const uid = () => Math.random().toString(36).slice(2, 10);
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const okId = (s) => /^[A-Za-z0-9_-]{1,64}$/.test(s || '');
const pct = (o) => (o.was && o.now && o.was > o.now ? Math.round((1 - o.now / o.was) * 100) : 0);
// Store logos (taken from each store's own site, see logos/logos.json): an <img> inside the badge, initials when there is none.
window.STORE_LOGOS = window.STORE_LOGOS || {};
const mark = (st) => { const f = st && window.STORE_LOGOS[st.id]; return f ? `<img class="slogo" src="${esc(f)}" alt="${esc(st.name || '')}" loading="lazy" onerror="this.replaceWith(document.createTextNode('${initials(st.name).replace(/'/g, '')}'))">` : initials(st?.name); };
// store name with its small logo in front (plain name when there is no logo)
window.STORE_AR = window.STORE_AR || {}; // Arabic store names (store-names-ar.json), shown when the page is in Arabic
const sname = (st) => (st ? (LANG === 'ar' && window.STORE_AR[st.id]) || st.name || '' : '');
const lname = (st) => { if (!st) return ''; const f = window.STORE_LOGOS[st.id]; return `<span class="lname">${f ? `<img class="ilogo" src="${esc(f)}" alt="" loading="lazy" onerror="this.remove()">` : ''}${esc(sname(st))}</span>`; };
const initials = (n) => esc(String(n || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase());
// Bulk / multi-pack deals and near-expiry (short-dated) deals.
const PACK_RE = /\bpack of \d+|\b\d+\s*x\s*\d|\bvalue pack|\bbulk\b|\b\d+\s*(?:rolls|pcs|pieces|bags)\b|\bpack of\b|\bmulti-?pack\b|\bcombo\b/i;
const isBulk = (o) => o.deal === 'bulk' || PACK_RE.test(o.title || '') || /^\d+\s*x/i.test(o.unit || '');
const isExpiry = (o) => o.deal === 'expiry' || !!o.bb;
const bbTxt = (o) => (/^\d{4}-\d{2}-\d{2}$/.test(o.bb || '') ? new Date(o.bb + 'T00:00:00').toLocaleDateString(LANG === 'en' || LANG === 'fil' ? 'en-GB' : LANG, { day: 'numeric', month: 'short', year: 'numeric' }) : String(o.bb || ''));
const catKey = (k) => (CATKEYS.includes(k) ? k : 'groc');
const icon = (c) => `<svg aria-hidden="true"><use href="#i-${catKey(c)}"/></svg>`;

// ---------- language ----------
let LANG = 'en';
function t(k, vars) {
  let s = (STR[LANG] && STR[LANG][k]) || STR.en[k] || k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split('{' + a + '}').join(b);
  return s;
}
const catName = (k) => (CAT_NAMES[LANG] || CAT_NAMES.en)[catKey(k)] || CAT_NAMES.en[catKey(k)];
const fmtD = (s) => { const d = pd(s); return d ? d.toLocaleDateString(LANG === 'en' || LANG === 'fil' ? 'en-GB' : LANG, { day: 'numeric', month: 'short' }) : '—'; };
function endsTxt(end) { const d = left(end); return d < 0 ? t('ended') : d === 0 ? t('ends_today') : d === 1 ? t('ends_tom') : t('ends_in', { d }); }
const emTxt = (em) => ((em || []).length === EM.length ? t('all_emirates') : (em || []).length ? esc(em[0]) + (em.length > 1 ? ' +' + (em.length - 1) : '') : '');

// ---------- state ----------
const S = {
  db: null, assets: null, sample: null, limits: null, user: null, uid: null, canWrite: null, canEdit: false,
  stores: [], flyers: [], offers: [], reports: [], coupons: [], events: [], saves: [], sources: [], runs: [], submissions: [], sub: null, pu: null, ready: false,
  route: { name: 'home' }, ftab: 'top', pf: { q: '', cat: '', em: '', type: '', min: 0, sort: 'discount' },
  sd: null, fd: null, up: null, fstat: 'review', busy: '', confirm: null, flash: null, report: null, pending: false, cardShow: null, edit: null,
};
function toast(m, bad) { const el = $('#toast'); el.textContent = m; el.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(toast.h); toast.h = setTimeout(() => { el.className = 'toast'; }, 4200); }
const storeOf = (id) => S.stores.find((s) => s.id === id);
const flyerOf = (id) => S.flyers.find((f) => f.id === id);
const offerOf = (id) => S.offers.find((o) => o.id === id);
const team = () => !!S.canEdit; // editors and the owner run the console; contributors are shoppers and stores
const flyerState = (f) => (f.status === 'published' ? ((left(f.end) ?? 0) < 0 ? 'expired' : 'live') : f.status === 'rejected' ? 'rejected' : f.status === 'capture' ? 'capture' : 'review');
const dbErr = (e) => { const c = e && e.code; if (c === 'quota_exceeded') return 'Storage is full. Delete old flyers to free space.'; if (c === 'invalid_argument') return 'You need edit access to change this.'; if (c === 'resource_exhausted') return 'Too many changes at once. Wait a moment and try again.'; return 'Could not save. Check your connection and try again.'; };

// Collected offers stay live while their source keeps listing them: their end follows the flyer's last read.
function deriveAuto() {
  for (const o of S.offers) { if (!o.auto || o.gone) continue; const f = flyerOf(o.flyerId); if (f && f.auto && pd(f.end) && (!pd(o.end) || f.end > o.end)) o.end = f.end; }
  S._v = (S._v || 0) + 1;
}
const dropped = (o) => !!(o.prev && o.now && o.prev > o.now && o.dropAt && (left(o.dropAt) ?? -99) >= -7);
// Freshness: an automatically collected list counts as checked on the day its source was last read ('seen').
// Lists not re-checked for more than 2 days are hidden until the next successful check.
const checkedDays = (f) => (f && f.auto && /^\d{4}-\d{2}-\d{2}$/.test(f.seen || '') ? -left(f.seen) : null);
const isStaleList = (f) => (checkedDays(f) ?? 0) > 2;
function checkedTxt(o) { const n = checkedDays(flyerOf(o.flyerId)); return n == null ? '' : n <= 0 ? t('chk_today') : n === 1 ? t('chk_yday') : t('chk_ago', { d: n }); }
function isLive(o) { const st = storeOf(o.storeId), f = flyerOf(o.flyerId); return !!(st && !st.hidden && f && f.status === 'published' && !isStaleList(f) && (left(o.end) ?? -1) >= 0 && (left(o.start) ?? 0) <= 0 && !(/^\d{4}-\d{2}-\d{2}$/.test(o.bb || '') && left(o.bb) < 0)); }
let _liveCache = null, _liveKey = '';
function liveOffers() {
  const key = S.offers.length + ':' + S.flyers.length + ':' + S.stores.length + ':' + (S._v || 0);
  if (key !== _liveKey) { _liveKey = key; const all = S.offers.filter((o) => isLive(o) && !o.shelf), shop = all.filter((o) => !o.card); _liveCard = all.filter((o) => o.card); _liveCache = shop.filter((o) => !isSvcStore(storeOf(o.storeId))); _liveSvc = shop.filter((o) => isSvcStore(storeOf(o.storeId))); }
  return _liveCache;
}
let _liveSvc = [], _liveCard = [];
function liveServiceOffers() { liveOffers(); return _liveSvc; }
// bank-card discounts (pay with that bank's card) — their own section, kept out of the shop and service lists
function liveCardOffers() { liveOffers(); return _liveCard; }
const CARD_KINDS = [['food', '🍽️'], ['shop', '🛍️'], ['salon', '💆'], ['clinic', '🩺'], ['aesthetic', '💉'], ['gym', '🏋️'], ['laundry', '🧺'], ['vet', '🐾'], ['optical', '👓'], ['fun', '🎢'], ['hotel', '🏨'], ['travel', '✈️']];
window.BANK_LOGOS = window.BANK_LOGOS || {};
const bankLogo = (o, cls = 'blogo') => { const f = window.BANK_LOGOS[o.bank]; return f ? `<img class="${cls} b-${esc(o.bank)}" src="${esc(f)}" alt="${esc(o.card)}" loading="lazy" onerror="this.remove()">` : ''; };
const cardKind = (o) => { const st = storeOf(o.storeId); return st?.type || o.cat; };
// nearby service businesses: one file per emirate, loaded when needed
const SVC_ISO = { 'Abu Dhabi': 'AE-AZ', Dubai: 'AE-DU', Sharjah: 'AE-SH', Ajman: 'AE-AJ', 'Umm Al Quwain': 'AE-UQ', 'Ras Al Khaimah': 'AE-RK', Fujairah: 'AE-FU' };
const SVCDIR = {};
function loadSvcDir(ems) {
  for (const em of ems) {
    const iso = SVC_ISO[em]; if (!iso || SVCDIR[iso]) continue;
    SVCDIR[iso] = { loading: true, rows: [] };
    fetch('services/services-' + iso + '.json').then((r) => (r.ok ? r.json() : { rows: [] })).then((j) => { SVCDIR[iso] = { rows: j.rows || [], emirate: em }; render(true); }).catch(() => { SVCDIR[iso] = { rows: [], emirate: em }; render(true); });
  }
}
function svcRows(cat) { const out = []; for (const d of Object.values(SVCDIR)) for (const r of d.rows || []) if (!cat || r[1] === cat) out.push({ name: r[0], cat: r[1], lat: r[2], lng: r[3], area: r[4], osm: r[5], emirate: d.emirate }); return out; }
const liveFlyers = () => S.flyers.filter((f) => !f.card && flyerState(f) === 'live' && !storeOf(f.storeId)?.hidden && ((f.pages || []).length || f.count)).sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
// Everyday words in Arabic, Urdu, Hindi, Malayalam and Tagalog (script and Roman spelling) → the English words product
// titles use. Search and "my list" understand them, e.g. "doodh", "دودھ", "gatas" all find milk. Also groundwork for voice.
const WORDS = (() => {
  const g = {
    milk: 'doodh dudh dood paal paalu gatas حليب دودھ दूध പാൽ',
    rice: 'chawal chaawal chaval ari bigas kanin رز أرز ارز چاول चावल അരി',
    flour: 'atta aata maida harina طحين آٹا آٹے मैदा आटा ആട്ട മൈദ',
    egg: 'anda ande anday mutta itlog بيض انڈے انڈا अंडा अंडे മുട്ട',
    sugar: 'cheeni chini panchasara asukal سكر چینی चीनी പഞ്ചസാര',
    oil: 'tel enna mantika زيت تیل तेल എണ്ണ',
    onion: 'pyaz pyaaz piyaz kanda ulli sibuyas بصل پیاز प्याज ഉള്ളി',
    tomato: 'tamatar thakkali kamatis طماطم بندورة ٹماٹر टमाटर തക്കാളി',
    potato: 'aloo alu urulakizhangu patatas بطاطس بطاطا آلو आलू ഉരുളക്കിഴങ്ങ്',
    lentil: 'daal dal parippu دال عدس दाल പരിപ്പ്',
    chicken: 'murgi murgh murga kozhi manok دجاج مرغی मुर्गा मुर्गी കോഴി',
    meat: 'gosht gosh irachi karne لحم گوشت मांस ഇറച്ചി',
    mutton: 'bakra lamb kambing',
    fish: 'machli machhi macchi meen isda سمك مچھلی मछली മീൻ',
    tea: 'chai chaya chaaya tsaa شاي چائے चाय ചായ',
    coffee: 'kape kaapi قهوة کافی कॉफी കാപ്പി',
    water: 'paani pani vellam tubig ماء مياه پانی पानी വെള്ളം',
    bread: 'roti khubz khubus tinapay pao خبز روٹی डबलरोटी ബ്രെഡ്',
    butter: 'makhan makkhan venna mantikilya زبدة مکھن मक्खन വെണ്ണ',
    ghee: 'desi ghee neyyu سمن گھی घी നെയ്യ്',
    yoghurt: 'dahi curd thayir laban yogurt لبن زبادي دہی दही തൈര്',
    cheese: 'paneer keso جبن پنیر पनीर ചീസ്',
    salt: 'namak uppu asin ملح نمک नमक ഉപ്പ്',
    banana: 'kela pazham saging موز کیلا केला പഴം',
    apple: 'saeb seb mansanas تفاح سیب सेब ആപ്പിൾ',
    dates: 'khajoor khajur eethapazham تمر تمور کھجور खजूर ഈന്തപ്പഴം',
    soap: 'sabun sabon soppu صابون صابن साबुन സോപ്പ്',
    detergent: 'surf sabun powder sabong panlaba منظف ڈٹرجنٹ',
    shampoo: 'شامبو شیمپو शैम्पू',
    toothpaste: 'manjan معجون ٹوتھ پیسٹ',
    tissue: 'tishu مناديل ٹشو',
    diaper: 'diapers lampin حفاضات ڈائپر',
    vegetable: 'sabzi sabji gulay خضار سبزی सब्जी പച്ചക്കറി',
    fruit: 'phal prutas فاكهة پھل फल പഴങ്ങൾ',
    juice: 'jus juus عصير جوس जूस',
    spices: 'masala masalay pampalasa بهارات مسالہ मसाला മസാല',
    abaya: 'عباية عبايه عبایا',
    gold: 'sona sone ginto ذهب سونا सोना സ്വർണം',
    mobile: 'phone jawwal جوال هاتف موبائل फोन',
    tv: 'television telebisyon تلفزيون ٹی وی टीवी',
  };
  const m = {};
  for (const [en, ws] of Object.entries(g)) for (const w of ws.split(/\s+/)) if (w) (m[w.toLowerCase()] ||= new Set()).add(en);
  return m;
})();
const enOf = (w) => [...(WORDS[String(w).toLowerCase()] || [])];
const enText = (text) => String(text).split(/\s+/).flatMap((w) => [w, ...enOf(w)]).join(' ');
const reEsc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRes = (q) => q.trim().split(/\s+/).filter(Boolean).slice(0, 6).map((w) => new RegExp('(^|[^\\p{L}\\p{N}])(?:' + [w, ...enOf(w)].map(reEsc).join('|') + ')', 'iu'));
const hay = (o) => o.title + ' ' + (o.brand || '') + ' ' + (storeOf(o.storeId)?.name || '') + ' ' + (window.STORE_AR[o.storeId] || '') + ' ' + (o.promo || '') + ' ' + catName(o.cat);
function filterOffers(list, f = {}) {
  const words = wordRes(f.q || '');
  const r = list.filter((o) => (!f.cat || o.cat === f.cat) && (!f.em || (o.emirates || []).includes(f.em)) && (!f.store || o.storeId === f.store) && (!f.type || storeOf(o.storeId)?.type === f.type) && (!f.min || pct(o) >= f.min) && (!f.campaign || o.campaign === f.campaign) && words.every((w) => w.test(hay(o))));
  const by = { discount: (a, b) => pct(b) - pct(a), ending: (a, b) => String(a.end).localeCompare(String(b.end)) || pct(b) - pct(a), price: (a, b) => (a.now ?? 1e9) - (b.now ?? 1e9), new: (a, b) => (b.createdAt || 0) - (a.createdAt || 0) };
  r.sort(by[f.sort] || by.discount);
  return localFirst(r);
}
// Bank-card discounts at service businesses (card-offers.json, shipped with the app)
function mergeCardOffers() {
  const j = window.CARD_OFFERS; if (!j) return;
  const put = (arr, id, v) => { const i = arr.findIndex((x) => x.id === id); const o = Object.assign({ id }, v); if (i >= 0) arr[i] = Object.assign({}, arr[i], o); else arr.push(o); };
  for (const [id, v] of Object.entries(j.stores || {})) if (!S.stores.some((x) => x.id === id && !x.cardOffer)) put(S.stores, id, v);
  for (const [id, v] of Object.entries(j.flyers || {})) put(S.flyers, id, v);
  for (const [id, v] of Object.entries(j.offers || {})) put(S.offers, id, v);
  _liveKey = null;
}
function mergeDemoFlyers() {
  const list = Array.isArray(window.DEMO_FLYERS) ? window.DEMO_FLYERS : [];
  const want = S.route && S.route.name === 'fly' && list.some((f) => f && f.id === S.route.id) && !flyerOf(S.route.id);
  for (const f of list) { if (!f || !f.id || !(f.pages || []).length) continue; const i = S.flyers.findIndex((x) => x.id === f.id); const v = Object.assign({ status: 'published', demo: true, emirates: EM.slice(), publishedAt: Date.parse(f.start || '') || 0 }, f); if (i >= 0) S.flyers[i] = v; else S.flyers.push(v); }
  if (want && typeof openViewer === 'function') setTimeout(() => { if (VW.el && VW.el.hidden) openViewer(S.route.id, 0); }, 0);
}
function mergeExtraStores() {
  const X = window.EXTRA_STORES; if (!X || !Array.isArray(S.stores)) return;
  for (const [id, st] of Object.entries(X)) {
    const cur = S.stores.find((x) => x.id === id);
    if (!cur) { if (!st.patch) S.stores.push(Object.assign({ id }, st)); continue; }
    for (const k of ['nearExpiry', 'how', 'social']) if (st[k] != null) cur[k] = st[k];
    if (st.online && !cur.online) cur.online = st.online;
    if ((st.branches || []).length) cur.branches = st.branches; // the file holds the fuller branch list with map locations
  }
  if (typeof nearestCache !== 'undefined') nearestCache.clear();
}
// ---------- Near me ----------
// The shopper's location is kept in memory for this visit only (never saved or sent anywhere).
const kmBetween = (a, b) => { const R = 6371, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const nearestCache = new Map();
// Areas inside an emirate (JVC, Deira, Al Nahda…), from areas.json: [name, nameAr, lat, lng, kind]. Picking one works like "Near me" from that area's centre.
window.AREAS = window.AREAS || {};
const areaLabel = (a) => (LANG === 'ar' && a[1] ? a[1] : a[0]);
const areaOf = () => (S.loc && S.loc.area) || '';
const placeLabel = () => { const a = areaOf(); if (!a) return S.pf.em || ''; const r = (window.AREAS[S.pf.em] || []).find((x) => x[0] === a); return r ? areaLabel(r) : a; };
function setArea(name) {
  const r = name && (window.AREAS[S.pf.em] || []).find((x) => x[0] === name);
  if (r) S.loc = { lat: r[2], lng: r[3], area: r[0] }; else if (S.loc && S.loc.area) S.loc = null;
  nearestCache.clear();
}
function nearestBranch(st) {
  if (!S.loc || !st) return null;
  const key = st.id + '|' + S.loc.lat + ',' + S.loc.lng; if (nearestCache.has(key)) return nearestCache.get(key);
  let best = null; for (const b of st.branches || []) if (b.lat != null) { const km = kmBetween(S.loc, b); if (!best || km < best.km) best = { b, km }; }
  nearestCache.set(key, best); return best;
}
const kmTxt = (km) => (km < 1 ? Math.round(km * 1000 / 50) * 50 + ' m' : (km < 10 ? km.toFixed(1) : Math.round(km)) + ' km');
// With an emirate selected, deals from stores that have a branch there come first (stable, keeps the chosen sort within each group).
const branchesIn = (st, em) => { if (!st || !em) return 0; const all = st.branches || [], shown = all.some((b) => !b.nearOnly) ? all.filter((b) => !b.nearOnly) : all; return shown.filter((b) => b.emirate === em).length; };
function localFirst(list) {
  if (S.loc) { // nearest store first; stores with no known branch location keep their order at the end
    const d = new Map(); for (const o of list) if (!d.has(o.storeId)) { const n = nearestBranch(storeOf(o.storeId)); d.set(o.storeId, n ? n.km : 1e9); }
    const band = (km) => (km <= 3 ? 0 : km <= 8 ? 1 : km <= 20 ? 2 : km < 1e9 ? 3 : 4);
    return list.map((o, i) => [o, i]).sort((a, b) => band(d.get(a[0].storeId)) - band(d.get(b[0].storeId)) || a[1] - b[1]).map((x) => x[0]);
  }
  const em = S.pf && S.pf.em; if (!em) return list;
  const has = new Map(); for (const o of list) if (!has.has(o.storeId)) has.set(o.storeId, branchesIn(storeOf(o.storeId), em) > 0);
  return list.map((o, i) => [o, i]).sort((a, b) => (has.get(b[0].storeId) - has.get(a[0].storeId)) || a[1] - b[1]).map((x) => x[0]);
}

// ---------- product matching (compare, history, list deals) ----------
const STOP = new Set(['the', 'and', 'with', 'for', 'of', 'x', 'pcs', 'pc', 'pack', 'new', 'free', 'offer', 'each', 'per', 'assorted']);
function tokens(s) {
  return String(s).toLowerCase().replace(/(\d+(\.\d+)?)\s*(kg|g|gm|ml|l|ltr|litre|liter|pcs|pc|cm|inch|in|"|gb|tb)\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w));
}
function similarity(a, b) { const A = new Set(tokens(a)), B = new Set(tokens(b)); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size); }
const normTitle = (s) => tokens(s).sort().join(' ');
function sameProductElsewhere(o) {
  return liveOffers().filter((x) => x.storeId !== o.storeId && x.id !== o.id && similarity(x.title, o.title) >= 0.67 && x.now != null).sort((a, b) => a.now - b.now).slice(0, 6);
}
function priceHistory(o) {
  const key = normTitle(o.title);
  return S.offers.filter((x) => x.storeId === o.storeId && normTitle(x.title) === key && x.now != null).sort((a, b) => String(b.start).localeCompare(String(a.start)));
}
function lowestWeeks(o) {
  const h = priceHistory(o).filter((x) => x.id !== o.id && String(x.start) < String(o.start));
  if (!h.length || o.now == null || h.some((x) => x.now < o.now)) return 0;
  const first = h[h.length - 1].start;
  return Math.max(1, Math.round((pd(o.start) - pd(first)) / (7 * 864e5)));
}
function dealsForText(text) { return filterOffers(liveOffers(), { q: text, sort: 'price' }).slice(0, 5); }

// ---------- personal data (account when allowed, else this browser) ----------
const ME0 = { fav: [], em: '', lang: '', saved: [], up: [], watches: [], list: [], cards: [], receipts: [], seen: 0 };
let ME = clone(ME0), meMode = 'local', meTimer = null, lastPub = '';
function loadLocal() { try { return Object.assign(clone(ME0), JSON.parse(localStorage.getItem('os-me') || '{}')); } catch (e) { return clone(ME0); } }
function saveMe() {
  clearTimeout(meTimer);
  meTimer = setTimeout(async () => {
    if (meMode === 'account' && S.db && S.uid) {
      try {
        await S.db.doc(`data/users/${S.uid}/me`).set(clone(ME));
        const pub = JSON.stringify({ ids: ME.saved, up: ME.up });
        if (pub !== lastPub) { lastPub = pub; await S.db.doc('saves/' + S.uid).set({ ids: ME.saved.slice(0, 500), up: ME.up.slice(0, 500) }); }
      } catch (e) { meMode = 'local'; try { localStorage.setItem('os-me', JSON.stringify(ME)); } catch (x) {} }
    } else { try { localStorage.setItem('os-me', JSON.stringify(ME)); } catch (x) {} }
  }, 500);
}
function setMe(patch) { Object.assign(ME, patch); saveMe(); }
const isSaved = (id) => ME.saved.includes(id);
const isFav = (id) => ME.fav.includes(id);
function toggleSave(id) {
  const o = offerOf(id); if (!o) return;
  if (isSaved(id)) { setMe({ saved: ME.saved.filter((x) => x !== id), list: ME.list.filter((i) => i.offerId !== id) }); }
  else { setMe({ saved: [id, ...ME.saved].slice(0, 500), list: ME.list.some((i) => i.offerId === id) ? ME.list : [{ id: uid(), text: o.title, offerId: id, cat: o.cat, done: false }, ...ME.list] }); toast(t('saved') + ' · ' + t('in_list')); }
}
function toggleFav(id) { setMe({ fav: isFav(id) ? ME.fav.filter((x) => x !== id) : [...ME.fav, id] }); }
function trendingCounts() { const m = new Map(); for (const s of S.saves) for (const id of s.ids || []) m.set(id, (m.get(id) || 0) + 1); return m; }
function goodDealCount(id) { let n = 0; for (const s of S.saves) if ((s.up || []).includes(id)) n++; return n; }

// ---------- notifications ----------
function notifications() {
  const out = [], now = Date.now(), week = now - 7 * 864e5;
  for (const f of S.flyers) if (f.status === 'published' && ME.fav.includes(f.storeId) && (f.publishedAt || 0) > week && flyerState(f) === 'live') out.push({ ts: f.publishedAt, text: t('n_flyer', { store: storeOf(f.storeId)?.name || '' }), href: '#fly-' + f.id });
  for (const id of ME.saved) { const o = offerOf(id); if (o && isLive(o) && left(o.end) <= 1) out.push({ ts: pd(T).getTime(), text: t('n_ending', { item: o.title, when: endsTxt(o.end).toLowerCase() }), href: '#offer-' + o.id }); }
  for (const id of ME.saved) { const o = offerOf(id); if (o && isLive(o) && dropped(o)) out.push({ ts: pd(o.dropAt).getTime() + 1, text: t('n_drop', { item: o.title, now: money(o.now), prev: money(o.prev) }), href: '#offer-' + o.id }); }
  for (const w of ME.watches) { for (const o of filterOffers(liveOffers(), { q: w, sort: 'new' }).filter((o) => dropped(o) && !ME.saved.includes(o.id)).slice(0, 3)) out.push({ ts: pd(o.dropAt).getTime(), text: t('n_drop_watch', { w, item: o.title, now: money(o.now) }), href: '#offer-' + o.id }); }
  for (const w of ME.watches) { for (const o of filterOffers(liveOffers(), { q: w, sort: 'new' }).filter((o) => (o.createdAt || 0) > week).slice(0, 3)) out.push({ ts: o.createdAt, text: t('n_watch', { w, item: o.title }), href: '#offer-' + o.id }); }
  for (const r of ME.receipts) { const d = left(r.warrantyEnd); if (d != null && d >= 0 && d <= 30) out.push({ ts: now - 864e5, text: t('n_warranty', { item: r.item, d: fmtD(r.warrantyEnd) }), href: '#wallet' }); }
  return out.sort((a, b) => b.ts - a.ts).slice(0, 40);
}
const unread = () => notifications().filter((n) => n.ts > (ME.seen || 0)).length;

// ---------- sharing ----------
const shareLink = (hash) => APP_URL + '#' + hash;
async function copyText(s, okMsg) { try { await navigator.clipboard.writeText(s); toast(okMsg || t('link_copied')); } catch (e) { toast(s); } }
const waLink = (text) => 'https://wa.me/?text=' + encodeURIComponent(text);

// ---------- EAN-13 barcode for loyalty cards ----------
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const EAN_R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const EAN_P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function eanCheck(d12) { let s = 0; for (let i = 0; i < 12; i++) s += Number(d12[i]) * (i % 2 ? 3 : 1); return String((10 - (s % 10)) % 10); }
function ean13Svg(raw) {
  let d = String(raw).replace(/\D/g, '');
  if (d.length === 12) d += eanCheck(d);
  if (d.length !== 13 || eanCheck(d.slice(0, 12)) !== d[12]) return '';
  let bits = '101';
  const par = EAN_P[Number(d[0])];
  for (let i = 1; i <= 6; i++) bits += (par[i - 1] === 'L' ? EAN_L : EAN_G)[Number(d[i])];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += EAN_R[Number(d[i])];
  bits += '101';
  let x = 0, rects = '';
  for (const b of bits) { if (b === '1') rects += `<rect x="${x + 10}" y="0" width="1" height="60" />`; x++; }
  return `<svg viewBox="0 0 ${bits.length + 20} 60" preserveAspectRatio="none" role="img" aria-label="Barcode ${esc(d)}" style="width:100%;height:110px;background:#fff" fill="#000">${rects}</svg>`;
}

// ---------- routing ----------
const SHOP_ROUTES = ['home', 'refurb', 'cards', 'services', 'near', 'more', 'credits', 'deals', 'bulk', 'expiry', 'flyers', 'stores', 'coupons', 'events', 'list', 'wallet', 'inbox', 'trending', 'new', 'partner', 'terms', 'compare', 'report', 'fuel', 'auto', 'style', 'gold', 'money', 'dsf'];
const CON_ROUTES = ['c-today', 'c-flyers', 'c-stores', 'c-reports', 'c-coupons', 'c-events', 'c-sources', 'c-subs'];
function parseHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  const m = /^(store|emirate|category|offer|fly|campaign|svc|c-flyer|c-store)-(.+)$/.exec(h);
  if (m && (['emirate', 'category', 'campaign'].includes(m[1]) || (m[1] === 'svc' && SVC_KEYS.includes(m[2])) || okId(m[2]))) return { name: m[1], id: m[2] };
  if (SHOP_ROUTES.includes(h) || CON_ROUTES.includes(h)) return { name: h };
  if (h === 'console') return { name: 'c-today' };
  return { name: 'home' };
}
const isConsole = () => S.route.name.startsWith('c-');

// ---------- flyer viewer (shared by shoppers and the team) ----------
// a page is either an uploaded blob id or a path to an image file shipped with the site (demo flyers)
// Category photos: in the app they come bundled in kinds-pack-*.json (data URIs, keeps the app under its file limit); on the site, as files.
const kindSrc = (k) => (window.KIND_PACK && window.KIND_PACK[k]) || 'img/kinds/' + k + '.jpg';
const pageSrc = (p) => /^[\w-]+$/.test(String(p)) ? '/_blob/' + p : String(p);
const VW = { el: null, sc: null, pages: [], ret: null, flyer: null };
const vwIdx = () => Math.round(VW.sc.scrollLeft / Math.max(1, VW.sc.clientWidth)) * (document.documentElement.dir === 'rtl' ? -1 : 1);
function vwMeta(i) { $('#vwn').textContent = VW.pages.length > 1 ? `${i + 1} / ${VW.pages.length}` : ''; $('#vwo').href = pageSrc(VW.pages[i]); $('#vwp').disabled = i <= 0; $('#vwx').disabled = i >= VW.pages.length - 1; }
function vwShow(i) { i = Math.max(0, Math.min(VW.pages.length - 1, i)); const k = VW.sc.children[i]; if (k) k.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); vwMeta(i); }
function openViewer(fid, start, opts = {}) {
  const f = (S.fd && S.fd.id === fid ? S.fd : null) || flyerOf(fid);
  if (!f || !(f.pages || []).length) { toast('This flyer has no pages.', true); return; }
  VW.pages = f.pages.slice(); VW.ret = document.activeElement; VW.flyer = f;
  { const sl = window.STORE_LOGOS[f.storeId]; $('#vwt').innerHTML = (sl ? `<img class="vlogo" src="${esc(sl)}" alt="">` : '') + esc(f.title || storeOf(f.storeId)?.name || 'Flyer'); }
  $('#vwm').textContent = [storeOf(f.storeId)?.name, f.start ? fmtD(f.start) + ' – ' + fmtD(f.end) : '', (f.emirates || []).length === EM.length ? t('all_emirates') : (f.emirates || []).join(', ')].filter(Boolean).join(' · ');
  const hot = opts.hotspots !== false ? S.offers.filter((o) => o.flyerId === f.id && Array.isArray(o.box) && o.box.length === 4 && Number.isInteger(o.page)) : [];
  $('#vwhint').textContent = hot.length ? t('tap_items') : '';
  VW.sc.replaceChildren(...VW.pages.map((p, i) => {
    const d = document.createElement('div');
    const w = document.createElement('div'); w.className = 'pw';
    const im = new Image(); im.alt = `Page ${i + 1}`; im.src = pageSrc(p);
    w.append(im);
    for (const o of hot.filter((o) => o.page === i)) {
      const [x, y, bw, bh] = o.box.map(Number);
      if (![x, y, bw, bh].every((v) => isFinite(v) && v >= 0 && v <= 1)) continue;
      const b = document.createElement('button'); b.className = 'hs'; b.dataset.o = o.id; b.setAttribute('aria-label', o.title);
      b.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${Math.max(bw, .04) * 100}%;height:${Math.max(bh, .03) * 100}%`;
      b.addEventListener('click', (ev) => { ev.stopPropagation(); showHot(o.id); });
      w.append(b);
    }
    im.addEventListener('click', () => d.classList.toggle('z'));
    d.append(w); return d;
  }));
  { const st = storeOf(f.storeId), go = safeUrl(f.sourceUrl) || safeUrl(st?.flyerUrl) || safeUrl(st?.online); const a = $('#vwgo');
    if (a) { a.hidden = !go; if (go) { a.href = go; a.textContent = t('visit_store', { s: st?.name || '' }) + ' ↗'; } }
    const c = $('#vwcred'); if (c) c.textContent = f.demo ? t('fly_credit', { s: st?.name || '' }) : ''; }
  $('#vwpop').hidden = true;
  VW.el.hidden = false; document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => { const k = VW.sc.children[start || 0]; if (k) k.scrollIntoView({ inline: 'center', block: 'nearest' }); vwMeta(start || 0); $('#vwc').focus(); });
}
function showHot(id) {
  const o = offerOf(id); if (!o) return;
  const p = pct(o);
  const pop = $('#vwpop');
  pop.innerHTML = `<div class="grow"><b>${esc(o.title)}</b><div class="price" style="padding-top:2px">${o.now != null ? `<b>AED ${esc(money(o.now))}</b>` : ''}${p ? `<s>${esc(money(o.was))}</s> <span class="badge">-${p}%</span>` : ''}${o.promo ? ` <span class="badge">${esc(o.promo)}</span>` : ''}</div></div>
    <button data-vact="save" data-o="${esc(o.id)}">${isSaved(o.id) ? '♥ ' + t('saved') : '♡ ' + t('save')}</button><a class="btn pri" href="#offer-${esc(o.id)}" data-vact="go">${t('open')}</a>`;
  pop.hidden = false;
}
function closeViewer() { VW.el.hidden = true; document.body.style.overflow = ''; VW.sc.replaceChildren(); if (VW.ret && VW.ret.focus) VW.ret.focus(); }
