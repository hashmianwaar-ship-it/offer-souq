"""Manual helper: UAE petrol stations by brand (ADNOC, ENOC, EPPCO, Emarat) from OpenStreetMap, with what is at each
station within ~70 m: convenience store, car wash, oil change, tyres, cafes and restaurants, ATM, pharmacy, EV charging,
vehicle testing. Data © OpenStreetMap contributors (ODbL). Output: out/stations.json, merged into data.json by hand."""
import json, math, re, time, urllib.request, urllib.parse, os
EMS = [('AE-AZ', 'Abu Dhabi'), ('AE-DU', 'Dubai'), ('AE-SH', 'Sharjah'), ('AE-AJ', 'Ajman'), ('AE-UQ', 'Umm Al Quwain'), ('AE-RK', 'Ras Al Khaimah'), ('AE-FU', 'Fujairah')]
HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
UA = 'OfferSouqStations/1.0 (https://github.com/hashmianwaar-ship-it/offer-souq)'
BRANDS = [('adnoc', re.compile(r'adnoc|أدنوك|ادنوك', re.I)), ('enoc', re.compile(r'\benoc\b|اينوك|إينوك', re.I)), ('eppco', re.compile(r'eppco|ايبكو', re.I)), ('emarat', re.compile(r'emarat|إمارات|امارات', re.I))]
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
def pos(el): return (el.get('lat') or (el.get('center') or {}).get('lat'), el.get('lon') or (el.get('center') or {}).get('lon'))
def dist(a, b): return math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 111000 * math.cos(math.radians(a[0])))
def svc_of(tg):
    s = set(); a = tg.get('amenity', ''); sh = tg.get('shop', '')
    if a == 'car_wash' or tg.get('car_wash') == 'yes': s.add('Car wash')
    if sh in ('car_repair', 'car_parts') or tg.get('service:vehicle:oil_change') == 'yes' or re.search(r'lube|oil change|autopro|autoserv|quick oil', tg.get('name', ''), re.I): s.add('Oil change')
    if sh == 'tyres' or re.search(r'tyre|tire', tg.get('name', ''), re.I): s.add('Tyres')
    if sh in ('convenience', 'supermarket', 'kiosk') or re.search(r'oasis|zoom|freshplus|spar|carrefour', tg.get('name', ''), re.I): s.add('Convenience store')
    if a in ('cafe',) or sh == 'coffee': s.add('Café')
    if a in ('fast_food', 'restaurant'): s.add('Food')
    if a == 'atm' or tg.get('atm') == 'yes': s.add('ATM')
    if a == 'pharmacy' or sh == 'chemist': s.add('Pharmacy')
    if a == 'charging_station': s.add('EV charging')
    if a == 'vehicle_inspection' or re.search(r'tasjeel|tamm|vehicle (inspection|testing)|shamil|wasel', tg.get('name', ''), re.I): s.add('Vehicle testing')
    if tg.get('compressed_air') == 'yes' or a == 'compressed_air': s.add('Air')
    return s
out = {k: [] for k, _ in BRANDS}
for iso, em in EMS:
    q = f'[out:json][timeout:180];area["ISO3166-2"="{iso}"]->.a;nwr(area.a)["amenity"="fuel"]->.f;.f out center tags;(nwr(around.f:70)["shop"];nwr(around.f:70)["amenity"~"^(car_wash|cafe|fast_food|restaurant|atm|pharmacy|charging_station|vehicle_inspection|compressed_air)$"];);out center tags;'
    j = overpass(q); n = 0
    if not j: print(em, 'FAILED'); continue
    els = j.get('elements', [])
    fuels = [e for e in els if e.get('tags', {}).get('amenity') == 'fuel']
    pois = [e for e in els if e.get('tags', {}).get('amenity') != 'fuel']
    st = []
    for e in fuels:
        tg = e['tags']; label = ' '.join([tg.get('brand', ''), tg.get('operator', ''), tg.get('name', ''), tg.get('name:en', '')])
        b = next((k for k, r in BRANDS if r.search(label)), None)
        if not b: continue
        p = pos(e)
        if not p[0]: continue
        addr = tg.get('addr:full') or ', '.join(x for x in [tg.get('addr:street', ''), tg.get('addr:suburb', '') or tg.get('addr:place', ''), tg.get('addr:city', '')] if x)
        st.append({'brand': b, 'name': tg.get('name:en') or tg.get('name') or b.upper(), 'emirate': em, 'lat': round(p[0], 5), 'lng': round(p[1], 5), 'address': addr, 'services': sorted(svc_of(tg)), 'shops': [], 'h24': tg.get('opening_hours') == '24/7', 'osm': f"{e['type']}/{e['id']}"})
    for e in pois:
        p = pos(e); tg = e.get('tags', {})
        if not p[0] or not st: continue
        best = min(st, key=lambda s: dist(p, (s['lat'], s['lng'])))
        if dist(p, (best['lat'], best['lng'])) > 70: continue
        best['services'] = sorted(set(best['services']) | svc_of(tg))
        nm = tg.get('name:en') or tg.get('name') or tg.get('brand') or ''
        if nm and nm not in best['shops'] and len(best['shops']) < 8: best['shops'].append(nm)
    for s in st: out[s['brand']].append(s); n += 1
    print(em, 'ok', len(fuels), 'fuel,', n, 'branded'); time.sleep(5)
os.makedirs('out', exist_ok=True); json.dump(out, open('out/stations.json', 'w'), indent=1, ensure_ascii=False)
print({k: len(v) for k, v in out.items()})
