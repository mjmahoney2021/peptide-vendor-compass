import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/admin/coa-discovery")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { CrawlError, isAdminResponse, requireAdmin } = await import("@/lib/crawl-run.server");
        const { discoverVendorCoas, discoveryMessage } = await import("@/lib/coa-discover.server");
        try {
          const admin = await requireAdmin(request);
          if (isAdminResponse(admin)) return admin;
          const result = await discoverVendorCoas({ limit: 4 });
          return Response.json({ message: discoveryMessage(result), ...result }, { headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          if (error instanceof CrawlError) return Response.json({ message: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
          console.error(error);
          return Response.json({ message: "The COA search could not be completed." }, { status: 500, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
