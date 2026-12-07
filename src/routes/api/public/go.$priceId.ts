import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Affiliate redirect: logs a click, then sends the visitor to the vendor. Public by design; returns no data.
export const Route = createFileRoute("/api/public/go/$priceId")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const id = params.priceId;
        if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
        const { data } = await supabase.from("prices").select("affiliate_url").eq("id", id).maybeSingle();
        if (!data) return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("clicks").insert({ price_id: id, referrer: request.headers.get("referer")?.slice(0, 500) ?? null });
        return new Response(null, { status: 302, headers: { Location: data.affiliate_url, "Cache-Control": "no-store" } });
      },
    },
  },
});
