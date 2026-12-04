# Copies scripts/social.json (stores' Instagram / Facebook / TikTok pages) into data.json and stores-extra.json.
import json
S = json.load(open('scripts/social.json'))
BAD = {'appstore', 'apple', 'google'}
for f in ['data.json', 'scripts/stores-extra.json']:
    d = json.load(open(f)); st = d['stores'] if 'stores' in d and isinstance(d.get('stores'), dict) and f == 'data.json' else d
    n = 0
    for k, v in S.items():
        soc = {x: v[x] for x in ('ig', 'fb', 'tt') if v.get(x) and v[x].lower() not in BAD}
        if not soc: continue
        if k in st: st[k]['social'] = soc; n += 1
        elif f != 'data.json': st[k] = {'patch': True, 'social': soc}; n += 1
    json.dump(d, open(f, 'w'), indent=1, ensure_ascii=False)
    print(f, n)
