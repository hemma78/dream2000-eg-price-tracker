// Dream 2000 price scraper — FREE ONLY, no paid service.
// Uses Shopify's public product .js endpoint:
//   GET {productUrl}.js  -> { variants: [{ price, compare_at_price, available }] }
// `price` is in piasters (EGP x 100) and is the ACTUAL selling price.
// `compare_at_price` is the was/list price — NEVER used as the selling price.
// Selling price = min price among AVAILABLE variants; if none are
// available, min price among all variants (still a real selling price,
// just out of stock right now). Returns null when no price can be found.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

export async function fetchSellingPrice(productUrl, { timeoutMs = 20000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${productUrl}.js`, {
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, Accept: 'application/json' },
    });
    if (!res.ok) return { priceEgp: null, error: `http_${res.status}` };
    const data = await res.json();
    const variants = data?.variants;
    if (!Array.isArray(variants) || variants.length === 0) {
      return { priceEgp: null, error: 'no_variants' };
    }
    const avail = variants.filter((v) => v.available && typeof v.price === 'number');
    const pool = avail.length ? avail : variants.filter((v) => typeof v.price === 'number');
    if (!pool.length) return { priceEgp: null, error: 'no_price' };
    const minCents = Math.min(...pool.map((v) => v.price));
    return { priceEgp: Math.round((minCents / 100) * 100) / 100, error: null };
  } catch (e) {
    return { priceEgp: null, error: e.name === 'AbortError' ? 'timeout' : `fetch_${e.message}` };
  } finally {
    clearTimeout(t);
  }
}
