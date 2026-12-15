import { defineTask } from "nitro/task";
import { dispatchAlerts } from "@/lib/alerts.server";
import { discoverVendorCoas } from "@/lib/coa-discover.server";
import { runScheduledCrawl } from "@/lib/crawl-run.server";

const SITE = "https://comparapeptidos.com";

export default defineTask({
  meta: {
    name: "crawl:daily",
    description: "Scan shop prices, file certificates, and send held alerts.",
  },
  async run() {
    const scan = await runScheduledCrawl({ force: false });
    let certificates: { stored: number; pdfs: number } | { message: string };
    if (scan.processed > 0 || scan.polled > 0) {
      certificates = { stored: 0, pdfs: 0 };
    } else {
      try {
        const discovered = await discoverVendorCoas({ limit: 2 });
        certificates = { stored: discovered.stored, pdfs: discovered.pdfs };
      } catch {
        certificates = { message: "COA search did not finish." };
      }
    }
    let alerts: { sent: number; held: number; failed: number } | { message: string };
    try {
      alerts = await dispatchAlerts(SITE);
    } catch {
      alerts = { message: "Alert dispatch did not finish." };
    }
    return { result: { scan, certificates, alerts } };
  },
});
