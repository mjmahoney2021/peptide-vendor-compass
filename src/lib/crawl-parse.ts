export type StockSignal = "in_stock" | "out_of_stock" | "unknown";

export type RawOffer = {
  name: string;
  sizeLabel: string | null;
  sizeMg: number | null;
  packCount: number;
  price: number | null;
  currency: string | null;
  inStock: boolean | null;
  stockSignal: StockSignal;
  url: string | null;
};

export type FetchFailure = "fetch_timeout" | "fetch_blocked" | "parse_empty";

const CHALLENGE = /just a moment|cf-browser-verification|captcha|attention required|access denied|enable javascript/i;
const OUT_OF_STOCK = /\b(out of stock|sold out|unavailable)\b/i;
const IN_STOCK = /\bin stock\b/i;

export function parseCatalogText(text: string, pageUrl: string): RawOffer[] {
  const trimmed = text.replace(/\u0000/g, "").trim();
  if (!trimmed) return [];
  const structured = offersFromJson(trimmed, pageUrl);
  if (structured) return dedupe(preferPostedPesos(structured)).slice(0, 40);
  const rows = trimmed.split(/\n+/).map(splitLine).filter((row) => row.text.length > 0);
  const offers: RawOffer[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!row) continue;
    const price = priceOnLine(row.text);
    if (!price) continue;
    const window = rows.slice(Math.max(0, index - 6), index + 1);
    const following = rows[index + 1]?.text ?? "";
    const previous = rows[index - 1]?.text ?? "";
    const near = rows.slice(Math.max(0, index - 2), index + 1).map((item) => item.text);
    const blob = near.join(" ");
    const size = closestSize(near) ?? sizeBeforeNextPrice(rows, index);
    const stock = stockOf([previous, row.text, following].join(" "));
    const name = chooseName(window.map((item) => item.text), row.text);
    if (!name) continue;
    const href = [...window].reverse().map((item) => item.href).find((value) => value != null) ?? null;
    offers.push({
      name,
      sizeLabel: size?.label ?? null,
      sizeMg: size?.mg ?? null,
      packCount: parsePack(blob),
      price: price.amount,
      currency: price.currency,
      inStock: stock.inStock,
      stockSignal: stock.signal,
      url: href ? resolveHttps(href, pageUrl) : null,
    });
  }
  return dedupe(preferPostedPesos(offers)).slice(0, 40);
}

export function classifyFetch(input: { status: number | null; text: string; timedOut: boolean; pageUrl: string }): FetchFailure | null {
  if (input.timedOut) return "fetch_timeout";
  if (input.status === 401 || input.status === 403 || input.status === 429) return "fetch_blocked";
  if (input.status === 408 || input.status === 504 || (input.status != null && input.status >= 500)) return "fetch_timeout";
  const offers = parseCatalogText(input.text, input.pageUrl);
  if (offers.length > 0) return null;
  if (CHALLENGE.test(input.text)) return "fetch_blocked";
  return "parse_empty";
}

export function parseSize(value: string): { label: string; mg: number } | null {
  const match = /(\d+(?:\.\d+)?)\s*mg\b/i.exec(value);
  const amount = match?.[1];
  if (!amount) return null;
  const mg = Number(amount);
  if (!Number.isFinite(mg) || mg <= 0 || mg > 100000) return null;
  return { label: `${trimNumber(mg)}mg`, mg };
}

export function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function offersFromJson(text: string, pageUrl: string): RawOffer[] | null {
  if (text[0] !== "{" && text[0] !== "[") return null;
  try {
    const parsed = JSON.parse(text) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { products?: unknown }).products)
        ? (parsed as { products: unknown[] }).products
        : null;
    if (!list) return null;
    return list.flatMap((item) => structuredOffer(item, pageUrl));
  } catch {
    return null;
  }
}

function structuredOffer(item: unknown, pageUrl: string): RawOffer[] {
  if (!item || typeof item !== "object") return [];
  const row = item as Record<string, unknown>;
  const name = typeof row["name"] === "string" ? row["name"].trim() : "";
  if (name.length < 3) return [];
  const sizeText = typeof row["size"] === "string" ? row["size"] : name;
  const size = parseSize(sizeText);
  const price = numberOrNull(row["price"]);
  const currency = typeof row["currency"] === "string" ? row["currency"].trim().toUpperCase().slice(0, 3) : price == null ? null : "USD";
  const signal = stockOf(`${String(row["stock_text"] ?? "")} ${String(row["in_stock"] ?? "")}`);
  const explicit = typeof row["in_stock"] === "boolean" ? row["in_stock"] : null;
  const pack = numberOrNull(row["pack_count"]);
  const href = typeof row["url"] === "string" ? resolveHttps(row["url"], pageUrl) : null;
  return [{
    name: name.slice(0, 160),
    sizeLabel: size?.label ?? null,
    sizeMg: size?.mg ?? null,
    packCount: pack != null && pack >= 1 && pack <= 50 ? Math.round(pack) : parsePack(name),
    price,
    currency,
    inStock: explicit ?? signal.inStock,
    stockSignal: explicit == null ? signal.signal : explicit ? "in_stock" : "out_of_stock",
    url: href,
  }];
}

function splitLine(line: string): { text: string; href: string | null } {
  const link = /\[[^\]]*]\((https:\/\/[^)\s]+)\)/.exec(line);
  const text = line
    .replace(/!\[[^\]]*]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/^[#>*\s\-]+/, "")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return { text, href: link?.[1] ?? null };
}

