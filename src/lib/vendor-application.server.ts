import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { VendorApplicationInput } from "@/lib/vendor-application";

type InsertResult = { error: { code?: string; message: string } | null };

type AdminDb = {
  from: (table: string) => {
    insert: (values: Record<string, unknown>) => PromiseLike<InsertResult>;
  };
};

export async function storeVendorApplication(input: VendorApplicationInput): Promise<"stored" | "unavailable"> {
  const db = supabaseAdmin as unknown as AdminDb;
  const result = await db.from("vendor_applications").insert({
    shop_name: input.shopName,
    website: input.website,
    whatsapp: input.whatsapp,
    coupon_code: input.couponCode,
    certificate_url: input.certificateUrl,
    note: input.note,
    status: "pending",
  });
  if (!result.error) return "stored";
  const message = result.error.message.toLowerCase();
  if (result.error.code === "42P01" || result.error.code === "PGRST205" || message.includes("vendor_applications")) return "unavailable";
  throw new Error("vendor application insert failed");
}
