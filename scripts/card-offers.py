"""Builds card-offers.json (service businesses with bank-card discounts) from scripts/card-offers-*.tsv."""
import json, re, datetime
SRC = {'enbd': ('Emirates NBD', 'https://lifestyle.emiratesnbd.com/en/deals'), 'hsbc': ('HSBC', 'https://www.hsbc.ae/credit-cards/special-offers'), 'ei': ('Emirates Islamic', 'https://www.emiratesislamic.ae/en/deals')}
PAGE = {'food': 'bon-appetit', 'salon': 'live-well', 'clinic': 'live-well', 'gym': 'live-well', 'aesthetic': 'live-well', 'optical': ''}
TITLE = {'food': '{p}% off the bill', 'salon': '{p}% off treatments', 'clinic': '{p}% off', 'gym': '{p}% off memberships', 'aesthetic': 'Up to {p}% off aesthetic treatments', 'optical': 'Up to {p}% off eyewear'}
FLY = {'food': 'Dining offers', 'salon': 'Spa & beauty offers', 'clinic': 'Clinic & wellness offers', 'gym': 'Gym offers', 'aesthetic': 'Aesthetics offers', 'optical': 'Eyewear offers'}
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:48]
today = datetime.date.today().isoformat()
out = {'note': 'Bank-card discounts at service businesses, read from the bank offer pages. Shown with the bank named; the shopper pays with that bank\'s card.', 'stores': {}, 'flyers': {}, 'offers': {}}
for key, (bank, base) in SRC.items():
    for line in open(f'scripts/card-offers-{key}.tsv', encoding='utf-8'):
        if line.startswith('#') or not line.strip(): continue
        p, name, area, end, kind, cui, url = (line.rstrip('\n').split('|') + [''] * 7)[:7]
        hay = name + ' ' + area
        ems = [e for e, rx in (('Dubai', r'dubai|mirdif|jumeirah|deira|business bay|jbr|difc'), ('Abu Dhabi', r'abu dhabi|yas mall|al marina|al maqta|electra')) if re.search(rx, hay, re.I)] or ['Dubai']
        em = ems[0]
        link = url or (f'{base}/{PAGE[kind]}' if PAGE[kind] else base)
        sid = 'svc-' + slug(name)
        fid = f'card-{key}-{kind}'
        out['stores'][sid] = {'name': name, 'type': kind, 'cat': 'eye' if kind == 'optical' else kind, 'emirates': ems, 'branches': [], 'online': '', 'perm': 'not-asked', 'cardOffer': bank}
        out['flyers'][fid] = {'storeId': sid, 'storeName': bank, 'title': f'{bank} card · {FLY[kind]}', 'sourceUrl': link, 'status': 'published', 'start': today, 'end': '2027-12-31', 'emirates': ['Dubai', 'Abu Dhabi'], 'pages': [], 'count': 0, 'card': True}
        oid = f'card-{key}-{slug(name)}'
        out['offers'][oid] = {'flyerId': fid, 'storeId': sid, 'title': TITLE[kind].format(p=p), 'cat': 'eye' if kind == 'optical' else kind, 'was': None, 'now': None,
                              'promo': (f'{p}% off · {bank} card' if kind not in ('aesthetic', 'optical') else f'Up to {p}% off · {bank} card'), 'unit': ' · '.join(x for x in [cui, area] if x), 'start': today, 'end': end,
                              'emirates': ems, 'url': link, 'card': bank, 'auto': True}
for f in out['flyers'].values(): f['count'] = sum(1 for o in out['offers'].values() if out['flyers'].get(o['flyerId']) is f)
json.dump(out, open('card-offers.json', 'w'), ensure_ascii=False, indent=0)
print(len(out['stores']), 'businesses', len(out['offers']), 'offers', {k: v['count'] for k, v in out['flyers'].items()})
