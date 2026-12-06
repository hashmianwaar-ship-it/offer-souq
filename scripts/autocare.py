"""Car care & parts segment: chains (stores with branches) + a finder list of every workshop, tyre shop, spare-parts /
accessories shop and car wash mapped on OpenStreetMap.
Input: one or more JSON files from the groceries workflow (car shops and car washes; motorbike shops), passed as arguments.
Writes: data.json + scripts/stores-extra.json (chain stores, cat 'auto'), app/auto.json (finder list)."""
import json, re, sys, time, collections

places = []
for SRC in (sys.argv[1:] or ['/tmp/au/auto.json']): places += json.load(open(SRC))
KIND = {'car_repair': 'service', 'tyres': 'tyres', 'car_parts': 'parts', 'car_accessories': 'parts', 'car_wash': 'wash', 'motorcycle': 'moto', 'motorcycle_repair': 'moto', 'motorcycle_parts': 'moto'}
EMS = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
NOW = int(time.time() * 1000)

# id: (name, type, website, emirates if no branches, OSM name pattern, station shop pattern, notes)
CHAINS = {
    'autopro': ('AutoPro', 'autocare', 'https://www.autopro.ae', [], r'auto ?pro\b', r'^auto ?pro$',
                'ENOC\'s car service network: oil change, tyres, batteries, brakes, AC and emission testing, mostly at ENOC and EPPCO stations. YES Rewards points apply.'),
    'prowash': ('ProWash', 'carwash', 'https://www.autopro.ae', [], r'pro ?wash', r'^pro ?wash$',
                'ENOC\'s car wash brand: automatic, manual and Xtreme washes at ENOC stations.'),
    'petromin-express': ('Petromin Express', 'autocare', 'https://petromin.express/ae/en', [], r'petromin', None,
                         'Quick car service: oil change, tyres, batteries and AC. Offers are listed once Petromin sends them; their website does not allow automated reading.'),
    'tyreplus': ('TyrePlus', 'autocare', 'https://alrostamanigroup.ae/en/ourbusinesses/al-rostamani-auto-service', [], r'^tyre ?plus', None,
                 'Michelin\'s tyre and car service network (Al Rostamani Auto Service Center and partners).'),
    'pitstoparabia': ('PitStopArabia', 'autocare', 'https://www.pitstoparabia.com', ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah'], r'pit ?stop ?arabia', None,
                      'Online tyre shop with fitting at partner workshops across the UAE; regular buy-3-get-1 and cashback tyre offers.'),
    'alfuttaim-auto-centers': ('Al-Futtaim Auto Centers', 'autocare', 'https://www.autocenters.ae/en/', ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah'], r'futtaim auto ?cent', None,
                               'Multi-brand service for all makes: tyres, batteries, brakes, oil and AC, with 18+ branches.'),
    'servicemycar': ('ServiceMyCar', 'autocare', 'https://www.servicemycar.com', ['Dubai', 'Abu Dhabi', 'Sharjah'], r'service ?my ?car', None,
                     'Car service with free pickup and delivery in Dubai and Abu Dhabi.'),
    'max-garage': ('Max Garage', 'autocare', 'https://maxgarage.ae/', ['Dubai'], r'max garage', None,
                   'Multi-brand garage in Al Quoz with free pick and drop and 24/7 recovery.'),
    'zdegree': ('ZDegree', 'autocare', 'https://www.myzdegree.com/', ['Dubai'], r'z ?degree', None,
                'Tyre shop and car service in Dubai, with an online tyre store and mobile fitting.'),
    'dynatrade': ('Dynatrade Auto Service', 'autocare', '', [], r'dynatrade', None,
                  'Independent service centre for German and other makes, in Dubai and Abu Dhabi.'),
    'express-auto-wash': ('Express Auto Wash', 'carwash', 'https://eawuae.com/', ['Abu Dhabi'], r'express auto wash', None,
                          'Touchless automatic car wash at Mushrif Mall, Abu Dhabi; wash bundles sold online.'),
    'popular-auto-parts': ('Popular Auto Parts', 'autoparts', '', [], r'popular auto parts', None,
                           'Spare parts, batteries, fluids and tyres; established 1979 in Abu Dhabi.'),
    'al-yousuf-yamaha': ('Al Yousuf Motors (Yamaha)', 'motoparts', 'https://www.alyousuf.com', ['Dubai', 'Abu Dhabi', 'Ajman', 'Ras Al Khaimah'], r'al yousuf', None,
                         'Yamaha motorcycle dealer with workshops and spare-parts counters in Dubai, Abu Dhabi, Ajman and Ras Al Khaimah.', 'moto'),
    'honda-motorcycles': ('Honda Motorcycles (Trading Enterprises)', 'motoparts', 'https://honda-mideast.com/en-ae/about-us/dealer-uae', ['Dubai', 'Abu Dhabi'], r'^honda$', None,
                          'Al-Futtaim\'s Honda motorcycle dealer: sales, genuine parts and service, with a motorcycle service centre on Sheikh Zayed Road.', 'moto'),
    'harley-davidson-uae': ('Harley-Davidson UAE', 'motoparts', '', ['Dubai'], r'harley', None, 'Harley-Davidson dealer: parts, riding gear and service.', 'moto'),
    'duseja-motorcycles': ('Duseja Motorcycles', 'motoparts', '', ['Dubai'], r'duseja', None,
                           'Importer and dealer in Al Quoz for scooters, motorcycles and quads, with accessories and spare parts (Vespa, Aprilia, Piaggio, Triumph and more).', 'moto'),
}
# Places that belong to chains we already list (fuel companies): shown in the finder, linked to that store.
OWNED = [(r'adnoc', 'adnoc'), (r'fast ?track', 'emarat')]

