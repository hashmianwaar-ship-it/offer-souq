"""Readiness scorecard: where the website stands against the bar for starting the app. Prints JSON and writes reports/readiness.json."""
import json, os, glob, datetime, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(R, 'data.json')))
T = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=4)).date()
Ts = T.isoformat()
EMS = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']
st, fl = d['stores'], d['flyers']
def live(o):
    f = fl.get(o['flyerId'])
    return f and f.get('status') == 'published' and not o.get('gone') and o['start'] <= Ts <= o['end'] and st.get(o['storeId']) and not st[o['storeId']].get('hidden')
lo = [o for o in d['offers'].values() if live(o)]
groc = {k for k, v in st.items() if v.get('type') in ('hyper', 'super')}
# coverage: grocery chains with live item prices, per emirate (store emirate list or branches)
prices = json.load(open(os.path.join(R, 'prices.json'))).get('items', {})
chains = {o['storeId'] for o in lo if o['storeId'] in groc} | {v['storeId'] for v in prices.values() if v['storeId'] in groc and v.get('list')}
def in_em(sid, e):
    s = st[sid]; return e in (s.get('emirates') or []) or any(b.get('emirate') == e for b in s.get('branches', []))
# A chain counts in an emirate where its prices apply there: an offer's own emirates (a branch flyer covers only its
# branch's emirates), else the chain's emirates or branches for store-wide prices (website shelves and prices.json).
shelf = {v['storeId'] for v in prices.values() if v['storeId'] in groc and v.get('list')}
def applies(sid, e):
    if sid in shelf and in_em(sid, e): return True
    return any((e in o['emirates']) if o.get('emirates') else in_em(sid, e) for o in lo if o['storeId'] == sid)
cov = {e: sorted(st[s]['name'] for s in chains if applies(s, e)) for e in EMS}
# freshness: share of live auto offers whose list was checked within 2 days
auto = [o for o in lo if fl[o['flyerId']].get('auto')]
fresh = sum(1 for o in auto if fl[o['flyerId']].get('seen') and (T - datetime.date.fromisoformat(fl[o['flyerId']]['seen'])).days <= 2)
# accuracy: latest weekly report
reps = sorted(glob.glob(os.path.join(R, 'reports', 'accuracy-*.json')))
acc = json.load(open(reps[-1])) if reps else None
# Arabic store names
ar = json.load(open(os.path.join(R, 'app', 'store-names-ar.json')))
out = {'date': Ts, 'liveOffers': len(lo),
  'coverage': {e: len(v) for e, v in cov.items()}, 'coverageTarget': 15, 'coverageChains': cov,
  'freshPct': round(100 * fresh / max(1, len(auto)), 1), 'freshTarget': 100,
  'accuracy': acc and {'date': acc['date'], 'checked': acc['checked'], 'wrong': acc['wrong'], 'rate': acc['rate']}, 'accuracyTarget': '< 3 per 100',
  'arabicStores': f"{sum(1 for k in st if k in ar)} of {len(st)}",
  'speed': '2.9 s to first offers on a simulated 4G phone (8 Dec)', 'speedTarget': '3 s'}
os.makedirs(os.path.join(R, 'reports'), exist_ok=True)
json.dump(out, open(os.path.join(R, 'reports', 'readiness.json'), 'w'), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in out.items() if k != 'coverageChains'}, ensure_ascii=False, indent=1))
