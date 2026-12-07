import { writeFileSync } from "node:fs";
import { parseSize } from "../src/lib/crawl-parse.ts";

type Shop = {
  slug: string;
  name: string;
  website: string;
  catalog: string;
  ships: string;
};

type Offer = {
  shop: Shop;
  slug: string;
  product: string;
  category: string;
  size: string;
  price: number;
  url: string;
};

const shops: Shop[] = [
  { slug: "pepti2", name: "Pepti2", website: "https://pepti2.co", catalog: "https://pepti2.co/productos", ships: "Colombia" },
  { slug: "nord-peptide", name: "Nord Peptide", website: "https://www.nord-peptide.com", catalog: "https://www.nord-peptide.com/", ships: "Bogotá" },
  { slug: "poly-biotech", name: "Poly Biotech", website: "https://www.polybiotech.co", catalog: "https://www.polybiotech.co/collections/all", ships: "Colombia" },
  { slug: "kailab", name: "Kailab", website: "https://kailab.com.co", catalog: "https://kailab.com.co/tienda", ships: "Colombia" },
  { slug: "vero-peptides", name: "Vero Peptides", website: "https://veropeptides.co", catalog: "https://veropeptides.co/tienda", ships: "Bogotá" },
  { slug: "peptibox", name: "Peptibox", website: "https://peptibox.co", catalog: "https://peptibox.co/", ships: "Bogotá" },
  { slug: "peptigene", name: "Peptigene", website: "https://tienda.peptigene.co", catalog: "https://tienda.peptigene.co/", ships: "Medellín" },
  { slug: "biopeptides-lab", name: "BioPeptides Lab", website: "https://biopeptideslab.co", catalog: "https://biopeptideslab.co/", ships: "Medellín" },
  { slug: "luma-peptides", name: "Luma Peptides", website: "https://lumapeptides.co", catalog: "https://lumapeptides.co/", ships: "Colombia" },
  { slug: "peptilab", name: "Peptilab", website: "https://peptilab.co", catalog: "https://peptilab.co/", ships: "Colombia" },
  { slug: "peptilife", name: "Peptilife", website: "https://peptilife.co", catalog: "https://peptilife.co/", ships: "Colombia" },
  { slug: "bogota-peptides", name: "Bogotá Peptides", website: "https://bogotapeptides.com", catalog: "https://bogotapeptides.com/shop/", ships: "Bogotá" },
];

