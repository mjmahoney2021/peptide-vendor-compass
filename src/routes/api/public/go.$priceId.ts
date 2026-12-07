import { createFileRoute } from "@tanstack/react-router";
import { hashToken } from "@/lib/alerts";
import { safeAffiliateDestination, safeReferrer, withShopCode } from "@/lib/affiliate-link";

const PRICE_ID = /^[0-9a-f-]{36}$/i;

export const Route = createFileRoute("/api/public/go/$priceId")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        if (!PRICE_ID.test(params.priceId)) return text("Not found", 404);
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const db = supabaseAdmin as unknown as AdminDb;
          const { data, error } = await db
            .from("prices")
            .select("affiliate_url, product_id, vendor_id, in_stock, vendors(coupon_code)")
            .eq("id", params.priceId)
            .maybeSingle();
          if (error || !data?.affiliate_url || !data.product_id || !data.vendor_id) return text("Not found", 404);
          if (data.in_stock !== true) return text("This offer is out of stock.", 404);
          const tagged = safeAffiliateDestination(data.affiliate_url, data.product_id);
          const destination = tagged ? withShopCode(tagged, shopCode(data.vendors)) : null;
          if (!destination) return text("This offer link is unavailable.", 404);
          const source = safeReferrer(request.headers.get("referer"));
          const agent = request.headers.get("user-agent")?.slice(0, 300) ?? "";
          const recorded = await recordClick(db, {
            price_id: params.priceId,
            referrer: source.referrer,
            vendor_id: data.vendor_id,
            product_id: data.product_id,
            utm_source: "compara-peptidos",
            utm_medium: "affiliate",
            utm_campaign: "price-comparison",
            utm_content: data.product_id,
            user_agent_hash: agent ? await hashToken(agent) : null,
            request_path: source.path,
          });
          if (!recorded) return text("This offer link could not be recorded.", 503);
          return new Response(null, {
            status: 302,
            headers: { Location: destination, "Cache-Control": "no-store" },
          });
        } catch {
          return text("This offer link is unavailable.", 503);
        }
      },
    },
  },
});

type ClickRow = {
  price_id: string;
  referrer: string | null;
  vendor_id: string;
  product_id: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  user_agent_hash: string | null;
  request_path: string | null;
};

type Query = {
  select: (columns: string) => Query;
  eq: (column: string, value: string) => Query;
  maybeSingle: () => PromiseLike<{ data: { affiliate_url?: string; product_id?: string; vendor_id?: string; in_stock?: boolean; vendors?: unknown } | null; error: { message: string } | null }>;
  insert: (values: Record<string, unknown>) => PromiseLike<{ error: { code?: string; message: string } | null }>;
};

type AdminDb = {
  from: (table: string) => Query;
};

async function recordClick(client: AdminDb, row: ClickRow): Promise<boolean> {
  const full = await client.from("clicks").insert(row);
  if (!full.error) return true;
  if (!missingColumn(full.error)) return false;
  const basic = await client.from("clicks").insert({ price_id: row.price_id, referrer: row.referrer });
  return !basic.error;
}

function missingColumn(error: { code?: string; message: string }): boolean {
  const message = error.message.toLowerCase();
  return error.code === "PGRST204" || error.code === "42703" || message.includes("schema cache") || message.includes("column");
}

function shopCode(value: unknown): string {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object" || !("coupon_code" in row)) return "";
  const code = (row as { coupon_code?: unknown }).coupon_code;
  return typeof code === "string" ? code : "";
}

function text(message: string, status: number): Response {
  return new Response(message, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
}
