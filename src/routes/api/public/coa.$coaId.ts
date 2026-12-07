import { createFileRoute } from "@tanstack/react-router";
import { verifiedPdfUrl } from "@/lib/coa-read";

const COA_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/api/public/coa/$coaId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!COA_ID_PATTERN.test(params.coaId)) return new Response("Not found", { status: 404 });
        try {
          const pdfUrl = await verifiedPdfUrl(params.coaId);
          if (!pdfUrl) return new Response("Not found", { status: 404 });
          return new Response(null, {
            status: 302,
            headers: { Location: pdfUrl, "Cache-Control": "no-store" },
          });
        } catch {
          return new Response("Couldn't open this certificate.", { status: 500, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
