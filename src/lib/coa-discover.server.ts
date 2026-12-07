import { inflate as inflateZlib, inflateRaw } from "node:zlib";
import { promisify } from "node:util";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { discoverCoaTargets, isPublicHttpsUrl, productCertificateLink, sameVendorHost, vendorHostOf } from "@/lib/coa-discover.ts";
import { extractCoaFromPdf, type CatalogProduct } from "@/lib/coa-extract.ts";
import { fetchFirecrawlPage } from "@/lib/crawl-fetch.ts";

const inflateAsync = promisify(inflateZlib);
const inflateRawAsync = promisify(inflateRaw);
const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_PAGE_BYTES = 1_000_000;
const MAX_PDFS = 4;
const MAX_PAGES = 3;
const MAX_PRODUCT_PAGES = 6;

type QueryError = { message: string; code?: string };

type LooseQuery = PromiseLike<{ data: unknown; error: QueryError | null }> & {
  eq: (column: string, value: string | boolean | null) => LooseQuery;
  order: (column: string, options?: { ascending: boolean; nullsFirst?: boolean }) => LooseQuery;
  limit: (count: number) => LooseQuery;
};

type LooseDb = {
  from: (table: string) => {
    select: (columns: string) => LooseQuery;
    insert: (row: Record<string, unknown>) => Promise<{ error: QueryError | null }>;
    update: (row: Record<string, unknown>) => { eq: (column: string, value: string) => Promise<{ error: QueryError | null }> };
  };
};

export type DiscoveryResult = {
  vendors: number;
  pdfs: number;
  stored: number;
  alreadyStored: number;
  incomplete: number;
  linked: number;
};

const db = supabaseAdmin as unknown as LooseDb;

export async function discoverVendorCoas(options: { limit: number }): Promise<DiscoveryResult> {
  const result: DiscoveryResult = { vendors: 0, pdfs: 0, stored: 0, alreadyStored: 0, incomplete: 0, linked: 0 };
  const vendors = await loadVendors(options.limit);
  const products = await loadProducts();
  for (const vendor of vendors) {
    result.vendors += 1;
    await stampVendor(vendor.id);
    const start = vendor.catalogUrl && isPublicHttpsUrl(vendor.catalogUrl) ? vendor.catalogUrl : vendor.website;
    const host = vendorHostOf(start);
    if (!host) continue;
    result.linked += await linkProductCertificates(vendor.id, host);
    const known = await knownPdfs(vendor.id);
    const pages = await readSite(start, host);
    const found = new Map<string, string>();
    for (const pdf of pages.pdfs) found.set(pdf, start);
    for (const page of pages.pages.slice(0, MAX_PAGES - 1)) {
      if (!sameVendorHost(page, host) || found.size >= MAX_PDFS) continue;
      const nested = await readSite(page, host);
      for (const pdf of nested.pdfs) if (!found.has(pdf)) found.set(pdf, page);
    }
    const unique = [...found.entries()].slice(0, MAX_PDFS);
    result.pdfs += unique.length;
    for (const [pdfUrl, sourcePage] of unique) {
      if (known.has(pdfUrl)) {
        result.alreadyStored += 1;
        continue;
      }
      const saved = await storePdf(vendor.id, pdfUrl, sourcePage, products);
      if (saved === "stored") {
        result.stored += 1;
        known.add(pdfUrl);
      } else if (saved === "duplicate") result.alreadyStored += 1;
      else if (saved === "incomplete") result.incomplete += 1;
    }
  }
  return result;
}

export function discoveryMessage(result: DiscoveryResult): string {
  const stored = `${result.stored} certificate${result.stored === 1 ? "" : "s"} added to the review queue`;
  const linked = result.linked > 0 ? ` ${result.linked} shop certificate link${result.linked === 1 ? "" : "s"} saved.` : "";
  const known = result.alreadyStored > 0 ? `, ${result.alreadyStored} already saved` : "";
  const incomplete = result.incomplete > 0 ? `. ${result.incomplete} PDF${result.incomplete === 1 ? " is" : "s are"} missing fields the current table cannot store yet. Apply migration 0006.` : ".";
  return `Checked ${result.vendors} vendor site${result.vendors === 1 ? "" : "s"} and downloaded ${result.pdfs} PDF${result.pdfs === 1 ? "" : "s"}. ${stored}${known}${incomplete}${linked}`;
}

