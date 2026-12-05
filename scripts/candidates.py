"""Manual helper: checks candidate stores (scripts/candidates.json: name, category, segment, website, OSM name pattern)
before they are added. For each: website status/title (scripts/link-check.py), and UAE branches from OpenStreetMap
(Overpass; data © OpenStreetMap contributors, ODbL) with address tags. Output: out/candidates.json, for review."""
import json, re, time, urllib.request, urllib.parse, importlib.util, concurrent.futures as cf
spec = importlib.util.spec_from_file_location('lc', 'scripts/link-check.py'); lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)
C = json.load(open('scripts/candidates.json'))
EMS = [('AE-AZ', 'Abu Dhabi'), ('AE-DU', 'Dubai'), ('AE-SH', 'Sharjah'), ('AE-AJ', 'Ajman'), ('AE-UQ', 'Umm Al Quwain'), ('AE-RK', 'Ras Al Khaimah'), ('AE-FU', 'Fujairah')]
HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
UA = 'OfferSouqCandidates/1.0 (https://github.com/hashmianwaar-ship-it/offer-souq)'
pats = [(i, re.compile(x[4], re.I)) for i, x in enumerate(C) if x[4]]
big = '|'.join('(' + x[4].replace('"', '') + ')' for x in C if x[4])

def overpass(q):
    for rnd in range(4):
        for h in HOSTS:
            try:
                req = urllib.request.Request(h, data=('data=' + urllib.parse.quote(q)).encode(), headers={'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded'})
                with urllib.request.urlopen(req, timeout=200) as r:
                    t = r.read().decode('utf-8', 'replace')
                    if t.strip().startswith('{'): return json.loads(t)
            except Exception as e: print('overpass', h, str(e)[:80])
        time.sleep(30)
    return None

def addr(tg):
    parts = [tg.get('addr:housenumber', ''), tg.get('addr:street', ''), tg.get('addr:place', '') or tg.get('addr:suburb', '') or tg.get('addr:neighbourhood', ''), tg.get('addr:city', '')]
    full = tg.get('addr:full') or ', '.join(p for p in parts if p)
    return full

br = {i: [] for i in range(len(C))}
for iso, em in EMS:
    q = f'[out:json][timeout:180];area["ISO3166-2"="{iso}"]->.a;(nwr(area.a)["shop"]["name"~"{big}",i];nwr(area.a)["shop"]["brand"~"{big}",i];nwr(area.a)["amenity"~"pharmacy"]["name"~"{big}",i];);out center tags;'
    j = overpass(q); n = 0
    for el in (j or {}).get('elements', []):
        tg = el.get('tags', {}); nm = tg.get('name:en') or tg.get('name', ''); b = tg.get('brand', '')
        lat = el.get('lat') or (el.get('center') or {}).get('lat'); lng = el.get('lon') or (el.get('center') or {}).get('lon')
        for i, p in pats:
            if p.search(nm) or (b and p.search(b)):
                br[i].append({'name': nm, 'emirate': em, 'lat': lat, 'lng': lng, 'address': addr(tg), 'mall': tg.get('addr:place', ''), 'osm': f"{el['type']}/{el['id']}"}); n += 1; break
    print(em, 'ok' if j else 'FAILED', n); time.sleep(5)

def site(i):
    x = C[i]
    return lc.check((str(i), x[0], x[3])) if x[3] else {'verdict': 'no website'}
with cf.ThreadPoolExecutor(8) as ex: sites = list(ex.map(site, range(len(C))))
import os; os.makedirs('out', exist_ok=True)
out = [{'name': x[0], 'cat': x[1], 'segment': x[2], 'url': x[3], 'site': sites[i], 'branches': br[i]} for i, x in enumerate(C)]
json.dump(out, open('out/candidates.json', 'w'), indent=1, ensure_ascii=False)
print(sum(1 for o in out if o['site'].get('verdict') == 'ok'), 'sites ok;', sum(1 for o in out if o['branches']), 'with OSM branches')