const aliases: Record<string, { slug: string; name: string; category: string }> = {
  bpc157: { slug: "bpc-157", name: "BPC-157", category: "Recovery" },
  "bpc-157": { slug: "bpc-157", name: "BPC-157", category: "Recovery" },
  tb500: { slug: "tb-500", name: "TB-500", category: "Recovery" },
  "tb-500": { slug: "tb-500", name: "TB-500", category: "Recovery" },
  semaglutida: { slug: "semaglutide", name: "Semaglutide", category: "Metabolic" },
  semaglutide: { slug: "semaglutide", name: "Semaglutide", category: "Metabolic" },
  tirzepatida: { slug: "tirzepatide", name: "Tirzepatide", category: "Metabolic" },
  tirzepatide: { slug: "tirzepatide", name: "Tirzepatide", category: "Metabolic" },
  retatrutida: { slug: "retatrutide", name: "Retatrutide", category: "Metabolic" },
  retatrutide: { slug: "retatrutide", name: "Retatrutide", category: "Metabolic" },
  ipamorelina: { slug: "ipamorelin", name: "Ipamorelin", category: "Growth" },
  ipamorelin: { slug: "ipamorelin", name: "Ipamorelin", category: "Growth" },
  tesamorelina: { slug: "tesamorelin", name: "Tesamorelin", category: "Growth" },
  tesamorelin: { slug: "tesamorelin", name: "Tesamorelin", category: "Growth" },
  tesa: { slug: "tesamorelin", name: "Tesamorelin", category: "Growth" },
  sermorelin: { slug: "sermorelin", name: "Sermorelin", category: "Growth" },
  "pt-141": { slug: "pt-141", name: "PT-141", category: "Research" },
  pt141: { slug: "pt-141", name: "PT-141", category: "Research" },
  "aod-9604": { slug: "aod-9604", name: "AOD-9604", category: "Metabolic" },
  aod9604: { slug: "aod-9604", name: "AOD-9604", category: "Metabolic" },
  "ghk-cu": { slug: "ghk-cu", name: "GHK-Cu", category: "Cosmetic" },
  ghkcu: { slug: "ghk-cu", name: "GHK-Cu", category: "Cosmetic" },
  semax: { slug: "semax", name: "Semax", category: "Research" },
  nad: { slug: "nad", name: "NAD+", category: "Research" },
  "cjc-1295": { slug: "cjc-1295", name: "CJC-1295", category: "Growth" },
  cjc1295: { slug: "cjc-1295", name: "CJC-1295", category: "Growth" },
  epitalon: { slug: "epithalon", name: "Epithalon", category: "Research" },
  epithalon: { slug: "epithalon", name: "Epithalon", category: "Research" },
  motsc: { slug: "mots-c", name: "MOTS-c", category: "Research" },
  "mots-c": { slug: "mots-c", name: "MOTS-c", category: "Research" },
  glow: { slug: "glow", name: "Glow", category: "Cosmetic" },
  klow: { slug: "klow", name: "Klow", category: "Recovery" },
  kglow: { slug: "klow", name: "Klow", category: "Recovery" },
  dsip: { slug: "dsip", name: "DSIP", category: "Research" },
  selank: { slug: "selank", name: "Selank", category: "Research" },
  kpv: { slug: "kpv", name: "KPV", category: "Research" },
  pinealon: { slug: "pinealon", name: "Pinealon", category: "Research" },
  kisspeptin: { slug: "kisspeptin", name: "Kisspeptin", category: "Research" },
  glutathione: { slug: "glutathione", name: "Glutathione", category: "Research" },
  "ss-31": { slug: "ss-31", name: "SS-31", category: "Research" },
  ss31: { slug: "ss-31", name: "SS-31", category: "Research" },
  "ll-37": { slug: "ll-37", name: "LL-37", category: "Research" },
  ll37: { slug: "ll-37", name: "LL-37", category: "Research" },
  "ta-1": { slug: "ta-1", name: "TA-1", category: "Research" },
  ta1: { slug: "ta-1", name: "TA-1", category: "Research" },
  wolverine: { slug: "wolverine", name: "Wolverine", category: "Recovery" },
  cagri: { slug: "cagrilintide", name: "Cagrilintide", category: "Metabolic" },
  cagrilintide: { slug: "cagrilintide", name: "Cagrilintide", category: "Metabolic" },
  igf1lr3: { slug: "igf-1-lr3", name: "IGF-1 LR3", category: "Growth" },
  "igf-1-lr3": { slug: "igf-1-lr3", name: "IGF-1 LR3", category: "Growth" },
};

const skipped = /agua|bacterio|toallita|jeringa|syringe|alcohol|bacwater|bac-water|bacteriostatic/i;

function sqlText(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function lookup(name: string): { slug: string; name: string; category: string } | null {
  const key = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+]+/g, "");
  const dashed = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+]+/g, "-").replace(/^-|-$/g, "");
  return aliases[key] ?? aliases[dashed] ?? aliases[key.replace(/\+/g, "")] ?? null;
}

function canonical(name: string): { slug: string; name: string; category: string } | null {
  const direct = lookup(name);
  if (direct) return direct;
  const tokens = name.replace(/[·|].*$/, "").trim().split(/[\s-]+/).filter(Boolean);
  const first = tokens[0] ?? "";
  const second = tokens[1] ?? "";
  return lookup(first) ?? lookup(`${first}-${second}`) ?? lookup(`${first} ${second}`);
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
    headers: { "user-agent": "ComparaPeptidosCatalog/1.0", accept: "text/html,application/json" },
  });
  if (!response.ok) throw new Error(`${response.status}`);
  return await response.text();
}

function offersFromShopify(body: string, shop: Shop): Offer[] {
  let parsed: { products?: { title?: string; handle?: string; variants?: { price?: string; available?: boolean; title?: string }[] }[] };
  try {
    parsed = JSON.parse(body) as typeof parsed;
  } catch {
    return [];
  }
  if (!parsed.products) return [];
  const offers: Offer[] = [];
  for (const product of parsed.products) {
    const title = product.title?.trim() ?? "";
    const known = canonical(title.split(/\s+/)[0] ?? title);
    if (!known || skipped.test(title)) continue;
    const variant = product.variants?.[0];
    const amount = Number(variant?.price ?? "");
    if (!(amount >= 1000 && amount < 20_000_000)) continue;
    const size = parseSize(`${title} ${variant?.title ?? ""}`);
    if (!size) continue;
    const path = product.handle ? `${shop.website}/products/${product.handle}` : shop.catalog;
    offers.push({ shop, slug: known.slug, product: known.name, category: known.category, size: size.label, price: Math.round(amount), url: path });
  }
  return offers;
}

