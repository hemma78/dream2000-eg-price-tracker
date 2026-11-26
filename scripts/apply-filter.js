// Apply the price filter + write baselines for Dream 2000.
// Filter (final, user-corrected): keep only 150–40,000 EGP inclusive.
// Removes from config/products.json anything < 150 or > 40,000 EGP, or
// with no fetched price. Records removals in
// config/products.removed-price-filter-2026-11-26.json.
// Writes data/store.json with a baseline (= first-pull actual selling
// price) for every priced product, in the Amazon tracker store format.
// Usage: node scripts/apply-filter.js
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIN_EGP = 150;
const MAX_EGP = 40000;

const products = JSON.parse(readFileSync(join(root, 'config', 'products.json'), 'utf8')).products;
const byId = new Map(products.map((p) => [p.id, p]));

const prices = new Map();
for (const line of readFileSync(join(root, 'data', 'prices-first-pull.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const r = JSON.parse(line);
  prices.set(r.id, r);
}

const now = new Date().toISOString();
const store = { createdAt: now, products: {}, alerts: [] };
const kept = [];
const removed = [];
let below = 0, above = 0, noPrice = 0;

for (const p of products) {
  const r = prices.get(p.id);
  const entry = {
    id: p.id,
    name: p.name,
    productUrl: p.productUrl,
    categoryId: p.categoryId,
  };
  if (r?.priceEgp == null) {
    removed.push({ ...entry, reason: 'no_price', error: r?.error ?? 'not_fetched' });
    noPrice++;
    continue;
  }
  // Baseline = first-pull actual selling price (never the was/list price).
  store.products[p.id] = {
    ...entry,
    history: [{ at: r.at ?? now, priceEgp: r.priceEgp, source: 'dream2000-js' }],
    baselineEgp: r.priceEgp,
    baselineSetAt: r.at ?? now,
    baselineSetFrom: 'first-pull-actual-selling-price',
    currentEgp: r.priceEgp,
    lastCheckedAt: r.at ?? now,
  };
  if (r.priceEgp < MIN_EGP) {
    removed.push({ ...entry, reason: 'out_of_range', priceEgp: r.priceEgp, bound: `below_min_${MIN_EGP}` });
    below++;
  } else if (r.priceEgp > MAX_EGP) {
    removed.push({ ...entry, reason: 'out_of_range', priceEgp: r.priceEgp, bound: `above_max_${MAX_EGP}` });
    above++;
  } else {
    kept.push(p);
  }
}

// Validate: no duplicate ids/URLs in kept list.
const ids = new Set(), urls = new Set();
for (const p of kept) {
  if (ids.has(p.id) || urls.has(p.productUrl)) throw new Error(`duplicate in kept list: ${p.id}`);
  ids.add(p.id); urls.add(p.productUrl);
}

writeFileSync(join(root, 'data', 'store.json'), JSON.stringify(store, null, 2) + '\n', 'utf8');
writeFileSync(join(root, 'config', 'products.json'), JSON.stringify({ products: kept }, null, 2) + '\n', 'utf8');
writeFileSync(
  join(root, 'config', 'products.removed-price-filter-2026-11-26.json'),
  JSON.stringify({ filter: { minEgp: MIN_EGP, maxEgp: MAX_EGP, inclusive: true }, removedAt: now, removed }, null, 2) + '\n',
  'utf8'
);

const byCat = {};
for (const p of kept) byCat[p.categoryId] = (byCat[p.categoryId] ?? 0) + 1;
console.log(`Original: ${products.length}`);
console.log(`Kept: ${kept.length} (range ${MIN_EGP}–${MAX_EGP} EGP inclusive)`);
console.log(`Removed: ${removed.length} (below ${MIN_EGP}: ${below}, above ${MAX_EGP}: ${above}, no price: ${noPrice})`);
console.log('Kept by category:', JSON.stringify(byCat));
console.log(`Store baselines written: ${Object.keys(store.products).length}`);
