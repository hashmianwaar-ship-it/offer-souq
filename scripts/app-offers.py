"""Builds app/card-offers.json for the private app: the site's card and service offers, plus refurbished,
Choithrams and eyewear offers from data.json (the app reads these from this file). Run after a refresh."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
c = json.load(open(os.path.join(R, 'card-offers.json'))); d = json.load(open(os.path.join(R, 'data.json')))
def keep(o): return o.get('refurb') or o.get('storeId') in ('choithrams',) or o.get('cat') == 'eye'
n = 0
for k, o in d['offers'].items():
    if keep(o) and not o.get('gone'):
        c['offers'][k] = o; n += 1
        f = d['flyers'].get(o.get('flyerId'))
        if f: c['flyers'][o['flyerId']] = f
        s = d['stores'].get(o['storeId'])
        if s and o['storeId'] not in c['stores']: c['stores'][o['storeId']] = {kk: vv for kk, vv in s.items() if kk != 'branches'} | {'branches': []}
json.dump(c, open(os.path.join(R, 'app', 'card-offers.json'), 'w'), ensure_ascii=False)
print(n, 'extra offers;', len(c['offers']), 'in app/card-offers.json')