function decode(html: string): string {
  return html
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num: string) => String.fromCodePoint(Number(num)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"');
}

function sizeLabel(amount: string): string | null {
  const mg = Number(amount);
  if (!Number.isFinite(mg) || mg <= 0 || mg > 5000) return null;
  return `${Number.isInteger(mg) ? String(mg) : String(mg)}mg`;
}

function sizeFromPath(pathname: string): string | null {
  const match = /-(\d+(?:\.\d+)?)mg\b/i.exec(pathname) ?? /-(\d+(?:\.\d+)?)-mg\b/i.exec(pathname);
  return match?.[1] ? sizeLabel(match[1]) : null;
}

function sizesIn(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/(\d+(?:\.\d+)?)\s*mg\b/gi)) {
    const label = match[1] ? sizeLabel(match[1]) : null;
    if (label && !found.includes(label)) found.push(label);
  }
  return found;
}

function firstPeso(chunk: string): number | null {
  const decoded = decode(chunk).replace(/<[^>]+>/g, " ");
  const patterns = [/\$\s*(\d{1,3}(?:\.\d{3})+)/g, /\$\s*(\d{1,3}(?:,\d{3})+)(?:\.\d{2})?/g];
  for (const pattern of patterns) {
    for (const match of decoded.matchAll(pattern)) {
      const after = decoded.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 8);
      if (/^\s*\/\s*mg/i.test(after)) continue;
      const amount = Number((match[1] ?? "").replace(/[.,]/g, ""));
      if (amount >= 1000 && amount < 20_000_000) return amount;
    }
  }
  const data = /data-cop=["'](\d{4,8})["']/i.exec(decoded);
  return data?.[1] ? Number(data[1]) : null;
}

function sizePricePairs(html: string): { size: string; price: number }[] {
  const meta = /<meta name="description" content="([^"]+)"/i.exec(html)?.[1] ?? "";
  const pairs: { size: string; price: number }[] = [];
  for (const match of meta.matchAll(/(\d+(?:\.\d+)?)\s*mg\s+a\s+\$\s*(\d{1,3}(?:\.\d{3})+)/gi)) {
    const size = match[1] ? sizeLabel(match[1]) : null;
    const price = Number((match[2] ?? "").replace(/\./g, ""));
    if (!size || price < 1000 || pairs.some((pair) => pair.size === size)) continue;
    pairs.push({ size, price });
  }
  return pairs;
}

function sameHost(url: URL, shop: Shop): boolean {
  return url.host.replace(/^www\./, "") === new URL(shop.website).host.replace(/^www\./, "");
}

function offer(shop: Shop, known: { slug: string; name: string; category: string }, size: string, price: number, url: string): Offer {
  return { shop, slug: known.slug, product: known.name, category: known.category, size, price, url };
}

function offersFromJsonLd(html: string, shop: Shop): Offer[] {
  const offers: Offer[] = [];
  for (const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try {
      data = JSON.parse(match[1] ?? "");
    } catch {
      continue;
    }
    const visit = (value: unknown): void => {
      if (!value || typeof value !== "object") return;
      if (Array.isArray(value)) {
        for (const item of value) visit(item);
        return;
      }
      const record = value as Record<string, unknown>;
      if (record["@type"] === "Product" && typeof record.name === "string" && !skipped.test(record.name)) {
        const known = canonical(record.name);
        const description = typeof record.description === "string" ? record.description : "";
        const url = typeof record.url === "string" && record.url.startsWith("https://") ? record.url : shop.catalog;
        const rawOffers = Array.isArray(record.offers) ? record.offers : record.offers ? [record.offers] : [];
        for (const raw of rawOffers) {
          if (!raw || typeof raw !== "object") continue;
          const item = raw as Record<string, unknown>;
          if (item.priceCurrency && item.priceCurrency !== "COP") continue;
          if (typeof item.availability === "string" && /OutOfStock/i.test(item.availability)) continue;
          const price = Number(item.price);
          const named = typeof item.name === "string" ? item.name : description;
          const size = sizesIn(named)[0] ?? null;
          if (!known || !size || !(price >= 1000 && price < 20_000_000)) continue;
          offers.push(offer(shop, known, size, price, url));
        }
      }
      for (const child of Object.values(record)) visit(child);
    };
    visit(data);
  }
  return offers;
}

