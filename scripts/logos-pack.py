"""Packs the app's store logos into app/logos-pack-*.json (data URIs, shrunk to 160 px) so the Claude app stays well
under its 512-file limit. The app reads the packs first and falls back to logos/<id>.png. Run after adding logos."""
import json, os, io, base64
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = json.load(open(os.path.join(R, 'app', 'logos-artifact.json')))
pack, size = {}, 0
for k, v in sorted(A.items()):
    p = os.path.join(R, v['file'])
    if not os.path.exists(p): continue
    if p.endswith('.svg'):
        uri = 'data:image/svg+xml;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
    else:
        im = Image.open(p); im = im.convert('RGBA') if im.mode not in ('RGBA', 'RGB') else im
        im.thumbnail((160, 160), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'PNG', optimize=True)
        if im.mode == 'RGBA' and b.tell() > 14000:  # big photo-like logos: palette PNG keeps alpha and shrinks a lot
            b = io.BytesIO(); im.quantize(256, method=Image.FASTOCTREE).save(b, 'PNG', optimize=True)
        uri = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
    pack[k] = uri; size += len(uri)
keys = sorted(pack); half = len(keys) // 2
for n, part in ((1, keys[:half]), (2, keys[half:])):
    json.dump({k: pack[k] for k in part}, open(os.path.join(R, 'app', f'logos-pack-{n}.json'), 'w'), separators=(',', ':'))
print(len(pack), 'logos,', size // 1024, 'KB')
