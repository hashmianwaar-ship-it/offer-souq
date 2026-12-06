"""Fashion jewellery & accessories, and abayas & modest wear: chain stores with branches matched from OpenStreetMap.
Input: JSON files from the groceries workflow (shops=clothes|boutique|fashion_accessories|jewelry|bag), as arguments.
Writes data.json + scripts/stores-extra.json (cat 'fash', types 'fashacc' and 'abaya'). Prints the independent abaya shops found."""
import json, re, sys, time

places = []
for f in sys.argv[1:]: places += json.load(open(f))
EMS = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
NOW = int(time.time() * 1000)
# id: (name, type, website, emirates known from the store's own pages, OSM name pattern, notes)
CHAINS = {
    'lovisa': ('Lovisa', 'fashacc', '', ['Dubai', 'Abu Dhabi', 'Sharjah'], r'^lovisa', 'Fashion jewellery and accessories, with new styles every week and ear piercing in store.'),
    'claires': ("Claire's", 'fashacc', 'https://locations.alshaya.com/claire-s/ae', ['Abu Dhabi', 'Dubai', 'Fujairah'], r'^claire', "Fashion jewellery and hair accessories for girls, teens and women; 11 stores in the UAE (Alshaya)."),
    'accessorize': ('Accessorize', 'fashacc', '', ['Dubai'], r'^accessorize', 'Fashion accessories: jewellery, bags, scarves and hair accessories.'),
    'parfois': ('Parfois', 'fashacc', 'https://www.parfois.com/en/ae/', ['Dubai', 'Abu Dhabi', 'Sharjah'], r'^parfois', 'Fashion accessories, bags, jewellery and shoes (Al Shamsi Holdings).'),
    'aldo-accessories': ('Aldo Accessories', 'fashacc', '', ['Dubai', 'Abu Dhabi'], r'^aldo acc', 'Bags, jewellery, belts and sunglasses.'),
    'swarovski': ('Swarovski', 'fashacc', 'https://www.swarovski.com/en-AE/', ['Dubai', 'Abu Dhabi', 'Sharjah'], r'^swarovski', 'Crystal jewellery and accessories, with 2-hour delivery in Dubai.'),
    'pandora': ('Pandora', 'fashacc', 'https://ae.pandora.net/', ['Dubai', 'Abu Dhabi', 'Sharjah'], r'^pandora', 'Charms, bracelets, rings and earrings in silver and plated metals.'),
    'hanayen': ('Hanayen', 'abaya', 'https://hanayen.com/', ['Dubai', 'Abu Dhabi'], r'^hanayen', 'Homegrown abaya and sheila brand since 1990; stores in Dubai Mall and Mall of the Emirates, and online.'),
    'habayeb': ('Habayeb', 'abaya', 'https://habayeb.ae/', ['Dubai'], r'^habayeb', 'Abayas and sheilas at Dubai Mall and online.'),
    'mauzan': ('Mauzan', 'abaya', 'https://mauzan.com/', ['Dubai', 'Abu Dhabi'], r'^mauzan', 'Designer abayas and kaftans; stores in Dubai Mall and Yas Mall.'),
    'kamin': ('KAMIN', 'abaya', 'https://kamin.ae/', ['Dubai'], r'^kamin', 'Abayas, patterned and embellished pieces for everyday and occasions; online.'),
    'cas-abaya': ('CAS Abaya', 'abaya', 'https://casbasics.com/en-ae', ['Ajman'], r'^cas abaya|crystal abaya', 'Abayas from AED 250, ready-to-wear and made to measure; store in Ajman, delivery across the UAE.'),
    'al-kholooj': ('Al Kholooj Abaya & Sheila', 'abaya', '', ['Abu Dhabi'], r'kholooj', 'Abayas, sheilas and hijabs; branches across the UAE including Dalma Mall.'),
    'sweet-lady-abaya': ('Sweet Lady Abaya', 'abaya', '', ['Abu Dhabi'], r'sweet lady', 'Abayas, sheilas, fabrics and perfumes; Abu Dhabi and other emirates.'),
}
ABAYA = re.compile(r'abay|sheila|shela|shaila|shayla|jalabiya|hijab|عباي|شيل', re.I)

d = json.load(open('data.json')); extra = json.load(open('scripts/stores-extra.json')); stores = d['stores']
br = {k: [] for k in CHAINS}; indep = []
for x in places:
    nm = (x.get('name') or '').strip()
    if not nm or x.get('lat') is None: continue
    hit = next((k for k, c in CHAINS.items() if re.search(c[4], nm, re.I)), None)
    if hit:
        br[hit].append({'id': f'f{len(br[hit])}', 'name': nm, 'emirate': x['emirate'], 'address': x.get('address', ''), 'phone': x.get('phone', ''),
                        'hours': x.get('hours', ''), 'lat': x['lat'], 'lng': x['lng'], 'osm': x.get('osm', '')})
    elif ABAYA.search(nm + ' ' + x.get('name_ar', '')): indep.append(x)
for k, (name, typ, web, ems, _p, notes) in CHAINS.items():
    b = br[k]; em = sorted(set(ems) | {x['emirate'] for x in b}, key=EMS.index)
    rec = {'name': name, 'type': typ, 'cat': 'fash', 'emirates': em, 'online': web, 'perm': 'not-asked', 'branches': b,
           'createdAt': (stores.get(k) or {}).get('createdAt') or NOW, 'notes': notes + (' Branches are from OpenStreetMap and may be incomplete.' if b else '')}
    stores[k] = {**stores.get(k, {}), **rec}; extra[k] = {**extra.get(k, {}), **rec}
json.dump(d, open('data.json', 'w'), ensure_ascii=False, indent=1)
json.dump(extra, open('scripts/stores-extra.json', 'w'), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in br.items()})
print(len(indep), 'independent abaya shops:', sorted({(x['name'], x['emirate']) for x in indep}))
# Finder list for the app (chain branches + independent abaya shops): app/style.json
rows = []
for x in places:
    nm = (x.get('name') or '').strip()
    if not nm or x.get('lat') is None or re.search(r'jewel|smith', nm, re.I): continue
    hit = next((k for k, c in CHAINS.items() if re.search(c[4], nm, re.I)), '')
    kind = CHAINS[hit][1] if hit else ('abaya' if ABAYA.search(nm + ' ' + x.get('name_ar', '')) else '')
    if kind: rows.append([nm, kind, x['emirate'], round(x['lat'], 5), round(x['lng'], 5), x.get('phone', ''), x.get('website', ''), hit])
json.dump({'updated': time.strftime('%Y-%m-%d'), 'cols': ['name', 'kind', 'emirate', 'lat', 'lng', 'phone', 'web', 'store'], 'places': rows},
          open('app/style.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'places in app/style.json')
