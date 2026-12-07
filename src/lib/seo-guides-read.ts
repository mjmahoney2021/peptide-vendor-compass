import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { isSampleVendor } from "@/lib/catalog";
import { buildGuides, type GuideOffer, type GuidePage, type GuideProduct, type GuideScore, type GuideVendor } from "@/lib/seo-guides";
import { loadVendorScores } from "@/lib/vendor-score-read";

type QueryError = { message: string };
type LooseQuery = PromiseLike<{ data: unknown; error: QueryError | null }>;
type LooseClient = {
  from: (table: string) => {
    select: (columns: string) => LooseQuery;
  };
};

const client = supabase as unknown as LooseClient;

export function guidesQuery() {
  return queryOptions({
    queryKey: ["seo-guides"],
    staleTime: 60_000,
    queryFn: () => loadGuides(),
  });
}

export async function loadGuides(): Promise<GuidePage[]> {
  const [rows, scores] = await Promise.all([
    readRows(),
    loadVendorScores().catch((error: unknown) => {
      console.error(error);
      return [];
    }),
  ]);
  const guideScores: GuideScore[] = scores.map((score) => ({
    vendorId: score.vendorId,
    overall: score.overall,
    rank: score.rank,
    rankedCount: score.rankedCount,
    categories: score.categories.map((category) => ({ label: category.label, score: category.score })),
  }));
  return buildGuides({ ...rows, scores: guideScores });
}

export async function ensureGuide(queryClient: QueryClient, path: string): Promise<GuidePage> {
  const pages = await queryClient.ensureQueryData(guidesQuery());
  const page = pages.find((item) => item.path === path);
  if (!page) throw notFound();
  return page;
}

async function readRows(): Promise<{ products: GuideProduct[]; vendors: GuideVendor[]; offers: GuideOffer[] }> {
  const [products, vendors] = await Promise.all([
    client.from("products").select("id, slug, name, category, description, prices(id, vendor_id, size, price, in_stock, updated_at)"),
    client.from("vendors").select("id, slug, name, ships_from, coupon_code, website"),
  ]);
  if (products.error) throw new Error(products.error.message);
  if (vendors.error) throw new Error(vendors.error.message);
  const productRows = asRecords(products.data);
  const vendorRecords = asRecords(vendors.data).filter((vendor) => !isSampleVendor({ website: text(vendor, "website") }));
  const vendorIds = new Set(vendorRecords.map((vendor) => text(vendor, "id")));
  const offers = productRows.flatMap((product) => offersFrom(text(product, "id"), product.prices)).filter((offer) => vendorIds.has(offer.vendorId));
  return {
    products: productRows.flatMap((product) => {
      const id = text(product, "id");
      const slug = text(product, "slug");
      const name = text(product, "name");
      if (!id || !slug || !name) return [];
      return [{ id, slug, name, category: text(product, "category"), description: text(product, "description") }];
    }),
    vendors: vendorRecords.flatMap((vendor) => {
      const id = text(vendor, "id");
      const slug = text(vendor, "slug");
      const name = text(vendor, "name");
      if (!id || !slug || !name) return [];
      const coupon = text(vendor, "coupon_code");
      return [{ id, slug, name, shipsFrom: text(vendor, "ships_from"), coupon: coupon || null }];
    }),
    offers,
  };
}

function offersFrom(productId: string, value: unknown): GuideOffer[] {
  if (!productId) return [];
  const rows = Array.isArray(value) ? value : [];
  return rows.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const vendorId = text(row, "vendor_id");
    const price = typeof row.price === "number" ? row.price : Number(row.price);
    if (!vendorId || !Number.isFinite(price)) return [];
    return [{
      productId,
      vendorId,
      size: text(row, "size"),
      price,
      inStock: row.in_stock === true,
      updatedAt: text(row, "updated_at") || null,
    }];
  });
}

function asRecords(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}
