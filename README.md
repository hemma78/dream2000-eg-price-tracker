# Dream 2000 Egypt Price Tracker

> متتبّع أسعار خاص لمنتجات Dream 2000 (مصر) — تنبيه عند نزول السعر 30% أو أكثر.
> Private price tracker for Dream 2000 Egypt — alerts when a price drops 30% or more.

**Private, personal, non-profit use only. Free tier only — no paid API, hosting or service.**

---

## ما هذا؟ | What is this?

A private tracker that watches **806 products** on [dream2000.com](https://dream2000.com) (mobiles, TVs, laptops, home appliances, audio, gaming, smart watches, tablets, cameras, personal care, monitors, printers and accessories) and records their actual selling prices.

- **Baseline** = the actual selling price recorded on the first successful pull. Never the site's list / was (`compare_at_price`) price.
- **Alert** = when a product's current price falls **30% or more below its baseline**, an alert is written to `data/alerts-outbox.json` (forwarded to the owner on WhatsApp by Muse).
- **Price range** = only products priced **150 – 40,000 EGP** are tracked. Out of the original 900 collected products, 12 were removed for being below 150 EGP and 82 for being above 40,000 EGP (see `config/products.removed-price-filter-2026-11-26.json`).

## كيف يعمل؟ | How it works

- **Checker** (`src/check.js`, zero dependencies, Node 18+ stdlib only) fetches each product's selling price from Shopify's public product `.js` endpoint (`{productUrl}.js` → variant `price` in piasters ÷ 100). The `compare_at_price` field is never used as the selling price.
- **Hourly rotating check** — `node src/check.js --hour <0-23>` checks one batch (hour % 6, ~134–135 products), so all 806 products are covered every 6 hours. A full check (`node src/check.js`) covers all 806 at once.
- **GitHub Actions** (`.github/workflows/check.yml`) runs the hourly rotating check every hour (`DRY_RUN=0`) and commits `data/store.json` + `data/alerts-outbox.json` back to the repo. The repo is the store of record for baselines and price history.
- **Free tier** — each hourly run checks ~135 products with a polite 500 ms delay (~2 min/run). 24 runs/day × 30 days ≈ 720 runs/month ≈ 1,440 Actions minutes/month, inside GitHub Free's 2,000 minutes/month for private repos. No payment method is on file, so overage is blocked, never billed.
- **Polite** — 500 ms delay between requests, 20 s timeout, 3 attempts per product. No scraping of pages, no paid service.

## التشغيل محليًا | Run locally

```bash
node --version            # Node 18+
node src/check.js --dry-run              # show what would be checked, no requests
DRY_RUN=0 node src/check.js --hour 17    # live rotating check for hour 17
DRY_RUN=0 node src/check.js              # live full check (all 806 products)
```

No install step — zero dependencies.

## الملفات | Files

| File | What it is |
|---|---|
| `config/products.json` | The 806 tracked products (id, name, productUrl, categoryId). Edit this file to change what is tracked — no code changes needed. |
| `config/products.removed-price-filter-2026-11-26.json` | The 94 products removed by the 150–40,000 EGP filter, with reason + price. |
| `data/store.json` | Baselines, current prices and price history (store of record). |
| `data/alerts-outbox.json` | Alerts waiting to be forwarded (30%+ drops). |
| `src/check.js` | The checker (full + rotating batches, 30% alert rule). |
| `src/scraper.js` | Price fetcher (Shopify `.js` endpoint). |
| `scripts/first-pull.js` | One-off first price pull with a resumable checkpoint. |
| `scripts/apply-filter.js` | Applies the 150–40,000 EGP price filter to a product list. |
| `.github/workflows/check.yml` | Hourly rotating check on GitHub Actions. |

## الأقسام | Categories (806 products)

| Category | Count | Category | Count |
|---|---|---|---|
| home-appliances | 141 | smart-watches | 60 |
| mobiles | 135 | cameras | 35 |
| tvs | 90 | personal-care | 30 |
| audio | 74 | monitors | 28 |
| gaming | 61 | printers | 25 |
| laptops | 60 | accessories | 24 |
| tablets | 21 | other | 22 |

---

*Private project. Prices are the site's own public selling prices, recorded for personal deal-hunting only.*