function chooseName(lines: string[], priceLine: string): string | null {
  const candidates = lines.filter((line) => line !== priceLine && /[a-z]/i.test(line) && !isStockOnly(line) && !isSizeOnly(line) && !isPriceOnly(line));
  const closest = candidates[candidates.length - 1];
  if (closest && closest.length >= 3) return closest.slice(0, 160);
  const stripped = priceLine
    .replace(/(?:USD\s*)?\$\s*\d[\d.,]*/gi, "")
    .replace(/\d[\d.,]*\s*(?:USD|COP)\b/gi, "")
    .replace(/€\s*\d[\d.,]*/gi, "")
    .trim();
  if (stripped.length >= 3 && /[a-z]/i.test(stripped)) return stripped.slice(0, 160);
  return null;
}

function priceOnLine(line: string): { amount: number; currency: string } | null {
  const copWord = /(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d{4,8})\s*COP\b/i.exec(line);
  if (copWord?.[1]) return { amount: parseCop(copWord[1]), currency: "COP" };
  const copDollar = /\$\s*(\d{1,3}(?:\.\d{3})+(?:,\d{2})?)/.exec(line);
  if (copDollar?.[1]) return { amount: parseCop(copDollar[1]), currency: "COP" };
  const commaCop = /\$\s*(\d{1,3}(?:,\d{3})+)(?:\.\d{2})?/.exec(line);
  if (commaCop?.[1]) {
    const amount = Number(commaCop[1].replace(/,/g, ""));
    if (amount >= 1000) return { amount, currency: "COP" };
  }
  const dollar = /\$\s*(\d{1,5}(?:,\d{3})*(?:\.\d{2})?)/i.exec(line);
  const usd = /(\d{1,5}(?:,\d{3})*(?:\.\d{2})?)\s*USD\b/i.exec(line);
  const euro = /€\s*(\d{1,5}(?:,\d{3})*(?:\.\d{2})?)/.exec(line) ?? /(\d{1,5}(?:,\d{3})*(?:\.\d{2})?)\s*EUR\b/i.exec(line);
  const token = dollar?.[1] ?? usd?.[1];
  if (token) return { amount: Number(token.replace(/,/g, "")), currency: "USD" };
  if (euro?.[1]) return { amount: Number(euro[1].replace(/,/g, "")), currency: "EUR" };
  return null;
}

function parseCop(token: string): number {
  const [whole, fraction] = token.split(",");
  const amount = Number((whole ?? "").replace(/\./g, ""));
  if (!fraction) return amount;
  return amount + Number(fraction.padEnd(2, "0").slice(0, 2)) / 100;
}

function stockOf(text: string): { inStock: boolean | null; signal: StockSignal } {
  if (OUT_OF_STOCK.test(text)) return { inStock: false, signal: "out_of_stock" };
  if (IN_STOCK.test(text)) return { inStock: true, signal: "in_stock" };
  return { inStock: null, signal: "unknown" };
}

function sizeBeforeNextPrice(rows: { text: string }[], index: number): { label: string; mg: number } | null {
  const end = Math.min(rows.length, index + 8);
  for (let cursor = index + 1; cursor < end; cursor += 1) {
    const text = rows[cursor]?.text ?? "";
    if (/\$\s*\d/.test(text)) return null;
    const size = parseSize(text);
    if (size) return size;
  }
  return null;
}

function closestSize(lines: string[]): { label: string; mg: number } | null {
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const size = parseSize(lines[index] ?? "");
    if (size) return size;
  }
  return null;
}

export function parsePack(text: string): number {
  const match = /\b(?:pack|kit|count|vials?)\s*(?:of\s*)?(\d{1,2})\b/i.exec(text)
    ?? /\b(\d{1,2})\s*(?:pack|vials?)\b/i.exec(text)
    ?? /\bx\s*(\d{1,2})\b/i.exec(text);
  const value = match?.[1] ? Number(match[1]) : 1;
  if (!Number.isInteger(value) || value < 1 || value > 50) return 1;
  return value;
}

function isStockOnly(line: string): boolean {
  return /^(in stock|out of stock|sold out|unavailable)$/i.test(line);
}

function isSizeOnly(line: string): boolean {
  return /^\d+(?:\.\d+)?\s*mg$/i.test(line);
}

function resolveHttps(href: string, pageUrl: string): string | null {
  try {
    const url = new URL(href, pageUrl);
    if (url.protocol !== "https:") return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const amount = Number(value.replace(/[$,]/g, ""));
    if (Number.isFinite(amount)) return amount;
  }
  return null;
}

function preferPostedPesos(offers: RawOffer[]): RawOffer[] {
  const hasPeso = offers.some((offer) => offer.currency === "COP" && (offer.price ?? 0) >= 1000);
  if (!hasPeso) return offers;
  return offers.filter((offer) => offer.currency !== "USD");
}

function isPriceOnly(line: string): boolean {
  return /^(?:USD\s*)?\$?\s*\d[\d.,]*\s*(?:USD|COP|EUR)?$/i.test(line.trim());
}

function dedupe(offers: RawOffer[]): RawOffer[] {
  const seen = new Set<string>();
  const unique: RawOffer[] = [];
  for (const offer of offers) {
    const key = [normalizeKey(offer.name), offer.sizeMg ?? offer.sizeLabel ?? "", offer.packCount, offer.price ?? "", offer.currency ?? ""].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(offer);
  }
  return unique;
}

function trimNumber(value: number): string {
  return String(value).replace(/\.0$/, "");
}
