import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isSampleVendor } from "@/lib/catalog";
import { scoreVendors, type ScoreCertificate, type ScoreHistoryPoint, type ScoreOffer, type ScoreVendor } from "@/lib/vendor-score";

type QueryError = { message: string; code?: string };

type LooseQuery = PromiseLike<{ data: unknown; error: QueryError | null }> & {
  eq: (column: string, value: string) => LooseQuery;
  order: (column: string, options?: { ascending: boolean }) => LooseQuery;
  limit: (count: number) => LooseQuery;
};

type LooseClient = {
  from: (table: string) => {
    select: (columns: string) => LooseQuery;
  };
};

const client = supabase as unknown as LooseClient;

export function vendorScoresQuery() {
  return queryOptions({
    queryKey: ["vendor-scores"],
    staleTime: 60_000,
    queryFn: () => loadVendorScores(),
  });
}

export async function loadVendorScores() {
  const [vendors, certificates, history] = await Promise.all([loadVendors(), loadCertificates(), loadHistory()]);
  const offers = vendors.flatMap((vendor) => vendor.offers);
  return scoreVendors({
    vendors: vendors.map(({ offers: _offers, ...vendor }) => vendor),
    offers,
    certificates,
    history,
  });
}

async function loadVendors(): Promise<Array<ScoreVendor & { offers: ScoreOffer[] }>> {
  const result = await client.from("vendors").select("id, slug, name, website, prices(id, product_id, size, price, in_stock)").order("name");
  if (result.error) throw new Error(result.error.message);
  return asRows(result.data).flatMap((vendor) => {
    if (isSampleVendor({ website: text(vendor, "website") })) return [];
    const id = text(vendor, "id");
    const row = { id, slug: text(vendor, "slug"), name: text(vendor, "name"), offers: asOffers(id, vendor.prices) };
    if (!row.id || !row.slug || !row.name) return [];
    return [row];
  });
}

async function loadCertificates(): Promise<ScoreCertificate[] | null> {
  const result = await client
    .from("coa_documents")
    .select("vendor_id, product_id, purity")
    .eq("verification_status", "verified")
    .limit(1000);
  if (result.error) {
    if (isMissing(result.error)) return null;
    throw new Error(result.error.message);
  }
  return asRows(result.data).flatMap((row) => {
    const vendorId = text(row, "vendor_id");
    const productId = text(row, "product_id");
    const purity = numberValue(row.purity);
    if (!vendorId || !productId || purity == null) return [];
    return [{ vendorId, productId, purity }];
  });
}

async function loadHistory(): Promise<Map<string, ScoreHistoryPoint[]> | null> {
  const result = await client
    .from("price_history")
    .select("price_id, list_price, in_stock, observed_at")
    .order("observed_at", { ascending: false })
    .limit(2000);
  if (result.error) {
    if (isMissing(result.error)) return null;
    throw new Error(result.error.message);
  }
  const grouped = new Map<string, ScoreHistoryPoint[]>();
  for (const row of asRows(result.data).reverse()) {
    const priceId = text(row, "price_id");
    const price = numberValue(row.list_price);
    if (!priceId || price == null) continue;
    const series = grouped.get(priceId) ?? [];
    series.push({ price, inStock: row.in_stock === true });
    grouped.set(priceId, series);
  }
  return grouped;
}

function isMissing(error: QueryError): boolean {
  const message = error.message.toLowerCase();
  return error.code === "PGRST205" || error.code === "PGRST204" || error.code === "42P01" || message.includes("schema cache");
}

function asOffers(vendorId: string, value: unknown): ScoreOffer[] {
  const rows = Array.isArray(value) ? value : value && typeof value === "object" ? [value] : [];
  return rows.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const id = text(row, "id");
    const productId = text(row, "product_id");
    const price = numberValue(row.price);
    if (!id || !productId || price == null) return [];
    return [{ id, vendorId, productId, size: text(row, "size"), price, inStock: row.in_stock === true }];
  });
}

function asRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}

function numberValue(value: unknown): number | null {
  const amount = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  return Number.isFinite(amount) ? amount : null;
}
