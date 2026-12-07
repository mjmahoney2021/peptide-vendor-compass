import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { loadCrawlDashboard, loadRunDetail, saveVendorCrawl, type CrawlAlertView, type CrawlLogView, type CrawlRunView, type CrawlScheduleView, type CrawlVendorView } from "@/lib/crawl-read";
import { manualRetryAllowed, parseVendorCrawl } from "@/lib/crawl-policy";

const field = "w-full rounded-lg border bg-background px-3 py-2 text-sm";

export function AdminCrawler() {
  const [state, setState] = useState<"loading" | "missing" | "ready" | "error">("loading");
  const [schedule, setSchedule] = useState<CrawlScheduleView | null>(null);
  const [runs, setRuns] = useState<CrawlRunView[]>([]);
  const [alerts, setAlerts] = useState<CrawlAlertView[]>([]);
  const [vendors, setVendors] = useState<CrawlVendorView[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [logs, setLogs] = useState<CrawlLogView[]>([]);
  const [observations, setObservations] = useState<{ id: string; name: string; action: string; price: string; detail: string }[]>([]);
  const [busy, setBusy] = useState(false);

  async function reload() {
    try {
      const data = await loadCrawlDashboard();
      setSchedule(data.schedule);
      setRuns(data.runs);
      setAlerts(data.alerts);
      setVendors(data.vendors);
      setState("ready");
    } catch (error) {
      if (error instanceof Error && error.name === "CrawlUnavailable") setState("missing");
      else {
        setState("error");
        toast.error(error instanceof Error ? error.message : "Couldn't load the crawler.");
      }
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function openRun(id: string) {
    setSelected(id);
    try {
      const detail = await loadRunDetail(id);
      setLogs(detail.logs);
      setObservations(detail.observations);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't load the log.");
    }
  }

  async function act(body: Record<string, unknown>, success: string) {
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return void toast.error("Sign in again to manage scans.");
      const response = await fetch("/api/admin/crawl", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => null) as { message?: string } | null;
      if (!response.ok) return void toast.error(payload?.message ?? "The request failed.");
      toast.success(payload?.message ?? success);
      await reload();
      if (selected) await openRun(selected);
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return <p className="text-sm text-muted-foreground">Loading crawler…</p>;
  if (state === "missing") return <p className="rounded-2xl border bg-card p-5 text-sm">Price monitoring tables aren't available yet. Apply migration 0005, then refresh.</p>;
  if (state === "error" || !schedule) return <p className="text-sm text-destructive">The crawler dashboard couldn't load.</p>;

  const openAlerts = alerts.filter((alert) => alert.open);
  const failed = runs.filter((run) => run.status === "failed").length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Open alerts" value={openAlerts.length} />
        <Stat label="Failed scans in view" value={failed} />
        <Stat label="Scans in view" value={runs.length} />
      </div>

      <div className="rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Daily scan</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {schedule.enabled ? "Enabled" : "Paused"}. First cron call at or after {String(schedule.runHourUtc).padStart(2, "0")}:00 UTC queues active vendors.
              Last queued {schedule.lastEnqueuedOn ?? "never"}.
            </p>
          </div>
          <div className="flex gap-2">
            <button disabled={busy} onClick={() => void act({ action: "schedule", enabled: !schedule.enabled }, schedule.enabled ? "Daily scan paused." : "Daily scan enabled.")} className="rounded-lg bg-secondary px-4 py-2 text-sm font-medium">{schedule.enabled ? "Pause" : "Enable"}</button>
            <button disabled={busy} onClick={() => void act({ action: "start" }, "Scan queued.")} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Run today&apos;s scan</button>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Host cron calls POST /api/cron/crawl with the cron bearer token. One call queues the day, checks up to four vendors, polls Playwright, and starts retries that are due. Anything still queued waits for the next call.</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-secondary text-left"><tr><th className="p-3">Vendor</th><th className="p-3">Date</th><th className="p-3">Status</th><th className="p-3">Tool</th><th className="p-3">Pages</th><th className="p-3">Result</th><th className="p-3" /></tr></thead>
          <tbody>
            {runs.map((run) => (
              <tr key={run.id} className="border-t">
                <td className="p-3">{run.vendorName}</td>
                <td className="p-3">{run.scanDate} · #{run.attempt}</td>
                <td className="p-3 capitalize">{run.status}</td>
                <td className="p-3">{run.extractor}</td>
                <td className="p-3">{run.pagesOk}/{run.pagesAttempted}</td>
                <td className="p-3">{run.errorClass ?? "Checked"}</td>
                <td className="p-3 text-right">
                  <button onClick={() => void openRun(run.id)} className="text-primary">Log</button>
                  {manualRetryAllowed(run.status, run.attempt) && <button disabled={busy} onClick={() => void act({ action: "retry", runId: run.id }, "Retry started.")} className="ml-3">Retry</button>}
                </td>
              </tr>
            ))}
            {runs.length === 0 && <tr><td colSpan={7} className="p-4 text-muted-foreground">No scans yet. Run today&apos;s scan or wait for the daily job.</td></tr>}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border bg-card p-4">
            <h2 className="font-semibold">Log</h2>
            <div className="mt-3 space-y-2">
              {logs.map((entry) => <p key={entry.id} className="text-sm"><span className="text-muted-foreground">{entry.level}</span> {entry.message}</p>)}
              {logs.length === 0 && <p className="text-sm text-muted-foreground">No log lines for this scan.</p>}
            </div>
          </div>
          <div className="rounded-2xl border bg-card p-4">
            <h2 className="font-semibold">Observations</h2>
            <div className="mt-3 space-y-2">
              {observations.map((item) => <p key={item.id} className="text-sm">{item.name} · {item.action} {item.price} {item.detail && <span className="text-muted-foreground">{item.detail}</span>}</p>)}
              {observations.length === 0 && <p className="text-sm text-muted-foreground">No offers were read for this scan.</p>}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Failure alerts</h2>
        <div className="mt-3 space-y-3">
          {alerts.map((alert) => (
            <div key={alert.id} className="flex flex-wrap items-start justify-between gap-3 border-t pt-3 text-sm first:border-t-0 first:pt-0">
              <div>
                <p className={alert.severity === "critical" ? "font-medium text-destructive" : "font-medium"}>{alert.vendorName} · {alert.alertClass}</p>
                <p className="text-muted-foreground">{alert.message}</p>
              </div>
              {alert.open ? <button disabled={busy} onClick={() => void act({ action: "ack", alertId: alert.id }, "Alert acknowledged.")} className="text-primary">Acknowledge</button> : <span className="text-muted-foreground">Acknowledged</span>}
            </div>
          ))}
          {alerts.length === 0 && <p className="text-sm text-muted-foreground">No alerts.</p>}
        </div>
      </div>

      <VendorSettings vendors={vendors} onSaved={() => void reload()} />
    </div>
  );
}

function VendorSettings({ vendors, onSaved }: { vendors: CrawlVendorView[]; onSaved: () => void }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <h2 className="font-semibold">Vendor scans</h2>
      <p className="mt-1 text-sm text-muted-foreground">Inactive vendors are left out of the daily queue. A blank catalog URL uses the vendor website.</p>
      <div className="mt-4 space-y-3">
        {vendors.map((vendor) => <VendorRow key={vendor.id} vendor={vendor} onSaved={onSaved} />)}
      </div>
    </div>
  );
}

function VendorRow({ vendor, onSaved }: { vendor: CrawlVendorView; onSaved: () => void }) {
  const [catalogUrl, setCatalogUrl] = useState(vendor.catalogUrl);
  const [extractor, setExtractor] = useState(vendor.extractor);
  useEffect(() => {
    setCatalogUrl(vendor.catalogUrl);
    setExtractor(vendor.extractor);
  }, [vendor.catalogUrl, vendor.extractor]);
  async function save() {
    const parsed = parseVendorCrawl({ catalogUrl, extractor });
    if (!parsed.ok) return void toast.error(parsed.message);
    try {
      await saveVendorCrawl(vendor.id, parsed.catalogUrl, parsed.extractor);
      toast.success(`${vendor.name} saved`);
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save this vendor.");
    }
  }
  return (
    <div className="grid gap-2 border-t pt-3 md:grid-cols-[minmax(0,1fr)_160px_minmax(0,1.4fr)_auto] md:items-center">
      <div className="text-sm"><b>{vendor.name}</b> <span className="text-muted-foreground">{vendor.active ? "" : "· inactive"}</span></div>
      <select aria-label={`${vendor.name} extractor`} value={extractor} onChange={(event) => setExtractor(event.target.value)} className={field}>
        <option value="firecrawl">Firecrawl</option>
        <option value="playwright">Playwright</option>
      </select>
      <input aria-label={`${vendor.name} catalog URL`} value={catalogUrl} onChange={(event) => setCatalogUrl(event.target.value)} placeholder={vendor.website || "https://"} className={field} />
      <button onClick={() => void save()} className="rounded-lg bg-secondary px-3 py-2 text-sm font-medium">Save</button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-bold">{value}</p></div>;
}