def chain_of(name, kind=''):
    for cid, c in CHAINS.items():
        if len(c) > 7 and c[7] != kind: continue
        if re.search(c[4], name, re.I): return cid
    for pat, sid in OWNED:
        if re.search(pat, name, re.I): return sid
    return ''

d = json.load(open('data.json'))
extra = json.load(open('scripts/stores-extra.json'))
stores = d['stores']

branches = collections.defaultdict(list)
rows = []
for x in places:
    name = (x.get('name') or '').strip()
    if not name or x.get('lat') is None: continue
    kind = KIND.get(x.get('shop'), 'service')
    cid = chain_of(name, kind)
    if cid in CHAINS:
        branches[cid].append({'id': f'a{len(branches[cid])}', 'name': name, 'emirate': x['emirate'], 'address': x.get('address', ''), 'phone': x.get('phone', ''),
                              'hours': x.get('hours', ''), 'lat': x['lat'], 'lng': x['lng'], 'osm': x.get('osm', '')})
    rows.append([name, kind, x['emirate'], round(x['lat'], 5), round(x['lng'], 5), x.get('phone', ''), x.get('website', ''), cid])

# AutoPro / ProWash sites inside ENOC and EPPCO stations
seen = {(round(b['lat'], 3), round(b['lng'], 3)) for v in branches.values() for b in v}
for sid in ('enoc', 'eppco'):
    for b in stores.get(sid, {}).get('branches', []):
        for shop in b.get('shops', []):
            for cid in ('autopro', 'prowash'):
                if re.search(CHAINS[cid][5], shop.strip(), re.I) and (round(b['lat'], 3), round(b['lng'], 3)) not in seen:
                    seen.add((round(b['lat'], 3), round(b['lng'], 3)))
                    branches[cid].append({'id': f'a{len(branches[cid])}', 'name': f"{CHAINS[cid][0]} at {stores[sid]['name']}" + (f" ({b['address']})" if b.get('address') else ''),
                                          'emirate': b['emirate'], 'address': b.get('address', ''), 'lat': b['lat'], 'lng': b['lng']})
                    rows.append([branches[cid][-1]['name'], 'wash' if cid == 'prowash' else 'service', b['emirate'], round(b['lat'], 5), round(b['lng'], 5), '', '', cid])

for cid, (name, typ, web, ems, _p, _s, notes, *_k) in CHAINS.items():
    br = branches.get(cid, [])
    em = sorted(set(ems) | {b['emirate'] for b in br}, key=EMS.index)
    rec = {'name': name, 'type': typ, 'cat': 'auto', 'emirates': em, 'online': web, 'perm': 'not-asked', 'branches': br,
           'createdAt': (stores.get(cid) or {}).get('createdAt') or NOW,
           'notes': notes + (' Branches are from OpenStreetMap.' if br else '')}
    stores[cid] = {**stores.get(cid, {}), **rec}
    extra[cid] = {**extra.get(cid, {}), **rec}

json.dump(d, open('data.json', 'w'), ensure_ascii=False, indent=1)
json.dump(extra, open('scripts/stores-extra.json', 'w'), ensure_ascii=False, indent=1)
rows.sort(key=lambda r: (EMS.index(r[2]) if r[2] in EMS else 9, r[0].lower()))
json.dump({'updated': time.strftime('%Y-%m-%d'), 'cols': ['name', 'kind', 'emirate', 'lat', 'lng', 'phone', 'web', 'store'], 'places': rows},
          open('app/auto.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'places;', {k: len(v) for k, v in branches.items()}, collections.Counter(r[1] for r in rows))
