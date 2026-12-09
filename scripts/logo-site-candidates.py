"""Manual helper: for stores still without a logo, collects every logo-like picture from each store's own homepage
(logo images, og:image, large icons) into out/s/<id>-<n>.png and out/site-logos.json, for review before use.
Sites come from the store data, scripts/logo-sources.json 'sites', or the SITES list below (official sites found by search).
Uses the same polite fetching as logos.py (robots.txt respected)."""
import json, os, re, subprocess, urllib.parse
src = open('scripts/logos.py').read().rsplit('\nmain()', 1)[0]; exec(src)  # get(), allowed(), candidates()
SITES = json.loads(os.environ.get('SITES') or '{}')
ONLY = [x.strip() for x in os.environ.get('ONLY', '').split(',') if x.strip()]
stores = json.load(open('data.json'))['stores']; have = json.load(open('logos/logos.json'))
pins = json.load(open('scripts/logo-sources.json'))
os.makedirs('out/s', exist_ok=True); res = {}
for sid in ONLY:
    st = stores.get(sid, {}); site = SITES.get(sid) or pins.get('sites', {}).get(sid) or st.get('online') or ''
    row = {'name': st.get('name', sid), 'site': site, 'hits': []}; res[sid] = row
    try:
        if not site: raise Exception('no website')
        if not allowed(site): raise Exception('robots.txt')
        body, _, final = get(site); html = body.decode('utf-8', 'replace')
        c = [x[1] for x in candidates(html, final)]
        og = re.search(r'''<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)''', html, re.I)
        if og: c.append(urllib.parse.urljoin(final, og.group(1)))
        seen = []
        for u in c:
            if u in seen or re.search(r'tabby|tamara|visa|mastercard|payment|app-?store|google-?play', u, re.I): continue
            seen.append(u)
        n = 0
        for u in seen[:6]:
            try:
                if not allowed(u): continue
                data, ct, _ = get(u); tmp = f'/tmp/c-{sid}'; open(tmp, 'wb').write(data); n += 1
                subprocess.run(['convert', '-background', 'white', '-density', '200', tmp + '[0]', '-flatten', '-trim', '-resize', '400x200>', f'out/s/{sid}-{n}.png'], check=True, timeout=60)
                row['hits'].append({'n': n, 'url': u})
            except Exception as e: n -= 0
        print('OK  ' if row['hits'] else 'NONE', sid, site, len(row['hits']))
    except Exception as e:
        row['err'] = str(e)[:150]; print('FAIL', sid, site, row['err'])
json.dump(res, open('out/site-logos.json', 'w'), indent=1)
