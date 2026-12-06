"""Manual helper: checks every store's website link (data.json stores + stores-extra). For each: HTTP status, final URL
after redirects, page title, and a verdict. Pages that refuse cloud servers (403/429/timeouts) are re-checked through the
Apify fetcher. Output: out/links.json, for review."""
import json, os, re, urllib.request, urllib.parse, concurrent.futures as cf, html
UA = 'Mozilla/5.0 (compatible; OfferSouqLinkCheck/1.0; +https://github.com/hashmianwaar-ship-it/offer-souq)'
TOKEN = os.environ.get('APIFY_TOKEN', '')
PARKED = re.compile(r'domain (is )?for sale|buy this domain|parked|godaddy|sedo|hugedomains|under construction|coming soon|account suspended|index of /|default web site page|website expired', re.I)

def fetch(u):
    req = urllib.request.Request(u, headers={'User-Agent': UA, 'Accept': 'text/html,*/*'})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.status, r.geturl(), r.read(400000).decode('utf-8', 'replace')

def via_apify(u):
    if not TOKEN: return None
    q = urllib.parse.urlencode({'url': u, 'formats': 'html', 'unwrap': 'true'})
    req = urllib.request.Request('https://apify--web-fetch.apify.actor/?' + q, headers={'Authorization': 'Bearer ' + TOKEN})
    try:
        with urllib.request.urlopen(req, timeout=90) as r: return r.status, u, r.read(400000).decode('utf-8', 'replace')
    except Exception as e: return None

def title_of(h):
    m = re.search(r'<title[^>]*>(.*?)</title>', h, re.I | re.S)
    return html.unescape(re.sub(r'\s+', ' ', m.group(1)).strip())[:120] if m else ''

def about(h):  # what the site says it sells: meta description + menu link words
    m = re.search(r'<meta[^>]+name=["\']description["\'][^>]*content=["\']([^"\']*)', h, re.I) or re.search(r'<meta[^>]+content=["\']([^"\']*)["\'][^>]*name=["\']description', h, re.I)
    og = re.search(r'<meta[^>]+property=["\']og:description["\'][^>]*content=["\']([^"\']*)', h, re.I)
    desc = html.unescape((m or og).group(1)).strip()[:300] if (m or og) else ''
    words = []
    for a in re.findall(r'<a[^>]*>(.*?)</a>', h, re.I | re.S):
        t = html.unescape(re.sub(r'<[^>]+>|\s+', ' ', a)).strip()
        if 2 < len(t) < 30 and t.lower() not in [w.lower() for w in words]: words.append(t)
        if len(words) >= 40: break
    return desc, ' | '.join(words)

def check(item):
    sid, name, u = item
    r = {'id': sid, 'name': name, 'url': u, 'desc': '', 'nav': ''}
    try:
        st, final, h = fetch(u); r.update(status=st, final=final, title=title_of(h), via='direct'); r['desc'], r['nav'] = about(h)
    except Exception as e:
        r.update(status=getattr(e, 'code', None), error=str(e)[:120], via='direct')
        if r['status'] in (401, 403, 429, 503, None):
            a = via_apify(u)
            if a: r.update(status=a[0], final=a[1], title=title_of(a[2]), via='apify', error=''); r['desc'], r['nav'] = about(a[2]) if a else ('', '')
    t = (r.get('title') or '').lower(); key = [w for w in re.findall(r'[a-z]{3,}', name.lower()) if w not in ('the', 'and', 'hypermarket', 'supermarket', 'market', 'store', 'center', 'centre', 'department', 'llc', 'pharmacy', 'optical', 'opticals', 'optician')]
    host = urllib.parse.urlparse(r.get('final') or u).netloc.lower()
    if not r.get('status') or r['status'] >= 400: r['verdict'] = 'broken'
    elif PARKED.search(t): r['verdict'] = 'parked or empty'
    elif key and not any(k in t or k in host for k in key): r['verdict'] = 'check: title does not name the store'
    else: r['verdict'] = 'ok'
    if r.get('final') and urllib.parse.urlparse(r['final']).netloc.split('.')[-2:] != urllib.parse.urlparse(u).netloc.split('.')[-2:]: r['moved'] = True
    return r

if __name__ == '__main__':
    d = json.load(open('data.json'))['stores']
    try: ex = json.load(open('scripts/stores-extra.json'))
    except Exception: ex = {}
    seen, items = set(), []
    for sid, s in list(d.items()) + list(ex.items()):
        if sid in seen or not isinstance(s, dict): continue
        u = s.get('online') or next((c.get('url') for c in s.get('channels', []) if c.get('type') == 'website' and c.get('url')), '')
        if u and u.startswith('http'): seen.add(sid); items.append((sid, s.get('name', sid), u))
    with cf.ThreadPoolExecutor(12) as x: res = list(x.map(check, items))
    os.makedirs('out', exist_ok=True)
    json.dump(sorted(res, key=lambda r: (r['verdict'] == 'ok', r['id'])), open('out/links.json', 'w'), indent=1, ensure_ascii=False)
    from collections import Counter; print(len(res), 'links;', dict(Counter(r['verdict'] for r in res)))
