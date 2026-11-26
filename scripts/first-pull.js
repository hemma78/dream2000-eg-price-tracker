// First price pull for Dream 2000 tracker — FREE ONLY, no paid service.
// Fetches the actual selling price for every product in config/products.json
// via Shopify's public product .js endpoint (price is the variant's `price`
// in piasters, NOT compare_at_price which is the was/list price).
// Writes results incrementally to data/prices-first-pull.jsonl (checkpoint,
// safe to re-run: already-fetched ids are skipped).
// Usage: node scripts/first-pull.js
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PRODUCTS_FILE = join(root, 'config', 'products.json');
const CHECKPOINT = join(root, 'data', 'prices-first-pull.jsonl');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const DELAY_MS = 500;          // polite delay between requests
const TIMEOUT_MS = 20000;
const MAX_ATTEMPTS = 3;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, attempt) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, Accept: 'application/json' },
    });
    if (!res.ok) return { error: `http_${res.status}` };
    return { data: await res.json() };
  } catch (e) {
    return { error: e.name === 'AbortError' ? 'timeout' : `fetch_${e.message}` };
  } finally {
    clearTimeout(t);
  }
}

// Selling price (EGP) = min price among AVAILABLE variants (piasters / 100).
// Fallback: min price among all variants if none available (still a real
// selling price, just out of stock right now).
function sellingPriceEgp(productJson) {
  const variants = productJson?.variants;
  if (!Array.isArray(variants) || variants.length === 0) return null;
  const avail = variants.filter((v) => v.available && typeof v.price === 'number');
  const pool = avail.length ? avail : variants.filter((v) => typeof v.price === 'number');
  if (!pool.length) return null;
  const minCents = Math.min(...pool.map((v) => v.price));
  return Math.round((minCents / 100) * 100) / 100;
}

const products = JSON.parse(readFileSync(PRODUCTS_FILE, 'utf8')).products;
const done = new Set();
if (existsSync(CHECKPOINT)) {
  for (const line of readFileSync(CHECKPOINT, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { done.add(JSON.parse(line).id); } catch {}
  }
}
console.log(`Products: ${products.length}, already fetched: ${done.size}`);

let fetched = 0, priced = 0, noPrice = 0, blocked = 0;
for (const p of products) {
  if (done.has(p.id)) continue;
  const url = `${p.productUrl}.js`;
  let result = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const r = await fetchJson(url, attempt);
    if (r.data) {
      const price = sellingPriceEgp(r.data);
      result = price != null
        ? { id: p.id, priceEgp: price, available: r.data.variants.some((v) => v.available) }
        : { id: p.id, error: 'no_variants_or_price' };
      break;
    }
    result = { id: p.id, error: r.error };
    if (r.error === 'http_404') break; // gone from the site, no point retrying
    if (r.error === 'http_429' || r.error === 'http_403') {
      blocked++;
      console.log(`BLOCKED (${r.error}) at ${p.id} — stopping to avoid hammering.`);
      appendFileSync(CHECKPOINT, JSON.stringify({ ...result, at: new Date().toISOString() }) + '\n');
      process.exit(3);
    }
    await sleep(1500 * attempt);
  }
  appendFileSync(CHECKPOINT, JSON.stringify({ ...result, at: new Date().toISOString() }) + '\n');
  done.add(p.id);
  fetched++;
  if (result.priceEgp != null) priced++; else noPrice++;
  if (fetched % 50 === 0) console.log(`... ${done.size}/${products.length} done, priced ${priced}, no-price ${noPrice}`);
  await sleep(DELAY_MS);
}
console.log(`DONE. fetched this run: ${fetched}, priced: ${priced}, no-price: ${noPrice}, total done: ${done.size}/${products.length}`);
