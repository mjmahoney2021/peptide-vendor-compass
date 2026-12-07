import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { historyForPrice, PriceHistoryUnavailable } from "@/lib/price-history-read";
import { parseHistoryLimit, PRICE_ID_PATTERN } from "@/lib/price-history";

export const Route = createFileRoute("/api/public/prices/$priceId/history")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const priceId = params.priceId;
        if (!PRICE_ID_PATTERN.test(priceId)) return json({ error: "Invalid price id" }, 400);

        const limit = parseHistoryLimit(new URL(request.url).searchParams.get("limit"));
        if (limit == null) return json({ error: "limit must be an integer from 1 to 1000" }, 400);

        const { data: price, error } = await supabase
          .from("prices")
          .select("id, product_id, vendor_id, size")
          .eq("id", priceId)
          .maybeSingle();
        if (error) return json({ error: "Could not load price" }, 500);
        if (!price) return json({ error: "Not found" }, 404);

        try {
          const history = await historyForPrice(priceId, limit);
          return json({
            priceId: price.id,
            productId: price.product_id,
            vendorId: price.vendor_id,
            size: price.size,
            history,
          });
        } catch (caught) {
          if (caught instanceof PriceHistoryUnavailable) return json({ error: caught.message }, 503);
          return json({ error: "Could not load price history" }, 500);
        }
      },
    },
  },
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": status === 200 ? "public, max-age=60" : "no-store",
    },
  });
}
