"""Manual helper: every supermarket, grocery and convenience shop in the UAE on OpenStreetMap, with name, address, phone,
website and opening hours, grouped by chain name. Data © OpenStreetMap contributors (ODbL). Output: out/groceries.json."""
import json, re, time, urllib.request, urllib.parse, os
EMS = [('AE-AZ', 'Abu Dhabi'), ('AE-DU', 'Dubai'), ('AE-SH', 'Sharjah'), ('AE-AJ', 'Ajman'), ('AE-UQ', 'Umm Al Quwain'), ('AE-RK', 'Ras Al Khaimah'), ('AE-FU', 'Fujairah')]
HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
UA = 'OfferSouqGroceries/1.0 (https://github.com/hashmianwaar-ship-it/offer-souq)'
def overpass(q):
    for rnd in range(4):
        for h in HOSTS:
            try:
                req = urllib.request.Request(h, data=('data=' + urllib.parse.quote(q)).encode(), headers={'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded'})
                with urllib.request.urlopen(req, timeout=240) as r:
                    t = r.read().decode('utf-8', 'replace')
                    if t.strip().startswith('{'): return json.loads(t)
            except Exception as e: print('overpass', h, str(e)[:80])
        time.sleep(30)
    return None
SHOPS = os.environ.get('SHOPS', 'supermarket|convenience|grocery|greengrocer|wholesale|department_store')
EXTRA = os.environ.get('EXTRA', '')
OUT = os.environ.get('OUT', 'groceries.json')
ONLY = [x.strip() for x in os.environ.get('EMS', '').split(',') if x.strip()]
out = []
for iso, em in EMS:
    if ONLY and em not in ONLY: continue
    q = f'[out:json][timeout:220];area["ISO3166-2"="{iso}"]->.a;(nwr(area.a)["shop"~"^({SHOPS})$"];{EXTRA});out center tags;'
    j = overpass(q)
    if not j: print(em, 'FAILED'); continue
    n = 0
    for e in j.get('elements', []):
        tg = e.get('tags', {}); nm = (tg.get('name:en') or tg.get('name') or tg.get('brand') or '').strip()
        lat = e.get('lat') or (e.get('center') or {}).get('lat'); lng = e.get('lon') or (e.get('center') or {}).get('lon')
        if not nm or lat is None: continue
        addr = tg.get('addr:full') or ', '.join(x for x in [tg.get('addr:housenumber', ''), tg.get('addr:street', ''), tg.get('addr:suburb', '') or tg.get('addr:place', '') or tg.get('addr:neighbourhood', ''), tg.get('addr:city', '')] if x)
        out.append({'name': nm, 'name_ar': tg.get('name:ar', ''), 'brand': tg.get('brand', ''), 'shop': tg.get('shop') or tg.get('amenity'), 'emirate': em, 'lat': round(lat, 5), 'lng': round(lng, 5), 'address': addr,
                    'phone': tg.get('phone') or tg.get('contact:phone') or '', 'website': tg.get('website') or tg.get('contact:website') or '', 'hours': tg.get('opening_hours', ''), 'osm': f"{e['type']}/{e['id']}"})
        n += 1
    print(em, n); time.sleep(5)
os.makedirs('out', exist_ok=True); json.dump(out, open('out/' + OUT, 'w'), ensure_ascii=False)
print(len(out), 'shops')
