import { supabase } from "@/integrations/supabase/client";

type QueryError = { message: string; code?: string };

type LooseQuery = PromiseLike<{ data: unknown; error: QueryError | null }> & {
  eq: (column: string, value: string | boolean | null) => LooseQuery;
  order: (column: string, options?: { ascending: boolean }) => LooseQuery;
  limit: (count: number) => LooseQuery;
};

type LooseClient = {
  from: (table: string) => {
    select: (columns: string) => LooseQuery;
    update: (row: Record<string, unknown>) => { eq: (column: string, value: string) => Promise<{ error: QueryError | null }> };
  };
};

const client = supabase as unknown as LooseClient;

export type CrawlRunView = {
  id: string;
  vendorName: string;
  scanDate: string;
  status: string;
  attempt: number;
  extractor: string;
  pagesAttempted: number;
  pagesOk: number;
  errorClass: string | null;
  errorDetail: string | null;
  finishedAt: string | null;
};

export type CrawlLogView = {
  id: number;
  level: string;
  event: string;
  message: string;
  sourceUrl: string | null;
  createdAt: string;
};

export type CrawlAlertView = {
  id: string;
  vendorName: string;
  severity: string;
  alertClass: string;
  message: string;
  createdAt: string;
  open: boolean;
};

export type CrawlScheduleView = {
  enabled: boolean;
  runHourUtc: number;
  lastEnqueuedOn: string | null;
};

export type CrawlVendorView = {
  id: string;
  name: string;
  website: string;
  catalogUrl: string;
  extractor: string;
  active: boolean;
};

export function crawlTableMissing(error: QueryError | null): boolean {
  if (!error) return false;
  return error.code === "PGRST205" || error.code === "42P01" || error.code === "PGRST204" || /schema cache/i.test(error.message);
}

export async function loadCrawlDashboard(): Promise<{
  schedule: CrawlScheduleView;
  runs: CrawlRunView[];
  alerts: CrawlAlertView[];
  vendors: CrawlVendorView[];
}> {
  const [schedule, runs, alerts, vendors] = await Promise.all([
    client.from("crawl_schedules").select("enabled, run_hour_utc, last_enqueued_on").eq("id", "daily").limit(1),
    client.from("crawl_runs").select("id, scan_date, status, attempt, extractor, pages_attempted, pages_ok, error_class, error_detail, finished_at, vendors(name)").order("created_at", { ascending: false }).limit(40),
    client.from("crawl_alerts").select("id, severity, alert_class, message, created_at, acknowledged_at, vendors(name)").order("created_at", { ascending: false }).limit(40),
    client.from("vendors").select("id, name, website, is_active, catalog_url, crawl_extractor").order("name", { ascending: true }).limit(100),
  ]);
  const missing = [schedule.error, runs.error, alerts.error, vendors.error].find((error) => crawlTableMissing(error));
  if (missing) {
    const error = new Error("Price monitoring tables aren't available yet.");
    error.name = "CrawlUnavailable";
    throw error;
  }
  const failed = schedule.error ?? runs.error ?? alerts.error ?? vendors.error;
  if (failed) throw new Error(failed.message);
  const scheduleRow = asRows(schedule.data)[0];
  if (!scheduleRow) {
    const error = new Error("Price monitoring tables aren't available yet.");
    error.name = "CrawlUnavailable";
    throw error;
  }
  return {
    schedule: {
      enabled: scheduleRow?.["enabled"] !== false,
      runHourUtc: numberValue(scheduleRow?.["run_hour_utc"], 0),
      lastEnqueuedOn: typeof scheduleRow?.["last_enqueued_on"] === "string" ? scheduleRow["last_enqueued_on"] : null,
    },
    runs: asRows(runs.data).map((row) => ({
      id: text(row, "id"),
      vendorName: embeddedName(row["vendors"]),
      scanDate: text(row, "scan_date"),
      status: text(row, "status"),
      attempt: numberValue(row["attempt"], 1),
      extractor: text(row, "extractor"),
      pagesAttempted: numberValue(row["pages_attempted"], 0),
      pagesOk: numberValue(row["pages_ok"], 0),
      errorClass: typeof row["error_class"] === "string" ? row["error_class"] : null,
      errorDetail: typeof row["error_detail"] === "string" ? row["error_detail"] : null,
      finishedAt: typeof row["finished_at"] === "string" ? row["finished_at"] : null,
    })),
    alerts: asRows(alerts.data).map((row) => ({
      id: text(row, "id"),
      vendorName: embeddedName(row["vendors"]),
      severity: text(row, "severity"),
      alertClass: text(row, "alert_class"),
      message: text(row, "message"),
      createdAt: text(row, "created_at"),
      open: row["acknowledged_at"] == null,
    })),
    vendors: asRows(vendors.data).map((row) => ({
      id: text(row, "id"),
      name: text(row, "name"),
      website: text(row, "website"),
      catalogUrl: typeof row["catalog_url"] === "string" ? row["catalog_url"] : "",
      extractor: text(row, "crawl_extractor") === "playwright" ? "playwright" : "firecrawl",
      active: row["is_active"] !== false,
    })),
  };
}

export async function loadRunDetail(runId: string): Promise<{ logs: CrawlLogView[]; observations: { id: string; name: string; action: string; price: string; detail: string }[] }> {
  const [logs, observations] = await Promise.all([
    client.from("crawl_logs").select("id, level, event, message, source_url, created_at").eq("run_id", runId).order("id", { ascending: true }).limit(80),
    client.from("crawl_observations").select("id, product_name, action, price, currency, error_class, stock_signal").eq("run_id", runId).order("created_at", { ascending: true }).limit(40),
  ]);
  if (logs.error) throw new Error(logs.error.message);
  if (observations.error) throw new Error(observations.error.message);
  return {
    logs: asRows(logs.data).map((row) => ({
      id: numberValue(row["id"], 0),
      level: text(row, "level"),
      event: text(row, "event"),
      message: text(row, "message"),
      sourceUrl: typeof row["source_url"] === "string" ? row["source_url"] : null,
      createdAt: text(row, "created_at"),
    })),
    observations: asRows(observations.data).map((row) => ({
      id: text(row, "id"),
      name: text(row, "product_name"),
      action: text(row, "action"),
      price: row["price"] == null ? "" : `${row["currency"] ?? "USD"} ${row["price"]}`,
      detail: typeof row["error_class"] === "string" ? row["error_class"] : text(row, "stock_signal"),
    })),
  };
}

export async function saveVendorCrawl(id: string, catalogUrl: string | null, extractor: string): Promise<void> {
  const updated = await client.from("vendors").update({ catalog_url: catalogUrl, crawl_extractor: extractor }).eq("id", id);
  if (updated.error) throw new Error(updated.error.message);
}

function asRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
}

function embeddedName(value: unknown): string {
  if (Array.isArray(value)) return embeddedName(value[0]);
  if (value && typeof value === "object" && typeof (value as { name?: unknown }).name === "string") return (value as { name: string }).name;
  return "Unknown";
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}

function numberValue(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
