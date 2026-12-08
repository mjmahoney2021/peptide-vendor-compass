import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ordersForVendor, type StoredVendorOrder } from "@/lib/vendor-orders.server";

export type VendorBoard = {
  shop: string;
  coupon: string | null;
  sponsoredUntil: string | null;
  clicks: number;
  clicks7: number;
  orders: StoredVendorOrder[];
};

type Row = Record<string, unknown>;
type DbError = { message: string } | null;
type Query = PromiseLike<{ data: unknown; error: DbError }> & {
  eq: (column: string, value: string) => Query;
  select: (columns: string) => Query;
  maybeSingle: () => PromiseLike<{ data: Row | null; error: DbError }>;
  limit: (count: number) => Query;
};

type AdminDb = { from: (table: string) => { select: (columns: string) => Query } };

export async function vendorBoard(token: string): Promise<VendorBoard | null> {
  const db = supabaseAdmin as unknown as AdminDb;
  const sponsorship = await db.from("vendor_sponsorships").select("vendor_id, sponsored_until").eq("dashboard_token", token).maybeSingle();
  if (sponsorship.error || !sponsorship.data) return null;
  const vendorId = text(sponsorship.data.vendor_id);
  if (!vendorId) return null;
  const vendor = await db.from("vendors").select("name, coupon_code").eq("id", vendorId).maybeSingle();
  if (vendor.error || !vendor.data) return null;
  const clicks = await db.from("clicks").select("created_at, vendor_id").eq("vendor_id", vendorId).limit(1000);
  const times = clicks.error ? [] : asRows(clicks.data).map((row) => Date.parse(text(row.created_at))).filter((time) => Number.isFinite(time));
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return {
    shop: text(vendor.data.name) || "Shop",
    coupon: text(vendor.data.coupon_code) || null,
    sponsoredUntil: text(sponsorship.data.sponsored_until) || null,
    clicks: times.length,
    clicks7: times.filter((time) => time >= weekAgo).length,
    orders: await ordersForVendor(vendorId),
  };
}

function asRows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter((row): row is Row => !!row && typeof row === "object") : [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