function offersFromArticles(html: string, shop: Shop): Offer[] {
  const offers: Offer[] = [];
  for (const match of html.matchAll(/<article class="product-card"[\s\S]*?<\/article>/gi)) {
    const body = match[0];
    const name = /<h3 class="product-name">([^<]+)/i.exec(body)?.[1]?.trim() ?? "";
    const known = canonical(name);
    const dose = /<p class="product-dose"[^>]*>([^<]+)/i.exec(body)?.[1] ?? "";
    const size = sizesIn(`${name} ${dose}`)[0] ?? null;
    const price = Number(/data-cop="(\d+)"/i.exec(body)?.[1] ?? "");
    const code = /data-code="([^"]+)"/i.exec(body)?.[1];
    if (!known || skipped.test(name) || !size || !(price >= 1000 && price < 20_000_000)) continue;
    const url = code ? `${shop.website}/#${code}` : shop.catalog;
    offers.push(offer(shop, known, size, price, url));
  }
  return offers;
}

function productWindows(html: string, shop: Shop): { path: string; url: string; html: string }[] {
  const decoded = decode(html);
  const hits: { path: string; url: string; index: number }[] = [];
  for (const match of decoded.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)) {
    let absolute: URL;
    try {
      absolute = new URL(match[1] ?? "", shop.catalog);
    } catch {
      continue;
    }
    if (absolute.protocol !== "https:" || !sameHost(absolute, shop)) continue;
    if (!/\/(producto|productos|tienda|peptidos|catalogo|products)\//i.test(absolute.pathname)) continue;
    if (skipped.test(absolute.pathname)) continue;
    hits.push({ path: absolute.pathname, url: absolute.href.split("#")[0] ?? absolute.href, index: match.index ?? 0 });
  }
  const windows = new Map<string, { path: string; url: string; html: string }>();
  for (let index = 0; index < hits.length; index += 1) {
    const hit = hits[index];
    if (!hit) continue;
    const next = hits[index + 1]?.index ?? hit.index + 2200;
    const slice = decoded.slice(hit.index, Math.min(next, hit.index + 2200));
    const current = windows.get(hit.path);
    if (!current || (firstPeso(current.html) == null && firstPeso(slice) != null)) windows.set(hit.path, { path: hit.path, url: hit.url, html: slice });
  }
  return [...windows.values()];
}

function labelFrom(slice: string, path: string): string {
  const heading = /<h[1-3][^>]*>([^<]{2,80})/i.exec(slice)?.[1]?.trim();
  if (heading) return decode(heading);
  const slug = (path.split("/").filter(Boolean).pop() ?? "").replace(/-\d+(?:\.\d+)?-?mg$/i, "");
  if (canonical(slug)) return slug;
  const anchorText = /^<a\b[^>]*>([\s\S]*?)<\/a>/i.exec(slice)?.[1] ?? "";
  const plain = decode(anchorText).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return plain || slug.replace(/-/g, " ");
}

async function offersFromLinks(html: string, shop: Shop): Promise<Offer[]> {
  const offers: Offer[] = [];
  let extraPages = 0;
  for (const window of productWindows(html, shop)) {
    const label = labelFrom(window.html, window.path);
    const known = canonical(label) ?? canonical(window.path.split("/").filter(Boolean).pop() ?? "");
    if (!known || skipped.test(known.name) || skipped.test(window.path)) continue;
    const urlSize = sizeFromPath(window.path);
    const textSizes = sizesIn(window.html.replace(/<[^>]+>/g, " "));
    const pairs = sizePricePairs(window.html);
    if (!urlSize && textSizes.length > 1 && extraPages < 6) {
      extraPages += 1;
      try {
        const pagePairs = sizePricePairs(await fetchText(window.url));
        for (const pair of pagePairs) offers.push(offer(shop, known, pair.size, pair.price, window.url));
        if (pagePairs.length > 0) continue;
      } catch {
        // Keep the card price only when the page states one size.
      }
    }
    if (pairs.length > 1) {
      for (const pair of pairs) offers.push(offer(shop, known, pair.size, pair.price, window.url));
      continue;
    }
    const size = urlSize ?? (textSizes.length === 1 ? textSizes[0] : null);
    const price = firstPeso(window.html);
    if (!size || !price) continue;
    offers.push(offer(shop, known, size, price, window.url));
  }
  return offers;
}

