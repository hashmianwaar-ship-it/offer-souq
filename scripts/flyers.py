"""Download store flyers (PDF or page images) from the stores' own websites and save them as page images.
Reads scripts/flyer-sources.json, writes flyers/<id>/pN.jpg and flyers-demo.json. Respects robots.txt."""
import base64, json, os, re, subprocess, sys, urllib.request, urllib.robotparser, urllib.parse, tempfile, shutil, datetime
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
        # 3D-FlipBook pages keep the PDF link in base64 JSON: FB3D_CLIENT_DATA.push('...')
        for b in re.findall(r"FB3D_CLIENT_DATA\.push\('([A-Za-z0-9+/=]+)'\)", html):
            try: html += ' ' + ' '.join('src="%s"' % u.replace('\\/', '/') for u in re.findall(r'"guid"\s*:\s*"([^"]+)"', base64.b64decode(b).decode('utf-8', 'replace')))
            except Exception: pass
        for l in re.findall(r'''(?:href|src|data-src|data-lazy-src|data-background-image|data-bg|data-pdf-url)=["']([^"']+\.(?:pdf|jpe?g|png|webp)(?:\?[^"']*)?)["']''', html, re.I):
            u = urllib.parse.urljoin(pg, l)
            if re.search(r'logo|icon|favicon|-\d{2,3}x\d{2,3}\.|thumb|avatar|payment|app-?store|google-?play', u, re.I): continue
            if re.search(pattern or FLY, u.split('?')[0].rsplit('/', 1)[-1], re.I): found.append(u)
    found = list(dict.fromkeys(found))
    today = datetime.date.today()
    def current(u):  # validity dates in the file name win over upload folders and headers
        dd = dates_from(u, today) or start_from(u, 14)
        return dd[1] >= today if dd else recent(u)
    return [u for u in found if current(u)]
