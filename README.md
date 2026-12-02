# Offer Souq: public site

UAE offers from stores' own websites (LuLu, Carrefour, Sharaf DG), refreshed every morning.

- `index.html`: the shopper app (search, flyers, deals, coupons, lists, six languages including Arabic). Lists are saved in each visitor's browser.
- `data.json`: stores, flyers, offers, coupons and the store pages to read (`sources`).
- `scripts/collect.mjs`: the daily refresh. It reads each source through Apify Web Fetch, checks robots.txt, keeps only discounted products, records price drops and ends offers that are no longer listed.
- `.github/workflows/refresh.yml`: runs the refresh daily at 06:17 UAE time. You can also start it from Actions → Refresh offers → Run workflow.

## One-time setup

1. **Turn on Pages:** Settings → Pages → Build and deployment → Source: *Deploy from a branch*, Branch: `main`, folder `/ (root)`. The site appears at `https://<your-user>.github.io/<repo>/`.
2. **Add your Apify token:** in Apify Console → Settings → API & Integrations, copy your API token. In this repo go to Settings → Secrets and variables → Actions → New repository secret. Name it `APIFY_TOKEN` and paste the token there, not in any file or chat.
3. **Run it once:** Actions → Refresh offers → Run workflow. Each refresh costs roughly USD 0.02 in Apify usage, for about 15 page reads.

## Adding a store page

Add an entry under `sources` in `data.json` with the store's own category or offers page. LuLu and Carrefour listing pages and Sharaf DG offer pages are supported. Never add aggregator sites. If a page loads its products with scripts, add `"wait": 8000` to render it in a browser first.
