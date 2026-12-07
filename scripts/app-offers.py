"""Builds app/card-offers.json for the private app: the site's card and service offers, plus refurbished,
Choithrams and eyewear offers from data.json (the app reads these from this file). Run after a refresh."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
c = json.load(open(os.path.join(R, 'card-offers.json'))); d = json.load(open(os.path.join(R, 'data.json')))
# Stores added after the app's own store list was set up (Dec 2026 batches) also get their offers from here.
NEW = {k for k, v in d['stores'].items() if v.get('createdAt', 0) > 1796480000000}
def keep(o): return o.get('refurb') or o.get('fromFlyer') or o.get('storeId') in ('choithrams', 'kibsons') or o.get('cat') == 'eye' or o.get('storeId') in NEW
n = 0
for k, o in d['offers'].items():
    if keep(o) and not o.get('gone'):
        c['offers'][k] = o; n += 1
        f = d['flyers'].get(o.get('flyerId'))
        if f: c['flyers'][o['flyerId']] = f
        s = d['stores'].get(o['storeId'])
        if s and o['storeId'] not in c['stores']: c['stores'][o['storeId']] = {kk: vv for kk, vv in s.items() if kk != 'branches'} | {'branches': []}
# Store pages sometimes send broken characters (a curly inch mark read as 'ƒ?' + U+FFFD); the artifact refuses files with U+FFFD.
out = json.dumps(c, ensure_ascii=False).replace('ƒ?\ufffd', '\\"').replace('\ufffd', '')
open(os.path.join(R, 'app', 'card-offers.json'), 'w').write(out)
print(n, 'extra offers;', len(c['offers']), 'in app/card-offers.json')
