import { createFileRoute } from "@tanstack/react-router";
import { loadSitemapEntries } from "@/lib/sitemap-read";
import { publicOrigin, renderSitemap, SITEMAP_MAX_AGE_SECONDS } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = publicOrigin(request.url);
        if (!origin) {
          return text("Sitemap is unavailable.", 400);
        }
        try {
          const entries = await loadSitemapEntries();
          return new Response(renderSitemap(origin, entries), {
            headers: {
              "Content-Type": "application/xml; charset=utf-8",
              "Cache-Control": `public, max-age=${SITEMAP_MAX_AGE_SECONDS}`,
            },
          });
        } catch (error) {
          console.error(error);
          return text("Sitemap is unavailable.", 503);
        }
      },
    },
  },
});

function text(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
