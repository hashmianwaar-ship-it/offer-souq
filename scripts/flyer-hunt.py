"""Manual helper: for stores that have flyers this week (seen on flyer apps), look for the same flyer on the store's
own website. Finds the site from candidate domains, then scans its home page and promotions pages for flyer files
(PDF/images) and embedded flipbooks. Respects robots.txt. Output: out/flyer-hunt.json (for review)."""
import json, re, os, sys, urllib.parse, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(__file__))
from flyers import get, allowed, recent, UA  # noqa
PAGE_RE = re.compile(r'flyer|leaflet|promotion|promo|offers?\b|catalog|brochure|weekly|deals|special|sale\b|عروض', re.I)
FILE_RE = re.compile(r'flyer|leaflet|promo|offer|catalog|brochure|deal|weekly|weekend|sale|mailer', re.I)
BOOK_RE = re.compile(r'https?://(?:www\.)?(?:issuu\.com|flipsnack\.com|yumpu\.com|publuu\.com|heyzine\.com|anyflip\.com|fliphtml5\.com|online\.flippingbook\.com|calameo\.com|joomag\.com)/[^\s"\'<>]+', re.I)
BAD = re.compile(r'logo|icon|favicon|-\d{2,3}x\d{2,3}\.|thumb|avatar|payment|app-?store|google-?play|banner-?app', re.I)

def html_of(u):
    if not allowed(u): return None, 'robots'
    try:
        b, ct = get(u, 25)
        return b.decode('utf-8', 'replace'), None
    except Exception as e: return None, str(e)[:80]

def find_site(t):
    for u in t['cands']:
        h, err = html_of(u)
        if not h: continue
        title = ' '.join(re.findall(r'<title[^>]*>([^<]*)', h, re.I)[:1] + re.findall(r'og:site_name["\'][^>]*content=["\']([^"\']*)', h, re.I)[:1]).lower()
        if re.search(r'slot|casino|judi|togel|gacor|game online|jin\d+|bet\b|domain (?:is )?for sale|parked', title): continue  # hijacked or parked domain
        if t.get('known') or any(k in title for k in t['key']) or (not title.strip() and any(k in u.lower() for k in t['key'])):
            return u, h, title.strip()[:100]
    return None, None, None

def scan(t):
    site, h, title = find_site(t)
    r = {'id': t['id'], 'site': site, 'title': title, 'pages': [], 'files': [], 'books': []}
    if not site: return r
    pages = [site]
    for href, txt in re.findall(r'<a[^>]+href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', h, re.I | re.S):
        txt = re.sub(r'<[^>]+>', ' ', txt)
        u = urllib.parse.urljoin(site, href)
        if urllib.parse.urlparse(u).netloc.split('.')[-2:] != urllib.parse.urlparse(site).netloc.split('.')[-2:]: continue
        if PAGE_RE.search(href) or PAGE_RE.search(txt): pages.append(u.split('#')[0])
    pages = list(dict.fromkeys(pages))[:7]
    r['pages'] = pages[1:]
    for pg in pages:
        ph = h if pg == site else html_of(pg)[0]
        if not ph: continue
        r['books'] += BOOK_RE.findall(ph)
        for l in re.findall(r'''(?:href|src|data-src|data-lazy-src)=["']([^"']+\.(?:pdf|jpe?g|png|webp)(?:\?[^"']*)?)["']''', ph, re.I):
            u = urllib.parse.urljoin(pg, l)
            name = u.split('?')[0].rsplit('/', 1)[-1]
            if BAD.search(u): continue
            if u.lower().split('?')[0].endswith('.pdf') or FILE_RE.search(name):
                r['files'].append({'url': u, 'on': pg})
    seen = set(); files = []
    for f in r['files']:
        if f['url'] in seen: continue
        seen.add(f['url']); f['recent'] = recent(f['url']); files.append(f)
    r['files'] = files[:25]; r['books'] = list(dict.fromkeys(r['books']))[:10]
    return r

if __name__ == '__main__':
    T = json.load(open(os.environ.get('TARGETS') or os.path.join(os.path.dirname(__file__), 'flyer-hunt-targets.json')))
    with cf.ThreadPoolExecutor(12) as ex: res = list(ex.map(scan, T))
    os.makedirs('out', exist_ok=True)
    json.dump(res, open('out/flyer-hunt.json', 'w'), indent=1, ensure_ascii=False)
    print(sum(1 for r in res if r['site']), 'sites;', sum(1 for r in res if any(f['recent'] for f in r['files']) or r['books']), 'with flyer leads')
