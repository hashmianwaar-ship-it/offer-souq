"""Writes data.min.json, the smaller copy of data.json that the public site loads: minified, without the collector's
source list and run log, and without offers that ended more than a day ago (the site hides them anyway).
Run after anything changes data.json (refresh.yml and slim.yml do this)."""
import json, os, datetime
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(R, 'data.json')))
cut = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=4) - datetime.timedelta(days=1)).strftime('%Y-%m-%d')
DROP = ('box', 'auto', 'dropAt')  # createdAt stays: "new since your last visit" needs it
offers = {k: {kk: vv for kk, vv in o.items() if kk not in DROP and vv not in ('', None, [], False)} for k, o in d['offers'].items() if (o.get('end') or '9999') >= cut}
live = {o['flyerId'] for o in offers.values()}
flyers = {k: {kk: vv for kk, vv in f.items() if kk not in ('draft', 'createdAt', 'publishedAt')} for k, f in d['flyers'].items() if f.get('status') == 'published' and ((f.get('end') or '9999') >= cut or k in live)}
out = {'stores': d['stores'], 'flyers': flyers, 'offers': offers, 'coupons': d.get('coupons', {}), 'events': d.get('events', {}), 'meta': {'updated': (d.get('meta') or {}).get('updated')}}
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(R, 'data.min.json'), 'w').write(s)
print(f"data.min.json: {len(s)//1024} KB ({len(offers)} offers, {len(flyers)} flyers)")
