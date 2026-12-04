"""Builds card-offers.json (bank-card discounts) from scripts/card-offers-*.tsv.
Columns: pct|merchant|area|expires|kind|note|url|headline  (url and headline optional)."""
import json, re, datetime, glob, os
BANKS = {  # file key -> (bank name, offers page, bank id for the logo)
    'enbd': ('Emirates NBD', 'https://lifestyle.emiratesnbd.com/en/deals', 'enbd'),
    'hsbc': ('HSBC', 'https://www.hsbc.ae/credit-cards/i-love-dining/', 'hsbc'),
    'hsbcx': ('HSBC', 'https://www.hsbc.ae/credit-cards/special-offers', 'hsbc'),
    'ei': ('Emirates Islamic', 'https://www.emiratesislamic.ae/en/deals', 'ei'),
    'fab': ('FAB', 'https://www.bankfab.com/en-ae/personal/credit-cards/offers', 'fab'),
    'rak': ('RAKBANK', 'https://www.rakbank.ae/en/cards/card-offers', 'rak'),
}
ENBD_PAGE = {'food': 'bon-appetit', 'salon': 'live-well', 'clinic': 'live-well', 'gym': 'live-well', 'aesthetic': 'live-well'}
TITLE = {'food': '{p}% off the bill', 'salon': '{p}% off treatments', 'clinic': '{p}% off', 'gym': '{p}% off memberships', 'aesthetic': 'Up to {p}% off aesthetic treatments',
         'optical': 'Up to {p}% off eyewear', 'laundry': '{p}% off laundry', 'vet': '{p}% off pet care', 'shop': '{p}% off', 'fun': '{p}% off tickets', 'hotel': '{p}% off', 'travel': '{p}% off'}
CAT = {'optical': 'eye', 'shop': 'fash', 'fun': 'toys', 'hotel': 'home', 'travel': 'home'}
EMS = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
ERX = [('Dubai', r'dubai|mirdif|jumeirah|deira|business bay|jbr|difc|festival city|mina seyahi|barsha|jaddaf|al seef|umm hurair|mankhool|habtoor|sheikh zayed|ibn battuta|wasl|healthcare city|oasis center'),
       ('Abu Dhabi', r'abu dhabi|yas mall|al marina|al maqta|electra|al ain'), ('Sharjah', r'sharjah'), ('Ajman', r'ajman'),
       ('Umm Al Quwain', r'umm al quwain'), ('Ras Al Khaimah', r'ras al khaimah|al hamra|\brak\b'), ('Fujairah', r'fujairah|al aqah')]
NOT_FAMILY = re.compile(r'\b(bar|pub|lounge|cellar|tavern|nightclub|brews?|beer)\b', re.I)
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:48]
today = datetime.date.today().isoformat()
out = {'note': 'Bank-card discounts read from each bank\'s own offer pages. The shopper pays with that bank\'s card; the bank\'s terms apply.',
       'banks': {}, 'stores': {}, 'flyers': {}, 'offers': {}}
for path in sorted(glob.glob('scripts/card-offers-*.tsv')):
    key = os.path.basename(path)[12:-4]
    if key not in BANKS: continue
    bank, base, bid = BANKS[key]
    out['banks'][bid] = {'name': bank, 'url': base.rstrip('/').rsplit('/', 0)[0]}
    for line in open(path, encoding='utf-8'):
        if line.startswith('#') or not line.strip(): continue
        p, name, area, end, kind, note, url, head = (line.rstrip('\n').split('|') + [''] * 8)[:8]
        if not p.strip().isdigit() or kind not in TITLE or (end and end < today): continue
        if kind == 'food' and (NOT_FAMILY.search(name) and not re.search(r'juice', name, re.I)): continue
        hay = name + ' ' + area
        ems = EMS[:] if re.search(r'\buae\b|online', area, re.I) else ([e for e, rx in ERX if re.search(rx, hay, re.I)] or ['Dubai'])
        link = url or (f"{base}/{ENBD_PAGE.get(kind, '')}" if key == 'enbd' else base)
        sid = 'svc-' + slug(name)
        st = out['stores'].setdefault(sid, {'name': name, 'type': kind, 'cat': CAT.get(kind, kind), 'emirates': [], 'branches': [], 'online': '', 'perm': 'not-asked', 'cardOffer': bank})
        st['emirates'] = sorted(set(st['emirates']) | set(ems), key=EMS.index)
        fid = f'card-{bid}-{kind}'
        out['flyers'].setdefault(fid, {'storeId': sid, 'storeName': bank, 'title': f'{bank} card offers', 'sourceUrl': base, 'status': 'published', 'start': today, 'end': '2027-12-31', 'emirates': EMS[:], 'pages': [], 'count': 0, 'card': True})
        oid = f'card-{bid}-{slug(name)}-{slug(ems[0])}'
        cash = 'cashback' in head.lower()
        title = head if head else TITLE[kind].format(p=p)
        title = title[0].upper() + title[1:]
        out['offers'][oid] = {'flyerId': fid, 'storeId': sid, 'title': title, 'cat': CAT.get(kind, kind), 'was': None, 'now': None,
                              'promo': f"{'Up to ' if re.search(r'up to', head + ' ' + TITLE[kind], re.I) else ''}{p}% {'cashback' if cash else 'off'} · {bank} card",
                              'unit': ' · '.join(x for x in [note if note != head else '', area] if x), 'start': today, 'end': end or '2027-12-31',
                              'emirates': ems, 'url': link, 'card': bank, 'bank': bid, 'auto': True,
                              'svc': 'jewel' if re.search(r'jewel', note + ' ' + name, re.I) else kind}
for f in out['flyers'].values(): f['count'] = sum(1 for o in out['offers'].values() if out['flyers'].get(o['flyerId']) is f)
json.dump(out, open('card-offers.json', 'w'), ensure_ascii=False, indent=0)
by = {}
for o in out['offers'].values(): by[o['card']] = by.get(o['card'], 0) + 1
print(len(out['offers']), 'offers', by)
