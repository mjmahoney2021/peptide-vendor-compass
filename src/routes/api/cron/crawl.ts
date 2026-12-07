import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request): Promise<Response> {
  const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
  const denied = await authenticateCronRequest(request);
  if (denied) return denied;
  try {
    const { runScheduledCrawl } = await import("@/lib/crawl-run.server");
    const { discoverVendorCoas } = await import("@/lib/coa-discover.server");
    const result = await runScheduledCrawl({ force: false });
    let coaDiscovery: { stored: number; pdfs: number } | { message: string };
    try {
      const discovered = await discoverVendorCoas({ limit: 2 });
      coaDiscovery = { stored: discovered.stored, pdfs: discovered.pdfs };
    } catch (error) {
      console.error(error);
      coaDiscovery = { message: "COA search did not finish." };
    }
    let sitemap: { urls: number } | { message: string };
    try {
      const { refreshSitemap } = await import("@/lib/sitemap-read");
      sitemap = { urls: await refreshSitemap() };
    } catch (error) {
      console.error(error);
      sitemap = { message: "Sitemap refresh did not finish." };
    }
    let alerts: { sent: number; held: number; failed: number } | { message: string };
    try {
      const { dispatchAlerts } = await import("@/lib/alerts.server");
      const origin = process.env.ALERT_SITE_URL || process.env.SITE_URL || new URL(request.url).origin;
      alerts = await dispatchAlerts(origin.replace(/\/+$/, ""));
    } catch (error) {
      console.error(error);
      alerts = { message: "Alert dispatch did not finish." };
    }
    return Response.json({ ...result, coaDiscovery, sitemap, alerts }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof Error && error.name === "CrawlUnavailable" ? 503 : 500;
    const message = error instanceof Error && status === 503 ? error.message : "The scan could not be completed.";
    if (status === 500) {
      console.error(error instanceof Error ? error.name : "crawl error");
      try {
        const { notifyOps } = await import("@/lib/alert-mail.server");
        await notifyOps("Crawl failed", "The daily crawl returned an error. Check the crawler log.");
      } catch {
        console.error("ops alert failed");
      }
    }
    return Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}

export const Route = createFileRoute("/api/cron/crawl")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