async function readSite(pageUrl: string, vendorHost: string): Promise<{ pages: string[]; pdfs: string[] }> {
  const page = await fetchChecked(pageUrl, (url) => sameVendorHost(url.toString(), vendorHost), MAX_PAGE_BYTES);
  if (page.ok && isPdf(page.bytes) && isPublicHttpsUrl(page.url)) return { pages: [], pdfs: [page.url] };
  let text = page.ok ? decodeText(page.bytes) : "";
  if (!text.trim()) {
    const scraped = await fetchFirecrawlPage(pageUrl, process.env["FIRECRAWL_API_KEY"], fetch);
    if (scraped.ok) text = scraped.text;
  }
  if (!text.trim()) return { pages: [], pdfs: [] };
  return discoverCoaTargets(text, page.ok ? page.url : pageUrl, vendorHost);
}

async function storePdf(vendorId: string, pdfUrl: string, sourcePage: string, products: CatalogProduct[]): Promise<"stored" | "duplicate" | "incomplete" | "skipped"> {
  if (!isPublicHttpsUrl(pdfUrl) || pdfUrl.length > 2000) return "skipped";
  const downloaded = await fetchChecked(pdfUrl, (url) => isPublicHttpsUrl(url.toString()), MAX_PDF_BYTES);
  if (!downloaded.ok || !isPdf(downloaded.bytes)) return "skipped";
  let extracted: Awaited<ReturnType<typeof extractCoaFromPdf>> | null = null;
  try {
    extracted = await extractCoaFromPdf(downloaded.bytes, products, inflatePdf);
  } catch {
    extracted = null;
  }
  const row = discoveryRow(vendorId, downloaded.url, sourcePage, extracted);
  const inserted = await insertRow(row);
  if (!inserted) return "stored";
  if (inserted.code === "23505") return "duplicate";
  if (inserted.code === "23502") return "incomplete";
  console.error(inserted.message);
  return "skipped";
}

function discoveryRow(vendorId: string, pdfUrl: string, sourcePage: string, extracted: Awaited<ReturnType<typeof extractCoaFromPdf>> | null): Record<string, unknown> {
  const purity = purityNumber(extracted?.purity ?? null);
  const row: Record<string, unknown> = {
    vendor_id: vendorId,
    pdf_url: pdfUrl.slice(0, 2000),
    verification_status: "pending",
    discovered_at: new Date().toISOString(),
    source_page: isPublicHttpsUrl(sourcePage) && sourcePage.length <= 2000 ? sourcePage : null,
  };
  if (extracted?.productId) row.product_id = extracted.productId;
  if (extracted?.labName) row.lab_name = extracted.labName.slice(0, 120);
  if (extracted?.batchNumber) row.batch_number = extracted.batchNumber.slice(0, 80);
  if (extracted?.testDate) row.test_date = extracted.testDate;
  if (purity != null) row.purity = purity;
  if (extracted) row.extraction_confidence = extracted.confidence;
  return row;
}

async function insertRow(row: Record<string, unknown>): Promise<QueryError | null> {
  const first = await db.from("coa_documents").insert(row);
  if (first.error?.code !== "PGRST204") return first.error;
  const plain = { ...row };
  delete plain.discovered_at;
  delete plain.source_page;
  delete plain.extraction_confidence;
  const second = await db.from("coa_documents").insert(plain);
  return second.error;
}

async function loadVendors(limit: number): Promise<{ id: string; website: string; catalogUrl: string | null }[]> {
  const scored = await db.from("vendors").select("id, website, catalog_url, coa_scanned_at, is_active").eq("is_active", true).order("coa_scanned_at", { ascending: true, nullsFirst: true }).limit(limit);
  const result = scored.error?.code === "PGRST204"
    ? await db.from("vendors").select("id, website, is_active").eq("is_active", true).limit(limit)
    : scored;
  if (result.error) {
    if (result.error.code === "PGRST204" || result.error.code === "PGRST205" || result.error.code === "42P01") return [];
    throw new Error(result.error.message);
  }
  return asRows(result.data).map((row) => ({
    id: text(row, "id"),
    website: text(row, "website"),
    catalogUrl: typeof row.catalog_url === "string" ? row.catalog_url : null,
  })).filter((vendor) => vendor.id && isPublicHttpsUrl(vendor.catalogUrl ?? vendor.website));
}

