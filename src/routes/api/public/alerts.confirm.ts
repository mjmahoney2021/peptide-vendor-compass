import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/alerts/confirm")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        try {
          const { confirmAlert } = await import("@/lib/alerts.server");
          const result = await confirmAlert(token);
          if (result === "confirmed") return page("Alert confirmed", "Price drop and lab report emails for this subscription are on.");
          if (result === "unavailable") return page("Alerts are unavailable", "Email alerts are not available yet.");
          return page("Link expired", "This confirmation link is invalid or expired. Request a new alert from the product or vendor page.");
        } catch {
          console.error("alert confirm failed");
          return page("Alert not confirmed", "The confirmation could not be completed.");
        }
      },
    },
  },
});

function page(title: string, body: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${title}</title></head><body><main><h1>${title}</h1><p>${body}</p><p><a href="/">Compara Peptidos</a></p></main></body></html>`;
  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
