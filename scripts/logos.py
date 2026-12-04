"""Fetch each store's logo from its own website (logo image, else apple-touch-icon / largest icon).
Writes logos/<storeId>.png (or .svg) and logos/logos.json. scripts/logo-sources.json can pin a URL per store."""
import json, os, re, subprocess, urllib.request, urllib.parse, urllib.robotparser
UA = 'Mozilla/5.0 (compatible; OfferSouqBot/0.1; +https://hashmianwaar-ship-it.github.io/offer-souq/)'
def get(u, t=30):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=t) as r: return r.read(), r.headers.get('Content-Type', ''), r.geturl()
    except Exception:
        tok = os.environ.get('APIFY_TOKEN')
        if not tok or u.endswith('/robots.txt'): raise
        # some store sites refuse plain requests from cloud servers: fetch the same file through the Apify fetcher
        q = urllib.parse.urlencode({'url': u, 'formats': 'raw', 'unwrap': 'true'})
        req = urllib.request.Request('https://apify--web-fetch.apify.actor/?' + q, headers={'Authorization': 'Bearer ' + tok})
        with urllib.request.urlopen(req, timeout=90) as r: return r.read(), r.headers.get('Content-Type', ''), u
_rp = {}
def allowed(u):
    p = urllib.parse.urlparse(u); b = f'{p.scheme}://{p.netloc}'
    if b not in _rp:
        rp = urllib.robotparser.RobotFileParser()
        try: rp.parse(get(b + '/robots.txt', 15)[0].decode('utf-8', 'replace').splitlines())
        except Exception: rp.parse([])
        _rp[b] = rp
    return _rp[b].can_fetch('*', u)
def candidates(html, base):
    out = []
    for m in re.finditer(r'<img[^>]+>', html, re.I):
        tag = m.group(0)
        if not re.search(r'logo', tag, re.I) or re.search(r'footer|payment|visa|partner|app-?store|google-?play|whatsapp', tag, re.I): continue
        src = re.search(r'''(?:data-src|src)=["']([^"']+)["']''', tag)
        if src and not src.group(1).startswith('data:'): out.append(('img', urllib.parse.urljoin(base, src.group(1))))
    for m in re.finditer(r'''<link[^>]+rel=["'][^"']*(apple-touch-icon|icon)[^"']*["'][^>]*>''', html, re.I):
        h = re.search(r'''href=["']([^"']+)["']''', m.group(0)); sz = re.search(r'''sizes=["'](\d+)''', m.group(0))
        if h: out.append(('icon', urllib.parse.urljoin(base, h.group(1)), int(sz.group(1)) if sz else (180 if 'apple' in m.group(1).lower() else 32)))
    return out
ONLY = [x.strip() for x in os.environ.get('ONLY', '').split(',') if x.strip()]
def main():
    stores = json.load(open('data.json'))['stores']
    extra = json.load(open('scripts/stores-extra.json')) if os.path.exists('scripts/stores-extra.json') else {}
    pins = json.load(open('scripts/logo-sources.json')) if os.path.exists('scripts/logo-sources.json') else {}
    sites = {k: (v.get('site') or v.get('online') or '') for k, v in {**extra, **stores}.items() if isinstance(v, dict)}
    for k, u in pins.get('sites', {}).items(): sites[k] = u
    os.makedirs('logos', exist_ok=True); res = {}; report = []
    for sid, site in sorted(sites.items()):
        if sid in pins.get('skip', []) or sid in pins.get('keep', []): continue
        if ONLY and sid not in ONLY: continue  # 'keep': logo files supplied by hand
        try:
            url = pins.get('logos', {}).get(sid)
            if not url:
                if not site: raise Exception('no website')
                if not allowed(site): raise Exception('robots.txt')
                body, _, final = get(site); html = body.decode('utf-8', 'replace')
                c = candidates(html, final)
                imgs = [x[1] for x in c if x[0] == 'img']; icons = sorted([x for x in c if x[0] == 'icon'], key=lambda x: -x[2])
                url = imgs[0] if imgs else (icons[0][1] if icons and icons[0][2] >= 120 else None)
                if not url: raise Exception('no logo found')
            data, ct, _ = get(url)
            if 'svg' in ct or url.lower().split('?')[0].endswith('.svg'):
                dst = f'logos/{sid}.svg'; open(dst, 'wb').write(data)
            else:
                tmp = f'/tmp/{sid}.img'; open(tmp, 'wb').write(data); dst = f'logos/{sid}.png'
                subprocess.run(['convert', tmp + '[0]', '-trim', '-resize', '320x160>', '-strip', dst], check=True, timeout=60)
            res[sid] = {'file': dst, 'from': url}; report.append(f'OK   {sid}: {url}')
        except Exception as e:
            report.append(f'FAIL {sid}: {e}')
    old = json.load(open('logos/logos.json')) if os.path.exists('logos/logos.json') else {}
    for k, v in old.items(): res.setdefault(k, v)
    for k in pins.get('skip', []):
        v = res.pop(k, None)
        if v and os.path.exists(v['file']): os.remove(v['file'])
    json.dump(res, open('logos/logos.json', 'w'), indent=1)
    # bank logos for the Card offers section (taken from each bank's own site; skipped where robots.txt disallows the file)
    os.makedirs('logos/banks', exist_ok=True); banks = json.load(open('logos/banks.json')) if os.path.exists('logos/banks.json') else {}
    for bid, url in pins.get('banks', {}).items():
        try:
            if not allowed(url): raise Exception('robots.txt disallows ' + url)
            data, ct, _ = get(url); ext = 'svg' if ('svg' in ct or url.split('?')[0].endswith('.svg')) else 'png'
            dst = f'logos/banks/{bid}.{ext}'; open(dst, 'wb').write(data); banks[bid] = {'file': dst, 'from': url}; report.append(f'OK   bank {bid}')
        except Exception as e: report.append(f'FAIL bank {bid}: {e}')
    json.dump(banks, open('logos/banks.json', 'w'), indent=1)
    print('\n'.join(report))
main()