async function loadProducts(): Promise<CatalogProduct[]> {
  const result = await db.from("products").select("id, name").limit(300);
  if (result.error) return [];
  return asRows(result.data).flatMap((row) => {
    const id = text(row, "id");
    const name = text(row, "name");
    return id && name ? [{ id, name }] : [];
  });
}

async function linkProductCertificates(vendorId: string, vendorHost: string): Promise<number> {
  const result = await db.from("prices").select("id, affiliate_url, size, coa_url, products(name)").eq("vendor_id", vendorId).limit(80);
  if (result.error) return 0;
  const pending = asRows(result.data)
    .filter((row) => text(row, "coa_url") === "" && isPublicHttpsUrl(text(row, "affiliate_url")))
    .slice(0, MAX_PRODUCT_PAGES);
  let linked = 0;
  for (const row of pending) {
    const pageUrl = text(row, "affiliate_url");
    const pageHost = vendorHostOf(pageUrl) ?? vendorHost;
    const page = await fetchChecked(pageUrl, (url) => sameVendorHost(url.toString(), pageHost), MAX_PAGE_BYTES);
    if (!page.ok) continue;
    const hint = `${productName(row.products)} ${text(row, "size")}`;
    const link = productCertificateLink(decodeText(page.bytes), page.url, pageHost, hint);
    if (!link || link.length > 2000) continue;
    const updated = await db.from("prices").update({ coa_url: link }).eq("id", text(row, "id"));
    if (!updated.error) linked += 1;
  }
  return linked;
}

function productName(value: unknown): string {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object") return "";
  const name = (row as { name?: unknown }).name;
  return typeof name === "string" ? name : "";
}

async function knownPdfs(vendorId: string): Promise<Set<string>> {
  const result = await db.from("coa_documents").select("pdf_url").eq("vendor_id", vendorId).limit(500);
  if (result.error) return new Set();
  return new Set(asRows(result.data).map((row) => text(row, "pdf_url")).filter(Boolean));
}

async function stampVendor(vendorId: string): Promise<void> {
  const updated = await db.from("vendors").update({ coa_scanned_at: new Date().toISOString() }).eq("id", vendorId);
  if (updated.error && updated.error.code !== "PGRST204") console.error(updated.error.message);
}

async function fetchChecked(start: string, allow: (url: URL) => boolean, maxBytes: number): Promise<{ ok: true; url: string; bytes: Uint8Array } | { ok: false }> {
  let current = start;
  for (let hop = 0; hop < 3; hop += 1) {
    let url: URL;
    try {
      url = new URL(current);
    } catch {
      return { ok: false };
    }
    if (!allow(url)) return { ok: false };
    try {
      const response = await fetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
        headers: { Accept: "text/html,application/pdf;q=0.9,*/*;q=0.1", "User-Agent": "ComparaPeptidosCoaDiscovery/1.0" },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) return { ok: false };
        current = new URL(location, current).toString();
        continue;
      }
      if (!response.ok) return { ok: false };
      const bytes = await readLimited(response, maxBytes);
      if (!bytes) return { ok: false };
      return { ok: true, url: current, bytes };
    } catch {
      return { ok: false };
    }
  }
  return { ok: false };
}

async function readLimited(response: Response, maxBytes: number): Promise<Uint8Array | null> {
  const advertised = Number(response.headers.get("content-length") ?? "");
  if (Number.isFinite(advertised) && advertised > maxBytes) return null;
  const reader = response.body?.getReader();
  if (!reader) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes.byteLength > maxBytes ? null : bytes;
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    if (!next.value) continue;
    total += next.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(next.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function inflatePdf(data: Uint8Array): Promise<Uint8Array> {
  try {
    return new Uint8Array(await inflateAsync(data));
  } catch {
    return new Uint8Array(await inflateRawAsync(data.subarray(2)));
  }
}

function isPdf(bytes: Uint8Array): boolean {
  return bytes.byteLength >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

function decodeText(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes).slice(0, 500_000);
}

function purityNumber(value: string | null): number | null {
  if (!value) return null;
  const amount = Math.round(Number(value) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 0 || amount > 100) return null;
  return amount;
}

function asRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}
