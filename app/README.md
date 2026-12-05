# Offer Souq app source

- This folder is the source of the private Claude app (artifact slug `685ca7fa-4384-4098-8618-51aa4518cc69`).
- The public site (`/index.html`) is built from it with `python3 scripts/build_site.py`.
- Flyer pages and the flyer list load from the public site (core.js SITE_BASE), so new flyers need no app publish; do not add flyers/ files to the artifact (512-file limit).
- To update the app, publish the changed files from this folder with the artifact tools: `publish_files`, patch mode, served at the same paths.
- The app's logos are PNG only. Their list is `logos-artifact.json`, served at `logos/logos.json`, and the PNGs come from `/logos/<id>.png`.
- Shared data files: `stores-extra.json` is a copy of `scripts/stores-extra.json`; `card-offers.json` is built by `python3 scripts/app-offers.py` (site card/service offers plus refurb, Choithrams and eyewear offers).
