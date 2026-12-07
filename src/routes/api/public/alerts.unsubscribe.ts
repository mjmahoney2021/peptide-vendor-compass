import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/alerts/unsubscribe")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        try {
          const { unsubscribeAlert } = await import("@/lib/alerts.server");
          const result = await unsubscribeAlert(token);
          if (result === "done") return page("Unsubscribed", "This email will no longer receive alerts for that product or vendor.");
          if (result === "unavailable") return page("Alerts are unavailable", "Email alerts are not available yet.");
          return page("Link invalid", "This unsubscribe link is invalid.");
        } catch {
          console.error("alert unsubscribe failed");
          return page("Unsubscribe failed", "The unsubscribe could not be completed.");
        }
      },
    },
  },
});

function page(title: string, body: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${title}</title></head><body><main><h1>${title}</h1><p>${body}</p><p><a href="/">Compara Peptidos</a></p></main></body></html>`;
  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
