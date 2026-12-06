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
         'optical': 'Up to {p}% off eyewear', 'laundry': '{p}% off laundry', 'vet': '{p}% off pet care', 'shop': '{p}% off', 'fun': '{p}% off tickets', 'play': '{p}% off play', 'hotel': '{p}% off', 'travel': '{p}% off', 'carwash': '{p}% back on fuel and car care'}
CAT = {'carwash': 'fuel', 'optical': 'eye', 'shop': 'fash', 'fun': 'toys', 'play': 'toys', 'hotel': 'home', 'travel': 'home'}
# Offers for a store we already list (by id or name) attach to that store instead of a separate 'svc-' copy.
try:
    _D = json.load(open('data.json'))['stores']
except Exception:
    _D = {}
def _sl(x): return re.sub(r'[^a-z0-9]+', '-', str(x).lower()).strip('-')
REAL = {}
for _k, _v in _D.items(): REAL[_sl(_k)] = _k; REAL[_sl(_v.get('name', ''))] = _k
def store_id(name): return REAL.get(_sl(name)) or 'svc-' + slug(name)
EMS = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
ERX = [('Dubai', r'dubai|mirdif|jumeirah|deira|business bay|jbr|difc|festival city|mina seyahi|barsha|jaddaf|al seef|umm hurair|mankhool|habtoor|sheikh zayed|ibn battuta|wasl|healthcare city|oasis center'),
       ('Abu Dhabi', r'abu dhabi|yas mall|al marina|al maqta|electra|al ain'), ('Sharjah', r'sharjah'), ('Ajman', r'ajman'),
       ('Umm Al Quwain', r'umm al quwain'), ('Ras Al Khaimah', r'ras al khaimah|al hamra|\brak\b'), ('Fujairah', r'fujairah|al aqah')]
PLAY_RE = re.compile(r'magic planet|fun ?city|fun ?ville|fun works|sparky|kidzania|olioli|\bbounce\b|trampoline|play ?dxb|playnation|ice rink|bowling|arcade|cheeky monkeys|adventure zone|leo ?(&|and) ?loona|toy ?town|kids? ?(zone|play|hq)|little explorers|escape (room|game)|ifly|ski dubai|snow abu dhabi|hub zero|vr park|sky ?zone|jump ?(boxx|street)|clip ?n ?climb|karting|laser ?tag|soft ?play|play ?area|amusement', re.I)
NOT_FAMILY = re.compile(r'\b(bar|pub|lounge|cellar|tavern|nightclub|brews?|beer)\b', re.I)
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:48]
today = datetime.date.today().isoformat()
PHOTOS = json.load(open('scripts/card-photos.json')) if os.path.exists('scripts/card-photos.json') else {}  # offer page -> venue photo (scripts/card-photos.mjs)
out = {'note': 'Bank-card discounts read from each bank\'s own offer pages. The shopper pays with that bank\'s card; the bank\'s terms apply.',
       'banks': {}, 'stores': {}, 'flyers': {}, 'offers': {}}
for path in sorted(glob.glob('scripts/card-offers-*.tsv')):
    key = os.path.basename(path)[12:-4]
    if key not in BANKS: continue
    bank, base, bid = BANKS[key]
    out['banks'][bid] = {'name': bank, 'url': base.rstrip('/').rsplit('/', 0)[0]}
    for line in open(path, encoding='utf-8'):
        if line.startswith('#') or not line.strip(): continue
        p, name, area, end, kind, note, url, head, img = (line.rstrip('\n').split('|') + [''] * 9)[:9]
        if not p.strip().isdigit() or kind not in TITLE or (end and end < today): continue
        if kind in ('fun', 'shop', 'food') and PLAY_RE.search(name): kind = 'play'  # play areas, arcades, trampoline parks, ice rinks
        if kind == 'food' and (NOT_FAMILY.search(name) and not re.search(r'juice', name, re.I)): continue
        hay = name + ' ' + area
        ems = EMS[:] if re.search(r'\buae\b|online', area, re.I) else ([e for e, rx in ERX if re.search(rx, hay, re.I)] or ['Dubai'])
        link = url or (f"{base}/{ENBD_PAGE.get(kind, '')}" if key == 'enbd' else base)
        sid = store_id(name)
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
        im = img or PHOTOS.get(link, {}).get('img', '')
        if im: out['offers'][oid]['img'] = im
