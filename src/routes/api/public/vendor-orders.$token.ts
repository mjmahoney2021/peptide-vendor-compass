import { createFileRoute } from "@tanstack/react-router";
import { SIGNUP_WINDOW_MS } from "@/lib/affiliate-link";

const TOKEN = /^[a-f0-9]{32}$/;
const REPORT_LIMIT = 60;

export const Route = createFileRoute("/api/public/vendor-orders/$token")({
  server: {
    handlers: {
      POST: async ({ params, request }) => {
        if (!TOKEN.test(params.token)) return json({ message: "Not found" }, 404);
        const raw = await request.text();
        if (raw.length > 2000) return json({ message: "That order could not be read." }, 400);
        let body: unknown = null;
        try {
          body = JSON.parse(raw);
        } catch {
          body = null;
        }
        if (!rememberReport(params.token)) return json({ message: "Too many orders from this shop. Try again later." }, 429);
        try {
          const { storeVendorOrder } = await import("@/lib/vendor-orders.server");
          const today = new Date().toISOString().slice(0, 10);
          const result = await storeVendorOrder(params.token, body, today);
          if (result === "saved") return json({ message: "Saved" }, 200);
          if (result === "not_found") return json({ message: "Not found" }, 404);
          if (result === "unavailable") return json({ message: "Orders cannot be saved yet." }, 503);
          if (result === "code") return json({ message: "The code does not match the code saved for this shop." }, 400);
          return json({ message: "Send the order number, the code, and the product total." }, 400);
        } catch {
          console.error("vendor order failed");
          return json({ message: "The order could not be saved." }, 500);
        }
      },
    },
  },
});

const reportHits = new Map<string, number[]>();

function rememberReport(key: string): boolean {
  const now = Date.now();
  const prior = (reportHits.get(key) ?? []).filter((time) => now - time < SIGNUP_WINDOW_MS);
  if (prior.length >= REPORT_LIMIT) {
    reportHits.set(key, prior);
    return false;
  }
  prior.push(now);
  reportHits.set(key, prior);
  return true;
}

function json(body: { message: string }, status: number): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
