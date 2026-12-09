import { supabaseAdmin } from "@/lib/admin-db.server";
import { catalogOrigin, catalogPublishableKey } from "@/lib/public-db.server";
import { planObservations, type TrackedOffer } from "@/lib/crawl-match.ts";
import { fetchFirecrawlPage, pollPlaywrightRun, startPlaywrightRun } from "@/lib/crawl-fetch.ts";
import { parseCatalogText } from "@/lib/crawl-parse.ts";
import { copPerUsd } from "@/lib/fx.server.ts";
import { toPesoOffers } from "@/lib/fx.ts";
import {
  dueForEnqueue,
  holdClass,
  manualRetryAllowed,
  MAX_PAGES_PER_RUN,
  MAX_RUNS_PER_TICK,
  planAttemptResult,
  staleOfferAlert,
  STALE_AFTER_MS,
  utcDay,
  vendorCatalogUrl,
  type AlertDraft,
  type CrawlErrorClass,
  type CrawlExtractor,
} from "@/lib/crawl-policy.ts";

type QueryError = { message: string; code?: string };

type LooseQuery = PromiseLike<{ data: unknown; error: QueryError | null }> & {
  eq: (column: string, value: string | number | boolean | null) => LooseQuery;
  in: (column: string, values: string[]) => LooseQuery;
  is: (column: string, value: null) => LooseQuery;
  gte: (column: string, value: string) => LooseQuery;
  lt: (column: string, value: string) => LooseQuery;
  order: (column: string, options?: { ascending: boolean }) => LooseQuery;
  limit: (count: number) => LooseQuery;
  select: (columns: string) => LooseQuery;
  maybeSingle: () => Promise<{ data: unknown; error: QueryError | null }>;
};

type LooseDb = {
  from: (table: string) => {
    select: (columns: string) => LooseQuery;
    insert: (row: Record<string, unknown> | Record<string, unknown>[]) => LooseQuery;
    update: (row: Record<string, unknown>) => LooseQuery;
  };
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: QueryError | null }>;
};

type VendorRow = {
  id: string;
  name: string;
  website: string;
  catalogUrl: string | null;
  extractor: CrawlExtractor;
  isActive: boolean;
};

type RunRow = {
  id: string;
  vendorId: string;
  scanDate: string;
  status: string;
  attempt: number;
  extractor: CrawlExtractor;
  apifyRunId: string | null;
  nextRetryAt: string | null;
  startedAt: string | null;
};

export type TickResult = {
  enqueued: number;
  processed: number;
  polled: number;
  alerts: number;
};

const db = supabaseAdmin as unknown as LooseDb;

function publishableFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (supabaseKey.startsWith("sb_publishable_") && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

export async function requireAdmin(request: Request): Promise<{ userId: string } | Response> {
  const token = /^Bearer ([^\s]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return new Response("Unauthorized", { status: 401 });
  let url: string;
  let key: string;
  try {
    url = catalogOrigin();
    key = catalogPublishableKey();
  } catch {
    return new Response("Server configuration error", { status: 500 });
  }
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(url, key, {
    global: { fetch: publishableFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const user = await client.auth.getUser(token);
  if (user.error || !user.data.user) return new Response("Unauthorized", { status: 401 });
  const role = await db.from("user_roles").select("role").eq("user_id", user.data.user.id).eq("role", "admin").maybeSingle();
  check(role.error);
  if (!asRecord(role.data)) return new Response("Forbidden", { status: 403 });
  return { userId: user.data.user.id };
}

export async function runScheduledCrawl(options: { force: boolean }): Promise<TickResult> {
  const now = new Date();
  const schedule = await loadSchedule();
  let enqueued = 0;
  let alerts = 0;
  if (dueForEnqueue({ enabled: schedule.enabled, runHourUtc: schedule.runHourUtc, lastEnqueuedOn: schedule.lastEnqueuedOn, now, force: options.force })) {
    const queued = await enqueueDaily(now);
    enqueued = queued.enqueued;
    alerts += queued.alerts;
    const saved = await db.from("crawl_schedules").update({ last_enqueued_on: utcDay(now), updated_at: now.toISOString() }).eq("id", "daily");
    check(errorOf(saved));
  }
  const work = await listWork();
  let processed = 0;
  let polled = 0;
  for (const run of work) {
    if (processed + polled >= MAX_RUNS_PER_TICK) break;
    if (run.status === "running" && run.apifyRunId) {
      const raised = await pollRun(run, now);
      if (raised < 0) continue;
      alerts += raised;
      polled += 1;
      continue;
    }
    if (run.status === "running") {
      const started = run.startedAt ? new Date(run.startedAt).getTime() : 0;
      if (now.getTime() - started < 3 * 60 * 1000) continue;
      const vendor = await loadVendor(run.vendorId);
      if (!vendor) {
        await finishMissingVendor(run, now);
      } else {
        alerts += await finishRun(run, vendor, now, "fetch_timeout", "The scan stopped before it finished.", 0, 0, 0, 0);
      }
      processed += 1;
      continue;
    }
    if (run.status === "queued" || (run.status === "retrying" && retryDue(run, now))) {
      alerts += await processRun(run, now);
      processed += 1;
    }
  }
  return { enqueued, processed, polled, alerts };
}

export async function retryFailedRun(runId: string): Promise<{ message: string }> {
  const now = new Date();
  const loaded = await db.from("crawl_runs").select("id, vendor_id, scan_date, status, attempt, extractor, error_class").eq("id", runId).maybeSingle();
  check(loaded.error);
  const run = asRecord(loaded.data);
  if (!run) throw new CrawlError("That scan no longer exists.", 404);
  const status = text(run, "status");
  const attempt = numberValue(run["attempt"], 0);
  if (!manualRetryAllowed(status, attempt)) throw new CrawlError("This scan cannot be retried.", 400);
  const extractor = text(run, "extractor") === "playwright" || text(run, "error_class") === "parse_empty" ? "playwright" : "firecrawl";
  const nextAttempt = attempt + 1;
  const inserted = await db.from("crawl_runs").insert({
    vendor_id: text(run, "vendor_id"),
    scan_date: text(run, "scan_date"),
    status: "retrying",
    attempt: nextAttempt,
    extractor,
    next_retry_at: now.toISOString(),
  }).select("id, vendor_id, scan_date, status, attempt, extractor, apify_run_id, next_retry_at, started_at");
  if (inserted.error?.code === "23505") throw new CrawlError("A retry is already queued.", 409);
  check(inserted.error);
  const created = asRows(inserted.data)[0];
  if (!created) throw new CrawlError("The retry could not be queued.", 500);
  await processRun(toRun(created), now);
  return { message: "Retry started." };
}

export async function acknowledgeAlert(alertId: string, userId: string): Promise<void> {
  const updated = await db.from("crawl_alerts").update({
    acknowledged_at: new Date().toISOString(),
    acknowledged_by: userId,
  }).eq("id", alertId).is("acknowledged_at", null);
  check(updated.error);
}

export async function setScheduleEnabled(enabled: boolean): Promise<void> {
  const updated = await db.from("crawl_schedules").update({ enabled, updated_at: new Date().toISOString() }).eq("id", "daily");
  check(updated.error);
}

export class CrawlError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = status === 503 ? "CrawlUnavailable" : "CrawlError";
    this.status = status;
  }
}

async function loadSchedule(): Promise<{ enabled: boolean; runHourUtc: number; lastEnqueuedOn: string | null }> {
  const result = await db.from("crawl_schedules").select("enabled, run_hour_utc, last_enqueued_on").eq("id", "daily").maybeSingle();
  check(result.error);
  const row = asRecord(result.data);
  if (!row) throw new CrawlError("Price monitoring tables aren't available yet.", 503);
  return {
    enabled: row["enabled"] !== false,
    runHourUtc: numberValue(row["run_hour_utc"], 0),
    lastEnqueuedOn: typeof row["last_enqueued_on"] === "string" ? row["last_enqueued_on"] : null,
  };
}

async function enqueueDaily(now: Date): Promise<{ enqueued: number; alerts: number }> {
  const vendors = await loadVendors();
  const existing = await db.from("crawl_runs").select("vendor_id").eq("scan_date", utcDay(now)).limit(500);
  check(existing.error);
  const seen = new Set(asRows(existing.data).map((row) => text(row, "vendor_id")));
  let enqueued = 0;
  let alerts = 0;
  for (const vendor of vendors) {
    if (!vendor.isActive || seen.has(vendor.id)) continue;
    const catalog = vendorCatalogUrl(vendor);
    if (!catalog) {
      alerts += await raiseAlert(null, vendor.id, {
        severity: "critical",
        alertClass: "config_missing",
        message: `${vendor.name} has no https catalog URL, so it was not queued.`,
      }, now) ? 1 : 0;
      continue;
    }
    const inserted = await db.from("crawl_runs").insert({
      vendor_id: vendor.id,
      scan_date: utcDay(now),
      status: "queued",
      attempt: 1,
      extractor: vendor.extractor,
    });
    if (inserted.error?.code === "23505") continue;
    check(inserted.error);
    enqueued += 1;
  }
  return { enqueued, alerts };
}

async function listWork(): Promise<RunRow[]> {
  const result = await db.from("crawl_runs").select("id, vendor_id, scan_date, status, attempt, extractor, apify_run_id, next_retry_at, started_at").in("status", ["queued", "retrying", "running"]).order("created_at", { ascending: true }).limit(30);
  check(result.error);
  return asRows(result.data).map(toRun);
}

async function processRun(run: RunRow, now: Date): Promise<number> {
  const claimed = await db.from("crawl_runs").update({ status: "running", started_at: now.toISOString() }).eq("id", run.id).in("status", ["queued", "retrying"]).select("id");
  check(claimed.error);
  if (asRows(claimed.data).length === 0) return 0;
  try {
    return await runClaimed(run, now);
  } catch (error) {
    if (error instanceof CrawlError && error.status === 503) throw error;
    await db.from("crawl_runs").update({
      status: "failed",
      error_class: "apply_error",
      error_detail: "The scan stopped before it finished.",
      finished_at: now.toISOString(),
    }).eq("id", run.id).eq("status", "running");
    throw error;
  }
}

async function runClaimed(run: RunRow, now: Date): Promise<number> {
  const vendor = await loadVendor(run.vendorId);
  if (!vendor) return finishMissingVendor(run, now);
  const catalog = vendorCatalogUrl(vendor);
  if (!catalog) return finishRun(run, vendor, now, "config_missing", "No https catalog URL.", 0, 0, 0, 0);
  await log(run.id, "info", "run_started", `Started ${run.extractor} attempt ${run.attempt}.`, catalog);
  if (run.extractor === "playwright") return startBrowser(run, vendor, catalog, now);
  return readWithFirecrawl(run, vendor, catalog, now);
}

async function readWithFirecrawl(run: RunRow, vendor: VendorRow, catalog: string, now: Date): Promise<number> {
  const offers = await loadOffers(vendor.id);
  const first = await fetchFirecrawlPage(catalog, process.env["FIRECRAWL_API_KEY"], fetch);
  if (!first.ok) {
    await log(run.id, "error", "fetch_failed", first.detail, catalog);
    return finishRun(run, vendor, now, first.errorClass, first.detail, 1, 0, 0, 0);
  }
  let pagesAttempted = 1;
  let pagesOk = 0;
  let raws = parseCatalogText(first.text, first.url);
  if (raws.length > 0) pagesOk = 1;
  if (raws.length === 0) {
    for (const url of extraUrls(catalog, offers)) {
      if (pagesAttempted >= MAX_PAGES_PER_RUN) break;
      pagesAttempted += 1;
      const page = await fetchFirecrawlPage(url, process.env["FIRECRAWL_API_KEY"], fetch);
      if (!page.ok) {
        await log(run.id, "warn", "fetch_failed", page.detail, url);
        continue;
      }
      const parsed = parseCatalogText(page.text, page.url);
      if (parsed.length === 0) continue;
      pagesOk += 1;
      raws = raws.concat(parsed);
    }
  }
  if (raws.length === 0) return finishRun(run, vendor, now, "parse_empty", "No prices were found.", pagesAttempted, pagesOk, 0, 0);
  return applyAndFinish(run, vendor, now, offers, raws, pagesAttempted, pagesOk);
}

async function startBrowser(run: RunRow, vendor: VendorRow, catalog: string, now: Date): Promise<number> {
  const offers = await loadOffers(vendor.id);
  const urls = [catalog, ...extraUrls(catalog, offers)].slice(0, MAX_PAGES_PER_RUN);
  const started = await startPlaywrightRun(urls, process.env["APIFY_TOKEN"] || process.env["APIFY_API_KEY"], process.env["APIFY_ACTOR_ID"] ?? "apify~playwright-scraper", fetch);
  if (!started.ok) {
    await log(run.id, "error", "fetch_failed", started.detail, catalog);
    return finishRun(run, vendor, now, started.errorClass, started.detail, urls.length, 0, 0, 0);
  }
  const saved = await db.from("crawl_runs").update({ apify_run_id: started.runId, pages_attempted: urls.length }).eq("id", run.id);
  check(saved.error);
  await log(run.id, "info", "playwright_started", "Playwright run is in progress.", catalog);
  return 0;
}

async function pollRun(run: RunRow, now: Date): Promise<number> {
  const token = process.env["APIFY_TOKEN"];
  const vendor = await loadVendor(run.vendorId);
  if (!vendor) return finishMissingVendor(run, now);
  if (!token || !run.apifyRunId) return finishRun(run, vendor, now, "config_missing", "APIFY_TOKEN is not set.", 0, 0, 0, 0);
  const polled = await pollPlaywrightRun(run.apifyRunId, token, fetch);
  if (polled.state === "running") return -1;
  if (polled.state === "failed") {
    await log(run.id, "error", "fetch_failed", polled.detail, null);
    return finishRun(run, vendor, now, polled.errorClass, polled.detail, 1, 0, 0, 0);
  }
  const offers = await loadOffers(vendor.id);
  const raws = polled.pages.flatMap((page) => parseCatalogText(page.text, page.url));
  const pagesOk = polled.pages.filter((page) => parseCatalogText(page.text, page.url).length > 0).length;
  if (raws.length === 0) return finishRun(run, vendor, now, "parse_empty", "Playwright returned no prices.", polled.pages.length, pagesOk, 0, 0);
  return applyAndFinish(run, vendor, now, offers, raws, Math.max(polled.pages.length, 1), pagesOk);
}

async function applyAndFinish(run: RunRow, vendor: VendorRow, now: Date, offers: TrackedOffer[], raws: ReturnType<typeof parseCatalogText>, pagesAttempted: number, pagesOk: number): Promise<number> {
  const dollars = raws.filter((offer) => offer.currency === "USD" && offer.price != null).length;
  const rate = dollars > 0 ? await copPerUsd() : null;
  const priced = toPesoOffers(raws, rate);
  if (dollars > 0) {
    await log(run.id, rate == null ? "warn" : "info", "usd_converted", rate == null ? "Dollar prices were left out because the peso rate was unavailable." : `Converted ${dollars} dollar prices at ${rate} pesos per dollar.`, null);
  }
  const plans = planObservations(priced, offers);
  let held = 0;
  let updated = 0;
  let applyFailed = false;
  for (const plan of plans) {
    const observed = await db.from("crawl_observations").insert({
      run_id: run.id,
      vendor_id: vendor.id,
      source_url: plan.sourceUrl,
      product_name: plan.name,
      size_label: plan.sizeLabel,
      pack_count: plan.packCount,
      price: plan.price,
      currency: plan.currency,
      in_stock: plan.inStock,
      stock_signal: plan.stockSignal,
      match_method: plan.matchMethod,
      match_score: plan.matchScore,
      price_id: plan.priceId,
      action: plan.action,
      error_class: holdClass(plan.holdReason),
    });
    check(observed.error);
    if (plan.action === "hold") {
      held += 1;
      if (plan.holdReason === "price_jump") {
        await raiseAlert(run.id, vendor.id, {
          severity: "warning",
          alertClass: "price_jump",
          message: `${vendor.name} ${plan.name} moved to ${plan.price ?? "an unread price"} and was held for review.`,
        }, now);
      }
      continue;
    }
    if (!plan.touchChecked || !plan.priceId || plan.nextPrice == null) continue;
    const applied = await db.rpc("apply_crawled_offer", {
      _price_id: plan.priceId,
      _price: plan.nextPrice,
      _in_stock: plan.nextInStock ?? true,
      _set_stock: plan.nextInStock != null,
    });
    if (applied.error) {
      applyFailed = true;
      await log(run.id, "error", "apply_failed", applied.error.message.slice(0, 300), plan.sourceUrl);
      break;
    }
    if (plan.action === "update") updated += 1;
  }
  await log(run.id, "info", "run_checked", `Checked ${plans.length}, updated ${updated}, held ${held}.`, null);
  if (applyFailed) return finishRun(run, vendor, now, "apply_error", "A catalog write failed.", pagesAttempted, pagesOk, updated, held);
  return finishRun(run, vendor, now, null, "", pagesAttempted, pagesOk, updated, held);
}

async function finishRun(run: RunRow, vendor: VendorRow, now: Date, fetchError: CrawlErrorClass | null, detail: string, pagesAttempted: number, pagesOk: number, _updated: number, held: number): Promise<number> {
  const plan = planAttemptResult({
    extractor: run.extractor,
    attempt: run.attempt,
    fetchError,
    pagesAttempted,
    pagesOk,
    held,
    vendorName: vendor.name,
  });
  const saved = await db.from("crawl_runs").update({
    status: plan.status,
    pages_attempted: pagesAttempted,
    pages_ok: pagesOk,
    error_class: plan.errorClass,
    error_detail: detail ? detail.slice(0, 1000) : null,
    finished_at: now.toISOString(),
  }).eq("id", run.id).eq("status", "running");
  check(saved.error);
  let alerts = 0;
  for (const alert of plan.alerts) {
    alerts += await raiseAlert(run.id, vendor.id, alert, now) ? 1 : 0;
  }
  if (plan.retry && run.attempt < 3) {
    const retryAt = new Date(now.getTime() + plan.retry.delayMs).toISOString();
    const inserted = await db.from("crawl_runs").insert({
      vendor_id: vendor.id,
      scan_date: run.scanDate,
      status: "retrying",
      attempt: plan.retry.attempt,
      extractor: plan.retry.extractor,
      next_retry_at: retryAt,
    });
    if (inserted.error && inserted.error.code !== "23505") check(inserted.error);
    await log(run.id, "warn", "retry_scheduled", `Retry ${plan.retry.attempt} uses ${plan.retry.extractor}.`, null);
  }
  if (plan.status === "success" || plan.status === "partial") {
    const cutoff = new Date(now.getTime() - STALE_AFTER_MS).toISOString();
    const stale = await db.from("prices").select("id").eq("vendor_id", vendor.id).lt("last_checked_at", cutoff);
    check(stale.error);
    const alert = staleOfferAlert(vendor.name, asRows(stale.data).length);
    if (alert) alerts += await raiseAlert(run.id, vendor.id, alert, now) ? 1 : 0;
  }
  await log(run.id, plan.status === "failed" ? "error" : "info", "run_finished", `${vendor.name} finished as ${plan.status}.`, null);
  return alerts;
}

async function finishMissingVendor(run: RunRow, now: Date): Promise<number> {
  const saved = await db.from("crawl_runs").update({
    status: "failed",
    error_class: "config_missing",
    error_detail: "Vendor no longer exists.",
    finished_at: now.toISOString(),
  }).eq("id", run.id);
  check(saved.error);
  return 0;
}

async function loadVendors(): Promise<VendorRow[]> {
  const result = await db.from("vendors").select("id, name, website, is_active, catalog_url, crawl_extractor").eq("is_active", true).limit(200);
  check(result.error);
  return asRows(result.data).map(toVendor);
}

async function loadVendor(id: string): Promise<VendorRow | null> {
  const result = await db.from("vendors").select("id, name, website, is_active, catalog_url, crawl_extractor").eq("id", id).maybeSingle();
  check(result.error);
  const row = asRecord(result.data);
  return row ? toVendor(row) : null;
}

async function loadOffers(vendorId: string): Promise<TrackedOffer[]> {
  const result = await db.from("prices").select("id, product_id, size, size_mg, pack_count, price, in_stock, affiliate_url, products(name)").eq("vendor_id", vendorId).limit(200);
  check(result.error);
  return asRows(result.data).map((row) => ({
    id: text(row, "id"),
    productId: text(row, "product_id"),
    productName: embeddedName(row["products"]),
    size: text(row, "size"),
    sizeMg: row["size_mg"] == null ? null : numberValue(row["size_mg"], 0),
    packCount: numberValue(row["pack_count"], 1),
    price: numberValue(row["price"], 0),
    inStock: row["in_stock"] !== false,
    affiliateUrl: text(row, "affiliate_url"),
  }));
}

async function raiseAlert(runId: string | null, vendorId: string, alert: AlertDraft, now: Date): Promise<boolean> {
  const existing = await db.from("crawl_alerts").select("id").eq("vendor_id", vendorId).eq("alert_class", alert.alertClass).is("acknowledged_at", null).gte("created_at", `${utcDay(now)}T00:00:00.000Z`).limit(1);
  check(existing.error);
  if (asRows(existing.data).length > 0) return false;
  const inserted = await db.from("crawl_alerts").insert({
    run_id: runId,
    vendor_id: vendorId,
    severity: alert.severity,
    alert_class: alert.alertClass,
    message: alert.message.slice(0, 500),
  });
  check(inserted.error);
  return true;
}

async function log(runId: string, level: "info" | "warn" | "error", event: string, message: string, sourceUrl: string | null): Promise<void> {
  const inserted = await db.from("crawl_logs").insert({
    run_id: runId,
    level,
    event: event.slice(0, 40),
    message: message.slice(0, 500),
    source_url: sourceUrl ? sourceUrl.slice(0, 2000) : null,
  });
  check(inserted.error);
}

function extraUrls(catalog: string, offers: TrackedOffer[]): string[] {
  const urls: string[] = [];
  for (const offer of offers) {
    if (urls.length >= MAX_PAGES_PER_RUN - 1) break;
    if (!offer.affiliateUrl.startsWith("https://")) continue;
    if (sameTarget(catalog, offer.affiliateUrl) || urls.some((url) => sameTarget(url, offer.affiliateUrl))) continue;
    urls.push(offer.affiliateUrl);
  }
  return urls;
}

function sameTarget(left: string, right: string): boolean {
  try {
    const a = new URL(left);
    const b = new URL(right);
    return a.host === b.host && a.pathname.replace(/\/+$/, "") === b.pathname.replace(/\/+$/, "");
  } catch {
    return left === right;
  }
}

function retryDue(run: RunRow, now: Date): boolean {
  if (!run.nextRetryAt) return true;
  return new Date(run.nextRetryAt).getTime() <= now.getTime();
}

function toRun(row: Record<string, unknown>): RunRow {
  return {
    id: text(row, "id"),
    vendorId: text(row, "vendor_id"),
    scanDate: text(row, "scan_date"),
    status: text(row, "status"),
    attempt: numberValue(row["attempt"], 1),
    extractor: text(row, "extractor") === "playwright" ? "playwright" : "firecrawl",
    apifyRunId: typeof row["apify_run_id"] === "string" ? row["apify_run_id"] : null,
    nextRetryAt: typeof row["next_retry_at"] === "string" ? row["next_retry_at"] : null,
    startedAt: typeof row["started_at"] === "string" ? row["started_at"] : null,
  };
}

function toVendor(row: Record<string, unknown>): VendorRow {
  return {
    id: text(row, "id"),
    name: text(row, "name"),
    website: text(row, "website"),
    catalogUrl: typeof row["catalog_url"] === "string" ? row["catalog_url"] : null,
    extractor: text(row, "crawl_extractor") === "playwright" ? "playwright" : "firecrawl",
    isActive: row["is_active"] !== false,
  };
}

function embeddedName(value: unknown): string {
  if (Array.isArray(value)) return embeddedName(value[0]);
  if (value && typeof value === "object" && typeof (value as { name?: unknown }).name === "string") return (value as { name: string }).name;
  return "";
}

function asRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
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

function errorOf(result: { error: QueryError | null }): QueryError | null {
  return result.error;
}

function check(error: QueryError | null): void {
  if (!error) return;
  console.error(error.message);
  if (error.code === "PGRST205" || error.code === "42P01" || error.code === "PGRST204" || error.code === "PGRST202") {
    throw new CrawlError("Price monitoring tables aren't available yet.", 503);
  }
  throw new CrawlError("The scan could not be completed.", 500);
}

function isAdminResponse(value: { userId: string } | Response): value is Response {
  return value instanceof Response;
}

export { isAdminResponse };
