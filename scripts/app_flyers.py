"""Works out which flyer files the private Claude app (artifact) should gain and lose, so it keeps only current flyers
and stays under the artifact's file limit (511 files per version).

Usage:
  python3 scripts/app_flyers.py <artifact-listing.txt> [--budget 500]

<artifact-listing.txt> is the artifact's file listing (the Artifact tool's `list` with scope "files", pasted or saved as
text; any line that holds a quoted path such as "flyers/x/p1.jpg" counts). The script writes:
  out/app-flyers-demo.json  the flyers-demo.json to publish to the app: current flyers only, trimmed to the budget
  out/app-files.json        the `files` map for the publish: new pages to add, ended pages set to null (removed),
                            and flyers-demo.json pointing at out/app-flyers-demo.json
Flyers that end soonest are left out first when the budget is short. Nothing is published by this script.
"""
import datetime, json, os, re, sys

def main():
    args = sys.argv[1:]
    if not args: sys.exit(__doc__)
    budget = 500
    if '--budget' in args:
        i = args.index('--budget'); budget = int(args[i + 1]); del args[i:i + 2]
    listing = open(args[0], encoding='utf-8').read()
    have = set(re.findall(r'"([^"\s]+\.[A-Za-z0-9]+)"', listing))
    today = datetime.date.today().isoformat()
    demo = json.load(open('flyers-demo.json'))
    flyers = [f for f in demo['flyers'] if f['end'] >= today and all(os.path.exists(p) for p in f['pages'])]
    other = len([p for p in have if not p.startswith('flyers/')])
    room = budget - other
    keep = []
    for f in sorted(flyers, key=lambda f: f['end'], reverse=True):  # longest-running first
        if len(f['pages']) <= room: keep.append(f); room -= len(f['pages'])
    keep_ids = {f['id'] for f in keep}
    keep = [f for f in flyers if f['id'] in keep_ids]  # back in the site's order
    want = {p for f in keep for p in f['pages']}
    files = {p: p for p in sorted(want - have)}
    files.update({p: None for p in sorted(p for p in have if p.startswith('flyers/') and p not in want)})
    os.makedirs('out', exist_ok=True)
    json.dump(dict(demo, flyers=keep), open('out/app-flyers-demo.json', 'w'), indent=1, ensure_ascii=False)
    files['flyers-demo.json'] = 'out/app-flyers-demo.json'
    json.dump(files, open('out/app-files.json', 'w'), indent=1)
    left_out = [f['id'] for f in flyers if f['id'] not in keep_ids]
    print(f'{len(keep)} flyers kept, {sum(v is not None for v in files.values()) - 1} files to add, '
          f'{sum(v is None for v in files.values())} to remove; app will hold {other + len(want)} files'
          + (f'; left out for space: {", ".join(left_out)}' if left_out else ''))

if __name__ == '__main__': main()
