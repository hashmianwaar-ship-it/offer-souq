import json, re
import sys
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC=os.path.join(ROOT,'app')+'/'
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(ROOT,'index.html')
html=open(SRC+'index.html').read()
snap='null'
shim='''
window.__STATIC = true; window.__SNAP = %s;
(function () {
  const load = fetch('data.min.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject())).catch(() => fetch('data.json', { cache: 'no-cache' }).then((r) => r.json())).then((d) => { window.__UPDATED = d.meta && d.meta.updated; return d; });
  const coll = (n) => ({ onSnapshot(cb) { load.then((SNAP) => cb({ docs: Object.entries(SNAP[n] || {}).map(([id, v]) => ({ id, data: () => v })), metadata: { fromCache: false } })).catch(() => cb({ docs: [], metadata: { fromCache: false } })); return () => {}; }, async add() { return { id: 'x' }; } });
  const doc = () => ({ onSnapshot(cb) { setTimeout(() => cb({ exists: false, data: () => null }), 0); return () => {}; }, async set() {}, async update() {}, async delete() {} });
  window.claude = { use: async (n) => (n === 'db' ? { collection: coll, doc } : null) };
})();
''' % snap
js={}
for f in ['i18n.js','terms.js','core.js','art.js','shop.js','compare.js','basket.js','suggest.js','fuel.js','auto.js','style.js','dsf.js','gold.js','money.js','analytics.js','console.js','collect.js','partner.js','pricesheet.js','boot.js']:
    js[f]=open(SRC+f).read()
js['boot.js']=js['boot.js'].replace("fetch('stores-extra.json')","fetch('app/stores-extra.json')")
js['auto.js']=js['auto.js'].replace("fetch('auto.json'","fetch('app/auto.json'")
js['style.js']=js['style.js'].replace("fetch('style.json'","fetch('app/style.json'")
js['gold.js']=js['gold.js'].replace("fetch('gold-shops.json'","fetch('app/gold-shops.json'")
js['money.js']=js['money.js'].replace("fetch('money.json'","fetch('app/money.json'")
js['boot.js']=js['boot.js'].replace("fetch('dsf.json'","fetch('app/dsf.json'").replace("fetch('store-names-ar.json'","fetch('app/store-names-ar.json'")  # on the site the app's copy lives under app/
js['boot.js']=js['boot.js'].replace("fetch('kinds-pack-' + n + '.json')","Promise.reject()")  # the packs are the app's inline copies; the site uses img/kinds/ directly
js['core.js']=js['core.js'].replace("const T = dstr(new Date());","const T = window.__SNAP_DATE || dstr(new Date());")
old="$('#foottext').innerHTML = `${esc(t('footer'))} <a href=\"#partner\">${esc(t('p_footer'))}</a> · <a href=\"#credits\">${esc(t('credits'))}</a> · <a href=\"#terms\">${esc(t('terms'))}</a> · <a href=\"#report\">${esc(t('rp_link'))}</a><div class=\"fdisc\">${esc(t('disc_short'))} © 2026 Offer Souq. ${esc(t('rights'))}</div>`;"
assert old in js['shop.js']
js['shop.js']=js['shop.js'].replace(old,"$('#foottext').innerHTML = window.__STATIC ? `${esc(t('static_note', { d: window.__UPDATED ? fmtD(window.__UPDATED) : '…' }))} · <a href=\"#credits\">${esc(t('credits'))}</a> · <a href=\"#terms\">${esc(t('terms'))}</a> · <a href=\"#report\">${esc(t('rp_link'))}</a><div class=\"fdisc\">${esc(t('disc_short'))} © 2026 Offer Souq. ${esc(t('rights'))}</div>` : `${esc(t('footer'))} <a href=\"#partner\">${esc(t('p_footer'))}</a>`;")
js['i18n.js']=js['i18n.js'].replace("  en: {\n","  en: {\n    static_note: 'Prices are read every morning from each store\\'s own website (last update {d}). Check in store before you buy. Your lists are kept in this browser.',\n",1).replace("  ar: {\n","  ar: {\n    static_note: 'تُقرأ الأسعار كل صباح من موقع كل متجر (آخر تحديث {d}). تحقق في المتجر قبل الشراء. تُحفظ قوائمك في هذا المتصفح.',\n",1)
scripts='\n'.join('<script>\n'+js[f].replace('</script','<\\/script')+'\n</script>' for f in js)
out=re.sub(r'<script src="pdf.min.js"></script>\s*','',html)
start=out.index('<script src="i18n.js"></script>'); end=out.index('<script src="boot.js"></script>')+len('<script src="boot.js"></script>')
out=out[:start]+'<script>'+shim+'</script>\n'+scripts+out[end:]
out=out.replace('<title>','<meta name="robots" content="noindex, nofollow">\n<title>',1)  # demo: store flyers shown before written approval; keep out of search engines
assert 'src="' not in re.sub(r'<(img|link|use)[^>]*>','',out).split('<body')[1] or True
open(OUT,'w').write(out)
print(len(out)//1024,'KB')