function offersFromVariantJson(html: string, shop: Shop): Offer[] {
  const offers: Offer[] = [];
  for (const match of html.matchAll(/"name":"([^"\\]+)"[^{]{0,500}"variants":\[(.*?)\]/g)) {
    const known = canonical(match[1] ?? "");
    if (!known || skipped.test(match[1] ?? "")) continue;
    for (const variant of (match[2] ?? "").matchAll(/"slug":"([^"]+)","dose":"(\d+(?:\.\d+)?)mg","price":(\d+),"stock":(\d+)/g)) {
      const size = sizeLabel(variant[2] ?? "");
      const price = Number(variant[3] ?? "");
      const stock = Number(variant[4] ?? "");
      if (!size || stock <= 0 || !(price >= 1000 && price < 20_000_000)) continue;
      const path = variant[1] ?? "";
      offers.push(offer(shop, known, size, price, `${new URL(shop.website).origin}/tienda/${path}`));
    }
  }
  return offers;
}

async function offersFromHtml(html: string, shop: Shop): Promise<Offer[]> {
  const found = new Map<string, Offer>();
  const add = (item: Offer) => {
    const key = `${item.slug}|${item.size}`;
    if (!found.has(key)) found.set(key, item);
  };
  if (html.includes('class="product-card"')) {
    for (const item of offersFromArticles(html, shop)) add(item);
  }
  if (!html.includes('class="ks-card"')) {
    for (const item of offersFromJsonLd(html, shop)) add(item);
  }
  for (const item of offersFromVariantJson(html, shop)) add(item);
  for (const item of await offersFromLinks(html, shop)) add(item);
  return [...found.values()];
}

function namedPeptides(text: string): Set<string> {
  const found = new Set<string>();
  const tokens = text.toLowerCase().split(/[^a-z0-9+]+/).filter(Boolean);
  for (let index = 0; index < tokens.length; index += 1) {
    const known = canonical(`${tokens[index]}-${tokens[index + 1] ?? ""}`) ?? canonical(tokens[index] ?? "");
    if (known) found.add(known.slug);
  }
  return found;
}

function offersFromWoo(body: string, shop: Shop): Offer[] {
  let rows: unknown;
  try {
    rows = JSON.parse(body);
  } catch {
    return [];
  }
  if (!Array.isArray(rows)) return [];
  const offers: Offer[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const product = row as { name?: string; permalink?: string; prices?: { price?: string; currency_code?: string; currency_minor_unit?: number } };
    const name = product.name?.trim() ?? "";
    const known = canonical(name);
    const peptides = namedPeptides(`${name} ${product.permalink ?? ""}`);
    const blend = peptides.size > 1 && !["glow", "klow", "wolverine"].includes(known?.slug ?? "");
    if (!known || skipped.test(name) || blend) continue;
    const prices = product.prices;
    if (!prices || (prices.currency_code && prices.currency_code !== "COP")) continue;
    const minor = prices.currency_minor_unit ?? 0;
    const raw = Number(prices.price ?? "");
    const amount = minor > 0 ? raw / 10 ** minor : raw;
    if (!(amount >= 1000 && amount < 20_000_000)) continue;
    const namedSizes = sizesIn(name);
    const path = product.permalink ? new URL(product.permalink, shop.website).pathname : "";
    const pathSizes = sizesIn(path.replace(/-/g, " "));
    const uniqueSizes = [...new Set([...namedSizes, ...pathSizes])];
    const size = namedSizes.length === 1 ? namedSizes[0] : pathSizes.length === 1 ? pathSizes[0] : null;
    if (!size || (peptides.size > 1 && uniqueSizes.length !== 1)) continue;
    const url = product.permalink?.startsWith("https://") ? product.permalink : shop.catalog;
    offers.push(offer(shop, known, size, Math.round(amount), url));
  }
  return offers;
}

