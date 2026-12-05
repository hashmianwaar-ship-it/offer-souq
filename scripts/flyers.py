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
FLY = r'flyer|leaflet|promo|offer|catalog|brochure|deal|weekly|weekend|sale'
def recent(url, days=40):
    """True when the file looks new: a /YYYY/MM/ upload folder from the last ~6 weeks, else a recent Last-Modified header."""
    ts = re.search(r'/(1[7-9]\d{8})_', url)  # upload time in the file name (Unix seconds), as on some store sites
    if ts: return (datetime.datetime.now().timestamp() - int(ts.group(1))) / 86400 <= days
    m = re.search(r'/(20\d\d)/(\d\d)/', url)
    if m:
        d = datetime.date(int(m.group(1)), int(m.group(2)), 28)
        return (datetime.date.today() - d).days <= days
    try:
        req = urllib.request.Request(url, method='HEAD', headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=30) as r: lm = r.headers.get('Last-Modified')
        if not lm: return False
        from email.utils import parsedate_to_datetime
        return (datetime.datetime.now(datetime.timezone.utc) - parsedate_to_datetime(lm)).days <= days
    except Exception: return False
def watch_links(pages, pattern):
    """Flyer files (PDF or image) linked from a store's promotions pages, newest-looking first; old files are ignored."""
    found = []
    for pg in pages:
        if not allowed(pg): continue
        try: body, _ = get(pg); html = body.decode('utf-8', 'replace')
        except Exception: continue
        for l in re.findall(r'''(?:href|src|data-src|data-lazy-src)=["']([^"']+\.(?:pdf|jpe?g|png|webp)(?:\?[^"']*)?)["']''', html, re.I):
            u = urllib.parse.urljoin(pg, l)
            if re.search(r'logo|icon|favicon|-\d{2,3}x\d{2,3}\.|thumb|avatar|payment|app-?store|google-?play', u, re.I): continue
            if re.search(pattern or FLY, u.split('?')[0].rsplit('/', 1)[-1], re.I): found.append(u)
    found = list(dict.fromkeys(found))
    return [u for u in found if recent(u)]
class Stale(Exception): pass
MON = {m: i + 1 for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'])}
def dates_from(url, today):
    """Validity dates written in a flyer's file name: '02 to 06 Dec', '28 Nov to 04 Dec', or a week number 'WK-492026' (Thursday to Wednesday)."""
    n = urllib.parse.unquote(url.split('?')[0].rsplit('/', 1)[-1]).lower()
    m = re.search(r'(\d{1,2})\s*([a-z]{3})?[a-z]*\s*(?:to|-|till|until)\s*(\d{1,2})\s*([a-z]{3})', n)
    if m and m.group(4) in MON:
        m2 = MON[m.group(4)]; m1 = MON.get(m.group(2) or '', m2); y = today.year
        if today.month == 12 and m2 == 1: y += 1
        y1 = y - 1 if m1 == 12 and m2 == 1 else y
        try: return datetime.date(y1, m1, int(m.group(1))), datetime.date(y, m2, int(m.group(3)))
        except ValueError: return None
    m = re.search(r'wk[-_ ]?(\d{1,2})[-_ ]?(20\d\d)', n)
    if m:
        thu = datetime.date.fromisocalendar(int(m.group(2)), int(m.group(1)), 4)
        return thu, thu + datetime.timedelta(days=6)
    return None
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
            if not urls and s.get('watch'):
                urls = watch_links(s['watch'], s.get('match'))[: s.get('take', 1)]
                if not urls: raise Exception('no new flyer on ' + ', '.join(s['watch']))
            if not urls: raise Exception('no flyer file found')
            for u in urls:
                if not allowed(u): raise Exception('robots.txt disallows ' + u)
            if s.get('fresh') and not recent(urls[0], s['fresh']):
                raise Stale(f'flyer file not updated in the last {s["fresh"]} days: {urls[0]}')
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
            # Dates: from the file name when it has them, else the source's own dates. A flyer whose dates have passed is dropped,
            # unless the store has put up a different file (a new flyer whose dates are unknown: shown for a week from today).
            dd = dates_from(urls[0], datetime.date.fromisoformat(today))
            start, end = (dd[0].isoformat(), dd[1].isoformat()) if dd else (s.get('start', today), s.get('end') or (datetime.date.fromisoformat(s.get('start', today)) + datetime.timedelta(days=6)).isoformat())
            if end < today:
                old = prev.get('demo-' + fid, {})
                if dd or (s.get('pdfs') or s.get('images')) or old.get('file') in (None, urls[0]):
                    shutil.rmtree(d, ignore_errors=True); raise Stale(f'flyer ended {end}: {urls[0]}')
                start, end = today, (datetime.date.fromisoformat(today) + datetime.timedelta(days=6)).isoformat()
            out.append({ 'id': 'demo-' + fid, 'storeId': s['store'], 'title': s.get('title', ''), 'start': start, 'end': end, 'file': urls[0],
                        'pages': pages, 'sourceUrl': s.get('page') or urls[0], 'emirates': s.get('emirates'), 'fetched': today })
            report.append(f'OK   {fid}: {len(pages)} pages from {urls}')
        except Exception as e:
            report.append(f'FAIL {fid}: {e}')
            if ('demo-' + fid) in prev and not isinstance(e, Stale): out.append(prev['demo-' + fid])
    out = [f for f in out if f['end'] >= today]  # never keep an ended flyer
    keep = {f['id'][5:] for f in out}
    for k in os.listdir('flyers') if os.path.isdir('flyers') else []:
        if k not in keep: shutil.rmtree(os.path.join('flyers', k), ignore_errors=True); report.append(f'DEL  {k}: ended or no longer available')
    for f in out:
        if not f.get('emirates'): f.pop('emirates', None)
    json.dump({ 'note': 'Demo flyers taken from each store\'s own website. Remove a store here if it asks.', 'flyers': out }, open('flyers-demo.json', 'w'), indent=1)
    print('\n'.join(report))
if __name__ == '__main__': main()
