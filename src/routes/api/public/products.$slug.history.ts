import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { historyForPrices, PriceHistoryUnavailable } from "@/lib/price-history-read";
import { parseHistoryLimit, SLUG_PATTERN } from "@/lib/price-history";

export const Route = createFileRoute("/api/public/products/$slug/history")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const slug = params.slug;
        if (!SLUG_PATTERN.test(slug) || slug.length > 120) return json({ error: "Invalid product slug" }, 400);

        const limit = parseHistoryLimit(new URL(request.url).searchParams.get("limit"));
        if (limit == null) return json({ error: "limit must be an integer from 1 to 1000" }, 400);

        const { data: product, error: productError } = await supabase
          .from("products")
          .select("id, slug, name")
          .eq("slug", slug)
          .maybeSingle();
        if (productError) return json({ error: "Could not load product" }, 500);
        if (!product) return json({ error: "Not found" }, 404);

        const { data: prices, error: priceError } = await supabase
          .from("prices")
          .select("id, size, vendor_id, vendors(name, slug)")
          .eq("product_id", product.id);
        if (priceError) return json({ error: "Could not load prices" }, 500);

        const offers = prices ?? [];
        try {
          const history = await historyForPrices(
            offers.map((offer) => offer.id),
            limit,
          );
          return json({
            productId: product.id,
            slug: product.slug,
            name: product.name,
            series: offers.map((offer) => ({
              priceId: offer.id,
              vendorId: offer.vendor_id,
              vendorName: offer.vendors?.name ?? null,
              vendorSlug: offer.vendors?.slug ?? null,
              size: offer.size,
              history: history.get(offer.id) ?? [],
            })),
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