class Stale(Exception): pass
MON = {m: i + 1 for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'])}
def dates_from(url, today):
    """Validity dates written in a flyer's file name: '02 to 06 Dec', '28 Nov to 04 Dec', '27th-Nov-6th-Dec', '3-DEC-7AM-to-6-DEC',
    or a week number 'WK-492026' (Thursday to Wednesday)."""
    n = urllib.parse.unquote(url.split('?')[0].rsplit('/', 1)[-1]).lower()
    m = re.search(r'wk[-_ ]?(\d{1,2})[-_ ]?(20\d\d)', n)
    if m:
        thu = datetime.date.fromisocalendar(int(m.group(2)), int(m.group(1)), 4)
        return thu, thu + datetime.timedelta(days=6)
    t = re.sub(r'[-_.]+', ' ', n)
    t = re.sub(r'\b(\d{1,2})\s*(?:am|pm)\b', ' ', t)          # times such as 7AM
    t = re.sub(r'\b(\d{1,2})(?:st|nd|rd|th)\b', r'\1', t)      # ordinals: 27th -> 27
    m = re.search(r'\b(\d{1,2})\s*([a-z]{3})?[a-z]*\s*(?:to|till|until|\s)\s*(\d{1,2})\s*([a-z]{3})', t)
    if m and m.group(4) in MON and (m.group(2) in MON or m.group(2) is None) and (m.group(2) or re.search(r'\d\s*(?:to|till|until)\s*\d', m.group(0)) or int(m.group(1)) < int(m.group(3))):
        m2 = MON[m.group(4)]; m1 = MON.get(m.group(2) or '', m2); y = today.year
        if today.month == 12 and m2 == 1: y += 1
        y1 = y - 1 if m1 > m2 else y
        try:
            a, b = datetime.date(y1, m1, int(m.group(1))), datetime.date(y, m2, int(m.group(3)))
            return (a, b) if a <= b and (b - a).days <= 62 else None
        except ValueError: return None
    return None
def start_from(url, days):
    """A start date written as DDMMYYYY in a file name (e.g. 1-27112026.webp): (start, start + days), or None."""
    n = urllib.parse.unquote(url.split('?')[0].rsplit('/', 1)[-1])
    m = re.search(r'(?<!\d)(\d{2})(\d{2})(20\d\d)(?!\d)', n)
    if not m:  # DDMMYY right before the extension, as Al Maya names its flipbooks (seasons-greetings-091226.pdf)
        m = re.search(r'[-_](\d{2})(\d{2})(2[4-9])\.(?:pdf|jpe?g|png|webp)$', n, re.I)
    try:
        y = int(m.group(3)); y = y + 2000 if y < 100 else y
        a = datetime.date(y, int(m.group(2)), int(m.group(1)))
        return a, a + datetime.timedelta(days=days)
    except Exception: return None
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
def next_flyers(s):
    """Expand a 'nextflyers' source: a store flyer page built with Next.js whose server HTML carries a "flyers":[...] list
    (id, name, path = PDF, startDate, endDate in UTC, outlets), as on ae.grandhyper.com. One source per current flyer.
    The branch code comes from the PDF name ('1796878111698-GSJ Grand ...pdf'); emirates from the source's 'outlets' map."""
    pg = s['nextflyers']
    if not allowed(pg): raise Exception('robots.txt disallows ' + pg)
    body, _ = get(pg); html = body.decode('utf-8', 'replace').replace('\\"', '"')
    i = html.find('"flyers":[')
    if i < 0: raise Exception('no flyer list on ' + pg)
    items, _ = json.JSONDecoder().raw_decode(html[i + 9:])
    today = datetime.date.today(); uae = datetime.timedelta(hours=4); out = []
    def day(t): return (datetime.datetime.fromisoformat(t.replace('Z', '+00:00')) + uae).date()
    for f in items:
        try: a, b = day(f['startDate']), day(f['endDate'])
        except Exception: continue
        if b < today or not f.get('path', '').lower().endswith('.pdf'): continue
        name = ' '.join(f.get('name', '').split()) or 'Flyer'
        fn = f['path'].rsplit('/', 1)[-1]
        m = re.match(r'\d+-([A-Za-z]{2,4})\s', fn); code = m.group(1).upper() if m else f['id'][-6:]
        slug = 'carnival' if 'carnival' in name.lower() else re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')[:24]
        outlets = f.get('outlets') or []
        em = sorted({e for o in outlets for e in (s.get('outlets', {}).get(o) or [])}) or s.get('emirates')
        out.append({'id': f"{s['id']}-{code.lower()}-{slug}", 'store': s['store'], 'title': f'{name} · ' + (', '.join(outlets) or f'branch {code}'),
                    'page': pg, 'pdfs': [urllib.parse.quote(f['path'], safe=':/%')], 'maxPages': s.get('maxPages', 20),
                    'start': a.isoformat(), 'end': b.isoformat(), 'emirates': em})
    newest = {}  # the same branch's old and new flyer can overlap for a day: keep the newer one
    for x in out:
        if x['id'] not in newest or (x['start'], x['end']) > (newest[x['id']]['start'], newest[x['id']]['end']): newest[x['id']] = x
    return list(newest.values())
def main():
    srcs = json.load(open('scripts/flyer-sources.json'))
    # 'nextflyers' sources replace the fixed entries that share their id prefix, when the store's page can be read.
    for s in [x for x in srcs if x.get('nextflyers')]:
        try:
            got = next_flyers(s)
            srcs = [x for x in srcs if x is not s and not x['id'].startswith(s['id'] + '-')] + got
            print(f'LIST {s["id"]}: {len(got)} current flyers on {s["nextflyers"]}')
        except Exception as e:
            srcs = [x for x in srcs if x is not s]
            print(f'FAIL {s["id"]}: {e}; keeping the fixed entries')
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
            # Keep the last good pages aside until the new ones are in: a failed download must not leave a listed flyer without pages.
            d = f'flyers/{fid}'; bak = d + '.prev'; shutil.rmtree(bak, ignore_errors=True)
            if os.path.isdir(d): os.replace(d, bak)
            pages = []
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
            if not dd and s.get('days'): dd = start_from(urls[0], s['days'])  # start date as DDMMYYYY in the file name
            start, end = (dd[0].isoformat(), dd[1].isoformat()) if dd else (s.get('start', today), s.get('end') or (datetime.date.fromisoformat(s.get('start', today)) + datetime.timedelta(days=6)).isoformat())
            if end < today:
                old = prev.get('demo-' + fid, {})
                if dd or (s.get('pdfs') or s.get('images')) or old.get('file') in (None, urls[0]):
                    shutil.rmtree(d, ignore_errors=True); raise Stale(f'flyer ended {end}: {urls[0]}')
                start, end = today, (datetime.date.fromisoformat(today) + datetime.timedelta(days=6)).isoformat()
            thumb = f'{d}/thumb.jpg'  # small cover for flyer cards (the full first page is 200-300 KB)
            try: subprocess.run(['convert', pages[0], '-resize', '420x600>', '-strip', '-quality', '72', thumb], check=True, timeout=60)
            except Exception: thumb = ''
            # A new leaflet under the same id: its items file is for the old one, so remove it and the nightly reading starts afresh.
            old = prev.get('demo-' + fid, {}); tsv = f'scripts/flyer-items/{fid}.tsv'
            tsv_end = ''
            if os.path.exists(tsv):
                m = re.search(r'end=(\d{4}-\d{2}-\d{2})', open(tsv).readline()); tsv_end = m.group(1) if m else ''
            if os.path.exists(tsv) and ((old.get('file') and old.get('file') != urls[0]) or (tsv_end and tsv_end < today)):
                os.remove(tsv); report.append(f'NEW  {fid}: new flyer file, old items removed ({tsv})')
            out.append({ 'id': 'demo-' + fid, 'storeId': s['store'], 'title': s.get('title', ''), 'start': start, 'end': end, 'file': urls[0],
                        'pages': pages, 'thumb': thumb, 'sourceUrl': s.get('page') or urls[0], 'emirates': s.get('emirates'), 'fetched': today })
            report.append(f'OK   {fid}: {len(pages)} pages from {urls}')
            shutil.rmtree(f'flyers/{fid}.prev', ignore_errors=True)
        except Exception as e:
            report.append(f'FAIL {fid}: {e}')
            d, bak = f'flyers/{fid}', f'flyers/{fid}.prev'
            if os.path.isdir(bak): shutil.rmtree(d, ignore_errors=True); os.replace(bak, d)  # put the last good pages back
            old = prev.get('demo-' + fid)
            if old and not isinstance(e, Stale) and all(os.path.exists(p) for p in old.get('pages', [])): out.append(old)
    out = [f for f in out if f['end'] >= today]  # never keep an ended flyer
    keep = {f['id'][5:] for f in out}
    for k in os.listdir('flyers') if os.path.isdir('flyers') else []:
        if k not in keep: shutil.rmtree(os.path.join('flyers', k), ignore_errors=True); report.append(f'DEL  {k}: ended or no longer available')
    for f in out:
        if not f.get('emirates'): f.pop('emirates', None)
    json.dump({ 'note': 'Demo flyers taken from each store\'s own website. Remove a store here if it asks.', 'flyers': out }, open('flyers-demo.json', 'w'), indent=1)
    print('\n'.join(report))
if __name__ == '__main__': main()
