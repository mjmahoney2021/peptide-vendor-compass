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
          const { recordPublicClick } = await import("@/lib/public-db.server");
          const source = safeReferrer(request.headers.get("referer"));
          const agent = request.headers.get("user-agent")?.slice(0, 300) ?? "";
          const recorded = await recordPublicClick({
            offerId: params.priceId,
            referrer: source.referrer,
            requestPath: source.path,
            userAgentHash: agent ? await hashToken(agent) : null,
          });
          if (recorded.failed) return text("This offer link could not be recorded.", 503);
          const data = recorded.row;
          if (!data || data.outcome === "missing") return text("Not found", 404);
          if (data.outcome === "out_of_stock") return text("This offer is out of stock.", 404);
          if (data.outcome !== "ok" || !data.affiliate_url || !data.product_id || !data.vendor_id) {
            return text("This offer link is unavailable.", 404);
          }
          const tagged = safeAffiliateDestination(data.affiliate_url, data.product_id);
          const destination = tagged ? withShopCode(tagged, data.coupon_code) : null;
          if (!destination) return text("This offer link is unavailable.", 404);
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

function text(message: string, status: number): Response {
  return new Response(message, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
}
