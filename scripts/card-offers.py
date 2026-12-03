"""Builds card-offers.json (service businesses with bank-card discounts) from scripts/card-offers-*.tsv."""
import json, re, datetime
SRC = {'enbd': ('Emirates NBD', 'https://lifestyle.emiratesnbd.com/en/deals')}
PAGE = {'food': 'bon-appetit', 'salon': 'live-well', 'clinic': 'live-well', 'gym': 'live-well'}
TITLE = {'food': '{p}% off the bill', 'salon': '{p}% off treatments', 'clinic': '{p}% off', 'gym': '{p}% off memberships'}
FLY = {'food': 'Dining offers', 'salon': 'Spa & beauty offers', 'clinic': 'Clinic & wellness offers', 'gym': 'Gym offers'}
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:48]
today = datetime.date.today().isoformat()
out = {'note': 'Bank-card discounts at service businesses, read from the bank offer pages. Shown with the bank named; the shopper pays with that bank\'s card.', 'stores': {}, 'flyers': {}, 'offers': {}}
for key, (bank, base) in SRC.items():
    for line in open(f'scripts/card-offers-{key}.tsv', encoding='utf-8'):
        if line.startswith('#') or not line.strip(): continue
        p, name, area, end, kind, cui = (line.rstrip('\n').split('|') + [''] * 6)[:6]
        em = 'Abu Dhabi' if re.search(r'abu dhabi', name + ' ' + area, re.I) else 'Dubai'
        sid = 'svc-' + slug(name)
        fid = f'card-{key}-{kind}'
        out['stores'][sid] = {'name': name, 'type': kind, 'cat': kind, 'emirates': [em], 'branches': [], 'online': '', 'perm': 'not-asked', 'cardOffer': bank}
        out['flyers'][fid] = {'storeId': sid, 'storeName': bank, 'title': f'{bank} card · {FLY[kind]}', 'sourceUrl': f'{base}/{PAGE[kind]}', 'status': 'published', 'start': today, 'end': '2027-12-31', 'emirates': ['Dubai', 'Abu Dhabi'], 'pages': [], 'count': 0, 'card': True}
        oid = f'card-{key}-{slug(name)}'
        out['offers'][oid] = {'flyerId': fid, 'storeId': sid, 'title': TITLE[kind].format(p=p), 'cat': kind, 'was': None, 'now': None,
                              'promo': f'{p}% off · {bank} card', 'unit': ' · '.join(x for x in [cui, area] if x), 'start': today, 'end': end,
                              'emirates': [em], 'url': f'{base}/{PAGE[kind]}', 'card': bank, 'auto': True}
for f in out['flyers'].values(): f['count'] = sum(1 for o in out['offers'].values() if out['flyers'].get(o['flyerId']) is f)
json.dump(out, open('card-offers.json', 'w'), ensure_ascii=False, indent=0)
print(len(out['stores']), 'businesses', len(out['offers']), 'offers', {k: v['count'] for k, v in out['flyers'].items()})
