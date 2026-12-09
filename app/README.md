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
- Store portal (#partner): stores sign up (licence, contact, branches, delivery, payments, permission), upload flyers, and send price sheets (pricesheet.js: CSV upload or paste from Excel, barcode check digits, header synonyms for till exports). In the console, Store uploads → Review turns a price sheet into a flyer draft: offer rows become offers, normal-price rows become shelf offers (`shelf: true`), which compare and the basket use and the deal lists skip. Barcodes are kept on offers; live barcodes form the shared catalogue used to match later sheets.
- Flyers in the app: the app holds its own copies of the flyer pages (`flyers/…` and `flyers-demo.json`), and an artifact version holds at most 511 files. GitHub workflows cannot publish to the artifact, so after the flyers change: list the artifact's files (Artifact tool, `list`, scope `files`) into a text file, run `python3 scripts/app_flyers.py <that file>`, and publish with `files` = `out/app-files.json`. It adds new pages, removes ended ones (`null`) and trims to a 500-file budget, leaving out the flyers that end soonest.
- Launch status: Offer Souq is still being built and has not launched publicly. In any message drafted for stores or other outsiders, describe it as "a free UAE site we are building", not as a live site. Change this line when the owner says the site has gone public.