async function collect(shop: Shop): Promise<{ offers: Offer[]; note: string }> {
  const origin = new URL(shop.website).origin;
  try {
    const json = await fetchText(`${origin}/products.json?limit=250`);
    const shopify = offersFromShopify(json, shop);
    if (shopify.length > 0) return { offers: shopify, note: `${shopify.length} from products.json` };
  } catch {
    // The shop does not publish a Shopify catalog.
  }
  try {
    const json = await fetchText(`${origin}/wp-json/wc/store/v1/products?per_page=100`);
    const woo = offersFromWoo(json, shop);
    if (woo.length > 0) return { offers: woo, note: `${woo.length} from the shop catalog` };
  } catch {
    // The shop does not publish a WooCommerce catalog.
  }
  const page = await fetchText(shop.catalog);
  const offers = await offersFromHtml(page, shop);
  return { offers, note: offers.length > 0 ? `${offers.length} from the catalog page` : "no public peso prices on the catalog page" };
}

const found: Offer[] = [];
const notes: string[] = [];
for (const shop of shops) {
  try {
    const result = await collect(shop);
    found.push(...result.offers);
    notes.push(`${shop.name}: ${result.note}`);
  } catch (error) {
    notes.push(`${shop.name}: could not read the page (${error instanceof Error ? error.message : "error"})`);
  }
}

const unique = new Map<string, Offer>();
for (const offer of found) unique.set(`${offer.shop.slug}|${offer.slug}|${offer.size}`, offer);
const offers = [...unique.values()];
const products = new Map<string, Offer>();
for (const offer of offers) products.set(offer.slug, offer);
const vendors = new Map<string, Shop>();
for (const offer of offers) vendors.set(offer.shop.slug, offer.shop);

const lines = [
  "-- Collected from public catalog pages. Prices are Colombian pesos.",
  "-- Does not delete products. Hides the example.com sample shops from the public catalog.",
  "-- Certificates are not included: these pages did not publish a lab, batch, date, purity, and https PDF together.",
  ...notes.map((note) => `-- ${note}`),
  "begin;",
  "",
  "update public.vendors",
  "set is_active = false",
  "where website like 'https://example.com/%';",
  "",
];

for (const shop of vendors.values()) {
  lines.push(
    `insert into public.vendors (slug, name, website, ships_from, description, catalog_url, is_active, listed_at)`,
    `values (${sqlText(shop.slug)}, ${sqlText(shop.name)}, ${sqlText(shop.website)}, ${sqlText(shop.ships)}, 'Research peptides shipped in Colombia.', ${sqlText(shop.catalog)}, true, now())`,
    `on conflict (slug) do update set name = excluded.name, website = excluded.website, ships_from = excluded.ships_from, catalog_url = excluded.catalog_url, is_active = true;`,
    "",
  );
}

for (const product of products.values()) {
  lines.push(
    `insert into public.products (slug, name, category, description)`,
    `values (${sqlText(product.slug)}, ${sqlText(product.product)}, ${sqlText(product.category)}, 'Listed for research-use price comparison.')`,
    `on conflict (slug) do update set name = excluded.name, category = excluded.category;`,
    "",
  );
}

for (const offer of offers) {
  lines.push(
    `insert into public.prices (product_id, vendor_id, size, pack_count, price, currency, affiliate_url, in_stock, updated_at, last_checked_at)`,
    `select p.id, v.id, ${sqlText(offer.size)}, 1, ${offer.price}, 'COP', ${sqlText(offer.url)}, true, now(), now()`,
    `from public.products p, public.vendors v`,
    `where p.slug = ${sqlText(offer.slug)} and v.slug = ${sqlText(offer.shop.slug)}`,
    `on conflict (vendor_id, product_id, size, pack_count) do update set price = excluded.price, currency = 'COP', affiliate_url = excluded.affiliate_url, in_stock = true, updated_at = now(), last_checked_at = now();`,
    "",
  );
}

lines.push("commit;", "");
writeFileSync(new URL("../data/colombia-import.sql", import.meta.url), lines.join("\n"));
console.log(notes.join("\n"));
for (const item of offers) console.log(`${item.shop.slug}\t${item.slug}\t${item.size}\t${item.price}\t${item.url}`);
console.log(`offers ${offers.length}`);
console.log(`products ${products.size}`);
console.log(`vendors ${vendors.size}`);
