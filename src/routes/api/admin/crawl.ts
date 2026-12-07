import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request): Promise<Response> {
  const { acknowledgeAlert, isAdminResponse, requireAdmin, retryFailedRun, runScheduledCrawl, setScheduleEnabled, CrawlError } = await import("@/lib/crawl-run.server");
  try {
    const admin = await requireAdmin(request);
    if (isAdminResponse(admin)) return admin;
    const body = await request.json().catch(() => null) as { action?: unknown; runId?: unknown; alertId?: unknown; enabled?: unknown } | null;
    const action = body?.action;
    if (action === "start") {
      const result = await runScheduledCrawl({ force: true });
      return Response.json({ message: `Queued ${result.enqueued}, processed ${result.processed}, polled ${result.polled}.`, ...result }, { headers: { "Cache-Control": "no-store" } });
    }
    if (action === "retry") {
      if (typeof body?.runId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.runId)) return Response.json({ message: "Choose a scan to retry." }, { status: 400 });
      const result = await retryFailedRun(body.runId);
      return Response.json(result, { headers: { "Cache-Control": "no-store" } });
    }
    if (action === "ack") {
      if (typeof body?.alertId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.alertId)) return Response.json({ message: "Choose an alert." }, { status: 400 });
      await acknowledgeAlert(body.alertId, admin.userId);
      return Response.json({ message: "Alert acknowledged." }, { headers: { "Cache-Control": "no-store" } });
    }
    if (action === "schedule") {
      if (typeof body?.enabled !== "boolean") return Response.json({ message: "Choose whether the daily scan is enabled." }, { status: 400 });
      await setScheduleEnabled(body.enabled);
      return Response.json({ message: body.enabled ? "Daily scan enabled." : "Daily scan paused." }, { headers: { "Cache-Control": "no-store" } });
    }
    return Response.json({ message: "Unknown action." }, { status: 400 });
  } catch (error) {
    if (error instanceof CrawlError) return Response.json({ message: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    console.error(error);
    return Response.json({ message: "The scan could not be completed." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export const Route = createFileRoute("/api/admin/crawl")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
