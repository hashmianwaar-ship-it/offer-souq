"""Download store flyers (PDF or page images) from the stores' own websites and save them as page images.
Reads scripts/flyer-sources.json, writes flyers/<id>/pN.jpg and flyers-demo.json. Respects robots.txt."""
import json, os, re, subprocess, sys, urllib.request, urllib.robotparser, urllib.parse, tempfile, shutil, datetime
UA = 'Mozilla/5.0 (compatible; OfferSouqBot/0.1; +https://hashmianwaar-ship-it.github.io/offer-souq/)'
def get(url, timeout=60):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
    with urllib.request.urlopen(req, timeout=timeout) as r: return r.read(), r.headers.get('Content-Type', '')
_rp = {}
def allowed(url):
    u = urllib.parse.urlparse(url); base = f'{u.scheme}://{u.netloc}'
    if base not in _rp:
        rp = urllib.robotparser.RobotFileParser()
        try: body, _ = get(base + '/robots.txt', 20); rp.parse(body.decode('utf-8', 'replace').splitlines())
        except Exception: rp.parse([])
        _rp[base] = rp
    return _rp[base].can_fetch('OfferSouqBot', url) and _rp[base].can_fetch('*', url)
def pdf_links(page_url, pattern):
    body, _ = get(page_url); html = body.decode('utf-8', 'replace')
    links = re.findall(r'''(?:href|src|data-src)=["']([^"']+\.pdf(?:\?[^"']*)?)["']''', html, re.I)
    links = [urllib.parse.urljoin(page_url, l) for l in links]
    if pattern: links = [l for l in links if re.search(pattern, l, re.I)]
    return list(dict.fromkeys(links))
def to_jpgs(src_bytes, ctype, out_dir, max_pages):
    os.makedirs(out_dir, exist_ok=True); tmp = tempfile.mkdtemp()
    try:
        if b'%PDF' in src_bytes[:1024] or 'pdf' in ctype:
            pdf = os.path.join(tmp, 'f.pdf'); open(pdf, 'wb').write(src_bytes)
            subprocess.run(['pdftoppm', '-jpeg', '-jpegopt', 'quality=78', '-scale-to', '1400', '-l', str(max_pages), pdf, os.path.join(tmp, 'p')], check=True, timeout=300)
            pages = sorted(f for f in os.listdir(tmp) if f.startswith('p') and f.endswith('.jpg'))
        else:
            img = os.path.join(tmp, 'p-1.jpg'); open(img, 'wb').write(src_bytes); pages = ['p-1.jpg']
        out = []
        for i, f in enumerate(pages):
            dst = os.path.join(out_dir, f'p{i + 1}.jpg')
            subprocess.run(['convert', os.path.join(tmp, f), '-resize', '1400x1400>', '-strip', '-quality', '78', dst], check=True)
            out.append(dst)
        return out
    finally: shutil.rmtree(tmp, ignore_errors=True)
def main():
    srcs = json.load(open('scripts/flyer-sources.json'))
    prev = {}
    if os.path.exists('flyers-demo.json'):
        for f in json.load(open('flyers-demo.json')).get('flyers', []): prev[f['id']] = f
    today = datetime.date.today().isoformat(); out = []; report = []
    for s in srcs:
        fid = s['id']
        try:
            urls = s.get('pdfs') or s.get('images') or []
            if s.get('page'):
                if not allowed(s['page']): raise Exception('robots.txt disallows ' + s['page'])
                urls = urls or pdf_links(s['page'], s.get('match'))[: s.get('take', 1)]
            if not urls: raise Exception('no flyer file found')
            for u in urls:
                if not allowed(u): raise Exception('robots.txt disallows ' + u)
            d = f'flyers/{fid}'; shutil.rmtree(d, ignore_errors=True); pages = []
            for n, u in enumerate(urls):
                try: body, ct = get(u, 120)
                except Exception:
                    if n and s.get('optional'): continue  # extra pages guessed from the first page's name
                    raise
                k = len(pages)
                got = to_jpgs(body, ct, d + f'/tmp{k}', s.get('maxPages', 16))
                for g in got:
                    dst = f'{d}/p{len(pages) + 1}.jpg'; os.replace(g, dst); pages.append(dst)
                shutil.rmtree(d + f'/tmp{k}', ignore_errors=True)
            out.append({ 'id': 'demo-' + fid, 'storeId': s['store'], 'title': s.get('title', ''), 'start': s.get('start', today), 'end': s.get('end') or (datetime.date.fromisoformat(s.get('start', today)) + datetime.timedelta(days=6)).isoformat(),
                        'pages': pages, 'sourceUrl': s.get('page') or urls[0], 'emirates': s.get('emirates'), 'fetched': today })
            report.append(f'OK   {fid}: {len(pages)} pages from {urls}')
        except Exception as e:
            report.append(f'FAIL {fid}: {e}')
            if ('demo-' + fid) in prev: out.append(prev['demo-' + fid])
    for f in out:
        if not f.get('emirates'): f.pop('emirates', None)
    json.dump({ 'note': 'Demo flyers taken from each store\'s own website. Remove a store here if it asks.', 'flyers': out }, open('flyers-demo.json', 'w'), indent=1)
    print('\n'.join(report))
main()
