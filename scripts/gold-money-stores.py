"""Jewellers (cat 'gold', type 'jewel') and exchange houses (cat 'money', type 'money'): chain stores with branches matched
from OpenStreetMap, plus finder lists for the app (app/gold-shops.json, app/money.json).
Usage: python3 scripts/gold-money-stores.py <jewellery shops json> <exchange places json>
(both from the groceries workflow: shop=jewelry; amenity=bureau_de_change|money_transfer)."""
import json, re, sys, time

EMS = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
NOW = int(time.time() * 1000)
JEWEL = {  # id: (name, website, OSM name pattern, notes)
    'malabar-gold': ('Malabar Gold & Diamonds', 'https://www.malabargoldanddiamonds.com', r'malabar', 'Gold, diamond and gemstone jewellery; one of the largest jewellers in the UAE, with a 15-day exchange policy in GCC stores.'),
    'joyalukkas': ('Joyalukkas', 'https://www.joyalukkas.com', r'joyalukkas', 'Gold, diamond and gemstone jewellery, with regular making-charge offers and gold rate protection.'),
    'kalyan-jewellers': ('Kalyan Jewellers', 'https://www.kalyanjewellers.net', r'kalyan', 'Indian gold and diamond jeweller with showrooms in Dubai, Sharjah and Abu Dhabi; earn Emirates Skywards miles.'),
    'damas': ('Damas', '', r'^damas', 'Gold, diamond and designer jewellery; a UAE brand since 1907.'),
    'al-romaizan': ('Al Romaizan Gold & Jewellery', 'https://www.alromaizan.com', r'romaizan', 'Gold and jewellery chain founded in Sharjah, with many branches across the northern emirates.'),
    'pure-gold': ('Pure Gold Jewellers', '', r'^pure gold', 'Gold and diamond jewellery in malls across the UAE.'),
    'sky-jewellery': ('Sky Jewellery', '', r'^sky jewel', 'Gold and diamond jewellery; Gold Souk and malls.'),
    'jawhara': ('Jawhara Jewellery', 'https://www.jawharajewellery.com', r'jawhara', 'Emirati jewellery brand: 18K gold and diamond pieces, also sold online.'),
    'tanishq': ('Tanishq', 'https://www.tanishq.ae', r'tanishq', 'Titan\'s jewellery brand: gold, diamond and polki jewellery, with offers on making charges and stone value.'),
    'bhima-jewellers': ('Bhima Jewellers', '', r'^bhima', 'Gold and diamond jewellery from Kerala; showrooms in Dubai.'),
    'meena-jewellers': ('Meena Jewellers', '', r'^meena', 'Gold and diamond jeweller with showrooms in Dubai and Sharjah.'),
    'khazana-jewellery': ('Khazana Jewellery', '', r'khazana', 'Gold and diamond jewellery.'),
}
MONEY = {
    'al-ansari-exchange': ('Al Ansari Exchange', 'https://alansariexchange.com/', r'^al.?ansari', 'Money transfer, foreign exchange and the Al Ansari app; the largest exchange branch network in the UAE.'),
    'al-rostamani-exchange': ('Al Rostamani International Exchange', 'https://www.alrostamaniexchange.com/', r'rostamani', 'Money transfer and foreign exchange; rate lock in the app.'),
    'lulu-exchange': ('LuLu Exchange', 'https://luluexchange.com/', r'^lulu', 'Money transfer and foreign exchange, often inside LuLu hypermarkets; zero-fee transfers in the LuLu Money app.'),
    'al-fardan-exchange': ('Al Fardan Exchange', 'https://alfardanexchange.com/', r'fardan', 'Money transfer and foreign exchange since 1971.'),
    'joyalukkas-exchange': ('Joyalukkas Exchange', 'https://www.joyalukkasexchange.com/', r'joyalukkas exchange', 'Money transfer and foreign exchange; JoyPay app.'),
    'lari-exchange': ('Lari Exchange', '', r'^lari', 'Money transfer and foreign exchange, mainly in Abu Dhabi.'),
    'travelex': ('Travelex', '', r'travelex', 'Foreign currency and travel money, at airports and malls.'),
    'orient-exchange': ('Orient Exchange', '', r'^orient exchange', 'Money transfer and foreign exchange.'),
    'al-ghurair-exchange': ('Al Ghurair Exchange', '', r'ghurair exchange', 'Money transfer and foreign exchange.'),
    'wall-street-exchange': ('Wall Street Exchange', '', r'wall ?street', 'Money transfer and foreign exchange.'),
    'sharaf-exchange': ('Sharaf Exchange', '', r'^sharaf exchange', 'Money transfer and foreign exchange.'),
    'al-ahalia-exchange': ('Al Ahalia Exchange', '', r'ahalia', 'Money transfer and foreign exchange.'),
    'gcc-exchange': ('GCC Exchange', 'https://www.gccexchange.com/', r'^gcc', 'Money transfer and foreign exchange; GCC Exchange app.'),
}

def build(places, chains, cat, typ, prefix, kind, out_name):
    d = json.load(open('data.json')); extra = json.load(open('scripts/stores-extra.json')); stores = d['stores']
    br = {k: [] for k in chains}; rows = []
    for x in places:
        nm = (x.get('name') or '').strip()
        if not nm or x.get('lat') is None: continue
        hit = next((k for k, c in chains.items() if re.search(c[2], nm, re.I)), '')
        if hit: br[hit].append({'id': f'{prefix}{len(br[hit])}', 'name': nm, 'emirate': x['emirate'], 'address': x.get('address', ''), 'phone': x.get('phone', ''),
                                'hours': x.get('hours', ''), 'lat': x['lat'], 'lng': x['lng'], 'osm': x.get('osm', '')})
        rows.append([nm, kind, x['emirate'], round(x['lat'], 5), round(x['lng'], 5), x.get('phone', ''), x.get('website', ''), hit])
    for k, (name, web, _p, notes) in chains.items():
        b = br[k]
        if not b and not web: continue
        em = sorted({x['emirate'] for x in b} or set(EMS), key=EMS.index)
        rec = {'name': name, 'type': typ, 'cat': cat, 'emirates': em, 'online': web, 'perm': 'not-asked', 'branches': b,
               'createdAt': (stores.get(k) or {}).get('createdAt') or NOW, 'notes': notes + (' Branches are from OpenStreetMap and may be incomplete.' if b else '')}
        stores[k] = {**stores.get(k, {}), **rec}; extra[k] = {**extra.get(k, {}), **rec}
    json.dump(d, open('data.json', 'w'), ensure_ascii=False, indent=1)
    json.dump(extra, open('scripts/stores-extra.json', 'w'), ensure_ascii=False, indent=1)
    rows.sort(key=lambda r: (EMS.index(r[2]) if r[2] in EMS else 9, r[0].lower()))
    json.dump({'updated': time.strftime('%Y-%m-%d'), 'cols': ['name', 'kind', 'emirate', 'lat', 'lng', 'phone', 'web', 'store'], 'places': rows},
              open('app/' + out_name, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(out_name, len(rows), {k: len(v) for k, v in br.items()})

jewel = [x for x in json.load(open(sys.argv[1])) if x.get('shop') == 'jewelry' and not re.search(r'watch|swarovski|pandora|lovisa|claire', x.get('name') or '', re.I)]
build(jewel, JEWEL, 'gold', 'jewel', 'j', 'jewel', 'gold-shops.json')
build(json.load(open(sys.argv[2])), MONEY, 'money', 'money', 'm', 'money', 'money.json')