for f in out['flyers'].values(): f['count'] = sum(1 for o in out['offers'].values() if out['flyers'].get(o['flyerId']) is f)
# ---- service providers' own offers (no card needed): scripts/svc-offers-*.tsv ----
# Columns: source|provider|kind|emirates|expires|title|now|was|pct|note|url|img|home
def short(note):  # first plain sentence of the page summary, without search-engine filler
    import html as _h; note = _h.unescape(_h.unescape(note))
    parts = [x.strip() for x in re.split(r'(?<=[.!])\s+', note) if x.strip() and not re.search(r'near me|best .* in dubai|book (now|online)|call us', x, re.I)]
    t = parts[0] if parts else ''
    return t if len(t) <= 140 else t[:137].rsplit(' ', 1)[0] + '…'
SCAT = {'money': 'money', 'jewel': 'gold', 'fashacc': 'fash', 'abaya': 'fash', 'motoparts': 'auto', 'autocare': 'auto', 'autoparts': 'auto', 'carwash': 'auto', 'optical': 'eye', 'fun': 'toys', 'play': 'toys', 'clinic': 'health', 'aesthetic': 'beau', 'salon': 'beau', 'vet': 'health'}
soon = (datetime.date.today() + datetime.timedelta(days=14)).isoformat()
nsvc = 0
for path in sorted(glob.glob('scripts/svc-offers-*.tsv')):
    for line in open(path, encoding='utf-8'):
        if line.startswith('#') or not line.strip(): continue
        f = (line.rstrip('\n').split('|') + [''] * 13)[:13]
        src, prov, kind, ems, end, title, now, was, pct, note, url, img, home = [x.strip() for x in f]
        if not title or (end and end < today): continue
        ems = [e for e in ems.split(',') if e in EMS] or ['Dubai']
        num = lambda x: float(x) if re.fullmatch(r'\d+(\.\d+)?', x or '') else None
        n, w = num(now), num(was)
        if w is not None and n is not None and w <= n: w = None
        sid = store_id(prov)
        st = out['stores'].setdefault(sid, {'name': prov, 'type': kind, 'cat': SCAT.get(kind, kind), 'emirates': [], 'branches': [], 'online': home, 'perm': 'not-asked'})
        st['online'] = st.get('online') or home
        if st.get('cardOffer') and kind: st['type'] = kind
        st['emirates'] = sorted(set(st['emirates']) | set(ems), key=EMS.index)
        fid = 'svc-' + src
        out['flyers'].setdefault(fid, {'storeId': sid, 'storeName': prov, 'title': f'{prov} offers', 'sourceUrl': home, 'status': 'published', 'start': today, 'end': '2027-12-31', 'emirates': ems, 'pages': [], 'count': 0})
        oid = f'svc-{src}-{slug(title)}'
        promo = (f"Save AED {w - n:,.0f}" if w else f"{pct}% off" if pct else 'Package price' if n is not None else 'Special offer')
        import html as _h2; title = _h2.unescape(_h2.unescape(title))
        o = {'flyerId': fid, 'storeId': sid, 'title': title[0].upper() + title[1:], 'cat': SCAT.get(kind, kind), 'was': w, 'now': n,
             'promo': promo, 'unit': short(note), 'start': today, 'end': end or soon, 'emirates': ems, 'url': url, 'auto': True, 'svc': kind}
        if img: o['img'] = img
        out['offers'][oid] = o; nsvc += 1; out['flyers'][fid]['count'] += 1
json.dump(out, open('card-offers.json', 'w'), ensure_ascii=False, indent=0)
print(nsvc, 'service provider offers')
by = {}
for o in out['offers'].values():
    if 'card' in o: by[o['card']] = by.get(o['card'], 0) + 1
print(len(out['offers']), 'offers', by)
