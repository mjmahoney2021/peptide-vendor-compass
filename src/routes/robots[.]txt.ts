import { createFileRoute } from "@tanstack/react-router";
import { publicOrigin, renderRobots, SITEMAP_MAX_AGE_SECONDS } from "@/lib/sitemap";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = publicOrigin(request.url);
        if (!origin) {
          return new Response("Robots file is unavailable.", {
            status: 400,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
          });
        }
        return new Response(renderRobots(origin), {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": `public, max-age=${SITEMAP_MAX_AGE_SECONDS}`,
          },
        });
      },
    },
  },
});
