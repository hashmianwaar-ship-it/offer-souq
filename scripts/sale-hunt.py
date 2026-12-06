"""Manual helper: for stores listed in SALE_HUNT (comma-separated ids, or all stores added since a timestamp), finds where
their website keeps offers: Shopify sale collections (products.json), and links on the home page whose address or words
say sale / offers / promotions / clearance / deals. Respects robots.txt. Output: out/sale-hunt.json, for review."""
import json, os, re, urllib.request, urllib.parse, urllib.robotparser, importlib.util, concurrent.futures as cf
spec = importlib.util.spec_from_file_location('lc', 'scripts/link-check.py'); lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)
D = json.load(open('data.json'))['stores']
ids = [i.strip() for i in os.environ.get('SALE_HUNT', '').split(',') if i.strip()]
SALE = re.compile(r'(sale|offer|promo|deal|clearance|discount|outlet|special|bundle|dsf|shopping-?festival|black-?friday|white-?friday|tabby|%25|percent)', re.I)
def get(u, text=True):
    try: s, f, h = lc.fetch(u)
    except Exception:
        a = lc.via_apify(u)
        if not a: return None
        s, f, h = a
    return s, f, h
def robots_ok(base, path):
    try:
        rp = urllib.robotparser.RobotFileParser(); rp.set_url(urllib.parse.urljoin(base, '/robots.txt')); rp.read()
        return rp.can_fetch('*', urllib.parse.urljoin(base, path))
    except Exception: return True
def hunt(sid):
    st = D[sid]; url = st.get('online') or ''
    r = {'id': sid, 'name': st['name'], 'url': url, 'shopify': [], 'links': [], 'error': ''}
    if not url: r['error'] = 'no website'; return r
    home = get(url)
    if not home: r['error'] = 'home page did not open'; return r
    s, final, h = home; base = '{0.scheme}://{0.netloc}'.format(urllib.parse.urlparse(final)); r['final'] = final
    if 'cdn.shopify.com' in h or 'Shopify.theme' in h:
        r['shopify_site'] = True
        for c in ['sale', 'offers', 'deals', 'clearance', 'promotions', 'all']:
            p = f'/collections/{c}/products.json?limit=250'
            if not robots_ok(base, p): continue
            g = get(base + p)
            try: n = len(json.loads(g[2]).get('products', [])) if g and g[0] == 200 else 0
            except Exception: n = 0
            if n: r['shopify'].append({'url': base + p, 'products': n})
    seen = set()
    for m in re.finditer(r'<a\b[^>]*href="([^"#]+)"[^>]*>(.*?)</a>', h, re.I | re.S):
        href, txt = m.group(1), re.sub(r'<[^>]+>|\s+', ' ', m.group(2)).strip()[:80]
        u = urllib.parse.urljoin(final, href)
        if urllib.parse.urlparse(u).netloc != urllib.parse.urlparse(final).netloc: continue
        if not (SALE.search(urllib.parse.urlparse(u).path) or SALE.search(txt)): continue
        if u in seen or len(seen) >= 12: continue
        seen.add(u); r['links'].append({'url': u, 'text': txt, 'allowed': robots_ok(base, urllib.parse.urlparse(u).path)})
    return r
with cf.ThreadPoolExecutor(6) as ex: out = list(ex.map(hunt, ids))
os.makedirs('out', exist_ok=True); json.dump(out, open('out/sale-hunt.json', 'w'), indent=1, ensure_ascii=False)
print(sum(1 for o in out if o['shopify']), 'with Shopify sale collections;', sum(1 for o in out if o['links']), 'with sale links')
