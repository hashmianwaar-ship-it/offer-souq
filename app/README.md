# Offer Souq app source

- This folder is the source of the private Claude app (artifact slug `685ca7fa-4384-4098-8618-51aa4518cc69`).
- The public site (`/index.html`) is built from it with `python3 scripts/build_site.py`.
- Category photos ship in the app as kinds-pack-1.json and kinds-pack-2.json (data URIs) instead of img/kinds/*.jpg, to stay under the 512-file limit; rebuild them if photos change. Remote images and fetches to other sites are blocked in the app.
- To update the app, publish the changed files from this folder with the artifact tools: `publish_files`, patch mode, served at the same paths.
- The app's logos are PNG only. Their list is `logos-artifact.json`, served at `logos/logos.json`, and the PNGs come from `/logos/<id>.png`.
- Shared data files: `stores-extra.json` is a copy of `scripts/stores-extra.json`; `card-offers.json` is built by `python3 scripts/app-offers.py` (site card/service offers plus refurb, Choithrams and eyewear offers).

- Store logos ship in the app as logos-pack-1.json and logos-pack-2.json (data URIs, 160 px), built by `python3 scripts/logos-pack.py` from app/logos-artifact.json. After adding logos: update logos-artifact.json, run the script and publish the two packs plus logos/logos.json. Individual logo PNGs are not published to the app any more.
- Everyday shelf prices: `prices.json` (repo root, copied to app/prices.json by the daily refresh) holds normal-price grocery items; compare and best basket use it with the deals.
- Public-site analytics: set `ANALYTICS_CODE` in app/analytics.js to the GoatCounter code. Off until then.
