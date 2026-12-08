import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { parseVendorOrderReport, sameCode, type VendorOrderReport } from "@/lib/vendor-orders";

export type StoredVendorOrder = {
  orderId: string;
  productTotal: number;
  currency: "COP" | "USD";
  orderedAt: string;
  source: "shop" | "import";
};

type Row = Record<string, unknown>;
type DbError = { code?: string; message: string } | null;
type Query = PromiseLike<{ data: unknown; error: DbError }> & {
  eq: (column: string, value: string) => Query;
  order: (column: string, options?: { ascending: boolean }) => Query;
  limit: (count: number) => Query;
  maybeSingle: () => PromiseLike<{ data: Row | null; error: DbError }>;
};

type AdminDb = {
  from: (table: string) => {
    select: (columns: string) => Query;
    upsert: (values: Record<string, unknown>, options: { onConflict: string }) => PromiseLike<{ error: DbError }>;
  };
};

export type StoreOrderResult = "saved" | "bad_order" | "code" | "not_found" | "unavailable";

export async function storeVendorOrder(token: string, body: unknown, today: string): Promise<StoreOrderResult> {
  const parsed = parseVendorOrderReport(body, today);
  if (!parsed) return "bad_order";
  const db = supabaseAdmin as unknown as AdminDb;
  const key = await db.from("vendor_order_keys").select("vendor_id").eq("report_token", token).maybeSingle();
  if (key.error) return missingTable(key.error) ? "unavailable" : "not_found";
  const vendorId = text(key.data?.vendor_id);
  if (!vendorId) return "not_found";
  const vendor = await db.from("vendors").select("coupon_code").eq("id", vendorId).maybeSingle();
  if (vendor.error || !vendor.data) return "not_found";
  const coupon = text(vendor.data.coupon_code);
  if (!coupon || !sameCode(coupon, parsed.coupon)) return "code";
  const saved = await db.from("vendor_orders").upsert(orderRow(vendorId, parsed, "shop"), { onConflict: "vendor_id,external_order_id" });
  if (saved.error) return missingTable(saved.error) ? "unavailable" : "bad_order";
  return "saved";
}

export async function ordersForVendor(vendorId: string): Promise<StoredVendorOrder[]> {
  const db = supabaseAdmin as unknown as AdminDb;
  const result = await db
    .from("vendor_orders")
    .select("external_order_id, product_total, currency, ordered_at, source")
    .eq("vendor_id", vendorId)
    .order("ordered_at", { ascending: false })
    .limit(50);
  if (result.error) return [];
  return asRows(result.data).flatMap(storedOrder);
}

function orderRow(vendorId: string, order: VendorOrderReport, source: "shop" | "import"): Record<string, unknown> {
  return {
    vendor_id: vendorId,
    external_order_id: order.orderId,
    coupon_code: order.coupon,
    product_total: order.productTotal,
    currency: order.currency,
    ordered_at: order.orderedAt,
    source,
  };
}

function storedOrder(row: Row): StoredVendorOrder[] {
  const orderId = text(row.external_order_id);
  const productTotal = typeof row.product_total === "number" ? row.product_total : Number(text(row.product_total));
  const currency = text(row.currency);
  const orderedAt = text(row.ordered_at).slice(0, 10);
  if (!orderId || !Number.isFinite(productTotal) || (currency !== "COP" && currency !== "USD") || !orderedAt) return [];
  return [{ orderId, productTotal, currency, orderedAt, source: text(row.source) === "import" ? "import" : "shop" }];
}

function missingTable(error: { code?: string; message: string }): boolean {
  const message = error.message.toLowerCase();
  return error.code === "42P01" || error.code === "PGRST205" || message.includes("vendor_order");
}

function asRows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter((row): row is Row => !!row && typeof row === "object") : [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
