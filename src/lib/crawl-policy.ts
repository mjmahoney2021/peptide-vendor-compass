export type CrawlExtractor = "firecrawl" | "playwright";

export type CrawlErrorClass =
  | "fetch_timeout"
  | "fetch_blocked"
  | "parse_empty"
  | "parse_ambiguous"
  | "stock_unknown"
  | "match_unresolved"
  | "price_jump"
  | "currency"
  | "apply_error"
  | "config_missing";

export type AlertDraft = {
  severity: "warning" | "critical";
  alertClass: string;
  message: string;
};

export type AttemptPlan = {
  status: "success" | "partial" | "failed";
  errorClass: CrawlErrorClass | null;
  retry: { extractor: CrawlExtractor; attempt: number; delayMs: number } | null;
  alerts: AlertDraft[];
};

export const RETRY_DELAY_MS = 2 * 60 * 60 * 1000;
export const MAX_AUTO_ATTEMPTS = 2;
export const MAX_ATTEMPTS = 3;
export const STALE_AFTER_MS = 36 * 60 * 60 * 1000;
export const SUCCESS_RATIO = 0.9;
export const MAX_RUNS_PER_TICK = 4;
export const MAX_PAGES_PER_RUN = 2;

const HOLD_CLASS: Record<string, CrawlErrorClass> = {
  price_jump: "price_jump",
  currency: "currency",
  unmatched: "match_unresolved",
  ambiguous: "parse_ambiguous",
};

export function holdClass(reason: string | null): CrawlErrorClass | null {
  if (!reason) return null;
  return HOLD_CLASS[reason] ?? null;
}

export function planAttemptResult(input: {
  extractor: CrawlExtractor;
  attempt: number;
  fetchError: CrawlErrorClass | null;
  pagesAttempted: number;
  pagesOk: number;
  held: number;
  vendorName: string;
}): AttemptPlan {
  const vendor = input.vendorName;
  if (input.fetchError === "fetch_blocked" || input.fetchError === "config_missing") {
    return {
      status: "failed",
      errorClass: input.fetchError,
      retry: null,
      alerts: [critical(input.fetchError, vendor, input.fetchError === "fetch_blocked"
        ? `${vendor} blocked the scan. Stock and price were left unchanged.`
        : `${vendor} scan is missing its extractor configuration.`)],
    };
  }
  if (input.fetchError === "fetch_timeout" || input.fetchError === "apply_error") {
    if (input.attempt < MAX_AUTO_ATTEMPTS) {
      return {
        status: "failed",
        errorClass: input.fetchError,
        retry: { extractor: input.extractor, attempt: input.attempt + 1, delayMs: RETRY_DELAY_MS },
        alerts: [warning("retry_scheduled", `${vendor} hit ${input.fetchError}. A retry is scheduled in 2 hours.`)],
      };
    }
    return {
      status: "failed",
      errorClass: input.fetchError,
      retry: null,
      alerts: [critical(input.fetchError, vendor, `${vendor} failed again with ${input.fetchError}.`)],
    };
  }
  if (input.fetchError === "parse_empty") {
    if (input.extractor === "firecrawl" && input.attempt < MAX_AUTO_ATTEMPTS) {
      return {
        status: "failed",
        errorClass: "parse_empty",
        retry: { extractor: "playwright", attempt: input.attempt + 1, delayMs: 0 },
        alerts: [warning("playwright_escalation", `${vendor} returned no price. The next attempt uses Playwright.`)],
      };
    }
    return {
      status: "failed",
      errorClass: "parse_empty",
      retry: null,
      alerts: [critical("parse_empty", vendor, `${vendor} returned no price.`)],
    };
  }
  const ratio = input.pagesAttempted === 0 ? 1 : input.pagesOk / input.pagesAttempted;
  const alerts: AlertDraft[] = [];
  if (input.pagesAttempted > 0 && ratio < SUCCESS_RATIO) {
    alerts.push(warning("success_rate", `${vendor} checked ${input.pagesOk} of ${input.pagesAttempted} pages.`));
  }
  if (input.held > 0) {
    alerts.push(warning("review_hold", `${vendor} has ${input.held} offer${input.held === 1 ? "" : "s"} waiting for review.`));
  }
  const partial = input.held > 0 || (input.pagesAttempted > 0 && input.pagesOk < input.pagesAttempted);
  return { status: partial ? "partial" : "success", errorClass: null, retry: null, alerts };
}

export function manualRetryAllowed(status: string, attempt: number): boolean {
  return (status === "failed" || status === "partial") && attempt < MAX_ATTEMPTS;
}

export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function dueForEnqueue(input: { enabled: boolean; runHourUtc: number; lastEnqueuedOn: string | null; now: Date; force: boolean }): boolean {
  if (input.force) return true;
  if (!input.enabled) return false;
  if (input.now.getUTCHours() < input.runHourUtc) return false;
  return input.lastEnqueuedOn !== utcDay(input.now);
}

export function parseVendorCrawl(input: { catalogUrl: string; extractor: string }): { ok: true; catalogUrl: string | null; extractor: CrawlExtractor } | { ok: false; message: string } {
  const extractor = input.extractor === "playwright" ? "playwright" : input.extractor === "firecrawl" ? "firecrawl" : null;
  if (!extractor) return { ok: false, message: "Choose Firecrawl or Playwright." };
  const catalogUrl = input.catalogUrl.trim();
  if (!catalogUrl) return { ok: true, catalogUrl: null, extractor };
  if (!catalogUrl.startsWith("https://") || catalogUrl.length > 2000) return { ok: false, message: "Catalog URL must start with https://." };
  return { ok: true, catalogUrl, extractor };
}

export function vendorCatalogUrl(vendor: { website: string; catalogUrl: string | null }): string | null {
  const candidate = (vendor.catalogUrl ?? "").trim() || vendor.website.trim();
  if (!candidate.startsWith("https://")) return null;
  try {
    return new URL(candidate).toString();
  } catch {
    return null;
  }
}

export function staleOfferAlert(vendorName: string, staleCount: number): AlertDraft | null {
  if (staleCount < 1) return null;
  return warning("offers_stale", `${vendorName} has ${staleCount} offer${staleCount === 1 ? "" : "s"} not checked in 36 hours.`);
}

function warning(alertClass: string, message: string): AlertDraft {
  return { severity: "warning", alertClass, message: message.slice(0, 500) };
}

function critical(alertClass: string, _vendor: string, message: string): AlertDraft {
  return { severity: "critical", alertClass, message: message.slice(0, 500) };
}
