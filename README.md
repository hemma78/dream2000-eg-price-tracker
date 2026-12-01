# Dream 2000 Egypt Price Tracker

> متتبّع أسعار خاص لمنتجات Dream 2000 (مصر) — تنبيه عند نزول السعر 30% أو أكثر.
> Personal price tracker for Dream 2000 Egypt — alerts when a price drops 30% or more.

**Personal, non-profit use only. Public repo — the product list and price history are stored ENCRYPTED (AES-256); only `.enc` files are ever committed. Free tier only — no paid API, hosting or service.**

---

## ما هذا؟ | What is this?

A personal tracker that watches **828 products** on [dream2000.com](https://dream2000.com) (mobiles, TVs, laptops, home appliances, audio, gaming, smart watches, tablets, cameras, personal care, monitors, printers and accessories) and records their actual selling prices.

- **Baseline** = the actual selling price recorded on the first successful pull. Never the site's list / was (`compare_at_price`) price.
- **Alert** = when a product's current price falls **30% or more below its baseline**, an alert is written to `data/alerts-outbox.json.enc` (forwarded to the owner on WhatsApp by Muse).
- **Price range** = only products priced **150 – 80,000 EGP** are tracked. Out of the original 900 collected products, 12 were removed for being below 150 EGP and 82 for being above 40,000 EGP (list kept in the local backup only — not in the repo).
- **2026-12-01 change (owner order):** cap raised 40,000 → 80,000 EGP; 22 products in 40,001–80,000 re-added after live verification (52 out of stock + 8 still above 80,000 skipped); all baselines reset to 2026-12-01 prices. Samsung The Frame 55" TV had no fresh price since Nov 26 — its baseline was updated to the live 49,800 EGP later the same day, during the availability fix. Backup: `backups/rebaseline-80000-2026-12-01/` (local only).

## كيف يعمل؟ | How it works

- **Checker** (`src/check.js`, zero dependencies, Node 18+ stdlib only) fetches each product's selling price from Shopify's public product `.js` endpoint (`{productUrl}.js` → variant `price` in piasters ÷ 100). The `compare_at_price` field is never used as the selling price.
- **Rotating check every 15 minutes** — `node src/check.js --hour <0-23>` checks one batch (~138 products); the virtual hour advances every 15 min, so all 828 products are covered every 6 runs (every 90 minutes). A full check (`node src/check.js`) covers all 828 at once.
- **GitHub Actions** (`.github/workflows/check.yml`) runs the rotating check every 15 minutes (`DRY_RUN=0`), decrypts the committed `.enc` files with the repo secret `PRODUCTS_ENCRYPTION_KEY`, and commits `data/store.json.enc` + `data/alerts-outbox.json.enc` back to the repo. The repo is the store of record for baselines and price history. Plaintext lives only on the local machine and on ephemeral runners — it is never committed.
- **Free tier** — public repo, so GitHub Actions minutes are unlimited. Each hourly run checks ~138 products with a polite 500 ms delay (~2 min/run). No payment method is on file.
- **Polite** — 500 ms delay between requests, 20 s timeout, 3 attempts per product. No scraping of pages, no paid service.

## التشغيل محليًا | Run locally

```bash
node --version            # Node 18+
node src/check.js --dry-run              # show what would be checked, no requests
DRY_RUN=0 node src/check.js --hour 17    # live rotating check for hour 17
DRY_RUN=0 node src/check.js              # live full check (all 828 products)
```

No install step — zero dependencies.

## الملفات | Files

| File | What it is |
|---|---|
| `config/products.json.enc` | The 828 tracked products, encrypted (id, name, productUrl, categoryId). Decrypt locally to change what is tracked — no code changes needed. |
| `data/store.json.enc` | Baselines, current prices and price history, encrypted (store of record). |
| `data/alerts-outbox.json.enc` | Alerts waiting to be forwarded (30%+ drops), encrypted. |
| `src/check.js` | The checker (full + rotating batches, 30% alert rule). |
| `src/scraper.js` | Price fetcher (Shopify `.js` endpoint). |
| `scripts/first-pull.js` | One-off first price pull with a resumable checkpoint. |
| `scripts/apply-filter.js` | Applies the 150–80,000 EGP price filter to a product list. |
| `scripts/encrypt-commit-files.sh` / `scripts/decrypt-commit-files.sh` | Boundary encryption for the committed files (OpenSSL AES-256-CBC + PBKDF2 100k). |
| `.github/workflows/check.yml` | Rotating check every 15 minutes on GitHub Actions. |

Plaintext working copies (`config/products.json`, `data/store.json`, `data/alerts-outbox.json`) live only on the local machine — they are git-ignored and never committed.

## الأقسام | Categories (828 products)

| Category | Count | Category | Count |
|---|---|---|---|
| home-appliances | 145 | cameras | 35 |
| mobiles | 138 | personal-care | 30 |
| tvs | 96 | monitors | 29 |
| audio | 74 | printers | 25 |
| laptops | 66 | accessories | 24 |
| gaming | 63 | other | 22 |
| smart-watches | 60 | tablets | 21 |

---

*Personal project. Prices are the site's own public selling prices, recorded for personal deal-hunting only.*
