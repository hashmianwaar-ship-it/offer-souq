# Offer Souq data feeds

These are the data files the website reads today, and that the app will read later. They are plain JSON files in this
repository, so the public site serves them at `https://<site>/<path>`. They are refreshed automatically by the GitHub workflows
named below. All prices are in AED, and dates are in `YYYY-MM-DD` format, Dubai time.

A shared rule for every feed: an offer is **live** when its `start` ≤ today ≤ its `end`, its flyer has `status: "published"`,
and its store is not `hidden`. An automatically collected list (`auto: true`) is shown only if its `seen` date is within the last
2 days.

## Main feeds

| File | What it holds | Updated by | How often |
|---|---|---|---|
| `data.min.json` | Stores, offers, flyers, coupons and events (the slim copy the site loads) | `refresh.yml`, `slim.yml` | Daily at 06:17, plus after any change |
| `data.json` | The full working copy, with the collector's source list and run log. Apps should use `data.min.json` | `refresh.yml` | Daily |
| `prices.json` | Everyday shelf prices (items not on offer) per collected list | `refresh.yml` | Daily |
| `card-offers.json` | Bank-card discounts and service offers, such as car care, salons and exchange houses | `refresh.yml`, `svc.yml` | Daily |
| `gold.json` | Dubai gold rates per gram, with history | `rates.yml` | 3 times a day |
| `fx.json` | Exchange rates from AED, with history | `rates.yml` | 3 times a day |
| `flyers-demo.json` | Current flyers taken from stores' own sites (page images in `flyers/<id>/`) | `flyers.yml` | Daily at 08:41 |
| `scripts/stores-extra.json` (copied to `app/stores-extra.json`) | Branch locations for stores | Scout and `branches.yml` | When stores change |
| `app/store-names-ar.json` | Arabic store names by store id | By hand | When stores change |
| `app/auto.json`, `app/style.json`, `app/gold-shops.json`, `app/money.json` | Finder places: car care, fashion and abayas, jewellers, exchange houses | Scripts in `scripts/` | When re-mapped |
| `app/dsf.json` | Dubai Shopping Festival dates, highlights and store pages | By hand and the scout | Each season |
| `reports/readiness.json` | Readiness scorecard: coverage, freshness, accuracy, Arabic, speed | `refresh.yml` | Daily |
| `reports/accuracy-<date>.json` | Weekly price check of 100 random offers against stores' own pages | `accuracy.yml` | Mondays at 07:23 |

## `data.min.json`

```
{ "stores":  { "<storeId>": Store },
  "flyers":  { "<flyerId>": Flyer },
  "offers":  { "<offerId>": Offer },
  "coupons": { … }, "events": { … },
  "meta":    { "updated": <ms> } }
```

**Store:** `name`, `type` (hyper, super, pharmacy, electronics, fashion and so on), `cat`, `emirates` [list], `online` (website),
`branches` [{`name`, `emirate`, `area`, `lat`, `lng`, `phone`}], `channels` (social links), `locator`, `notes`, `perm`.

**Flyer** (one per collected list or printed flyer): `storeId`, `storeName`, `title`, `sourceUrl`, `start`, `end`,
`emirates`, `status`, `count`, `auto` (collected automatically), `seen` (the day the source was last read), `fromFlyer` (items
read from flyer pictures), `campaign`, `featured`.

**Offer:** `flyerId`, `storeId`, `title`, `brand`, `cat`, `now` (price), `was` (old price or absent), `promo` (e.g. "34% OFF"),
`unit`, `start`, `end`, `emirates`, `url` (the product on the store's own site), `img`, `createdAt` (ms), and these optional
fields: `deal` (`bulk`, `expiry`), `bb` (buy-X-get-Y text), `per` (unit price text), `refurb`, `fromFlyer` with `page` (path of
the flyer page image).

Category keys: `groc fresh bev house beau baby health elec mobile appl home fash kids sports pets stat eye auto gold money`.

## `prices.json`

`{ "updated": <ms>, "items": { "<sourceId>": { "storeId", "seen": "YYYY-MM-DD", "list": [ { "t": title, "now": price,
"unit": "1 kg", "url" } ] } } }`. Only items that are **not** discounted are included, so offers and shelf prices never double
count.

## `gold.json` and `fx.json`

- `gold.json`: `rates` holds `k24`, `k22`, `k21`, `k18` and `k14` in AED per gram. It also has `date`, `updated`, `source`, `sourceUrl`, and
  `history` [{`date`, `k24`, `k22`, …}] with one point a day, 730 kept.
- `fx.json`: `base` is `AED`. `rates` gives units of each currency per 1 AED, e.g. `PKR: 75.22`. It also has `asOf`, `source`
  ("Rates by Exchange Rate API", attribution required) and `history`.

## `card-offers.json`

`banks` {`<bankId>`: {`name`, `site`}}, `stores` (service businesses not in `data.json`), `flyers`, `offers`, all in the same
shapes as `data.min.json`. Offers have extra fields: `bank`, `card` (which cards qualify), `kind` (service type), `terms`.

## Finder files (`app/*.json` with `cols`/`places`)

`{ "updated", "cols": ["name","kind","emirate","lat","lng","phone","web","store"], "places": [[…], …] }`. Each place is an
array in `cols` order, which keeps the files small. `store` links to a store id where one exists.

## Rules for anyone using these feeds

- Show the store name and a link to the store's own page with every offer. The data comes from stores' public websites and
  flyers.
- Respect `end` dates, and the 2-day freshness rule for `auto` lists.
- Exchange rates need the "Rates by Exchange Rate API" credit.
- Gold rates come from Dubai City of Gold's public rate, so name the source.
