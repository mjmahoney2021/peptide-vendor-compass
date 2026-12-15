import { classifyFetch, type FetchFailure } from "./crawl-parse.ts";

export type PageResult =
  | { ok: true; url: string; status: number; text: string }
  | { ok: false; url: string; errorClass: FetchFailure | "config_missing"; detail: string; status: number | null; text: string };

const FIRECRAWL_URL = "https://api.firecrawl.dev/v2/scrape";
const PAGE_FUNCTION = `async function pageFunction(context) {
  const { page, request } = context;
  let text = "";
  try {
    text = await page.locator("body").innerText({ timeout: 8000 });
  } catch (error) {
    text = "";
  }
  return { url: request.url, text: String(text).slice(0, 40000) };
}`;

export async function fetchFirecrawlPage(url: string, apiKey: string | undefined, fetchImpl: typeof fetch, timeoutMs = 20_000): Promise<PageResult> {
  if (!apiKey) {
    return { ok: false, url, errorClass: "config_missing", detail: "FIRECRAWL_API_KEY is not set.", status: null, text: "" };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs + 5_000);
  try {
    const response = await fetchImpl(FIRECRAWL_URL, {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        formats: ["markdown"],
        timeout: timeoutMs,
        onlyMainContent: true,
        location: { country: "CO", languages: ["es"] },
        proxy: "basic",
      }),
    });
    const body = await response.json().catch(() => null) as { data?: { markdown?: unknown; metadata?: { statusCode?: unknown } }; error?: unknown } | null;
    if (response.status === 401 || response.status === 402) {
      return { ok: false, url, errorClass: "config_missing", detail: "Firecrawl rejected the API key.", status: response.status, text: "" };
    }
    if (!response.ok) {
      const failure = response.status === 403 || response.status === 429 ? "fetch_blocked" : "fetch_timeout";
      return { ok: false, url, errorClass: failure, detail: `Firecrawl returned ${response.status}.`, status: response.status, text: "" };
    }
    const markdown = typeof body?.data?.markdown === "string" ? body.data.markdown : "";
    const pageStatus = typeof body?.data?.metadata?.statusCode === "number" ? body.data.metadata.statusCode : response.status;
    const failure = classifyFetch({ status: pageStatus, text: markdown, timedOut: false, pageUrl: url });
    if (failure && failure !== "parse_empty") {
      return { ok: false, url, errorClass: failure, detail: `Catalog page returned ${pageStatus}.`, status: pageStatus, text: markdown.slice(0, 500) };
    }
    return { ok: true, url, status: pageStatus, text: markdown };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return { ok: false, url, errorClass: "fetch_timeout", detail: timedOut ? "Firecrawl timed out." : "Firecrawl request failed.", status: null, text: "" };
  } finally {
    clearTimeout(timer);
  }
}

export async function startPlaywrightRun(urls: string[], token: string | undefined, actorId: string, fetchImpl: typeof fetch): Promise<{ ok: true; runId: string } | { ok: false; errorClass: "config_missing" | "fetch_timeout" | "fetch_blocked"; detail: string }> {
  if (!token) return { ok: false, errorClass: "config_missing", detail: "APIFY_TOKEN or APIFY_API_KEY is not set." };
  const actor = actorId.replaceAll("/", "~");
  try {
    const response = await fetchImpl(`https://api.apify.com/v2/acts/${encodeURIComponent(actor)}/runs`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        startUrls: urls.map((url) => ({ url })),
        maxRequestsPerCrawl: urls.length,
        pageFunction: PAGE_FUNCTION,
        proxyConfiguration: { useApifyProxy: false },
      }),
    });
    const body = await response.json().catch(() => null) as { data?: { id?: unknown } } | null;
    const runId = typeof body?.data?.id === "string" ? body.data.id : "";
    if (!response.ok || !runId) {
      const errorClass = response.status === 401 || response.status === 402 ? "config_missing" : response.status === 403 ? "fetch_blocked" : "fetch_timeout";
      return { ok: false, errorClass, detail: `Apify returned ${response.status}.` };
    }
    return { ok: true, runId };
  } catch {
    return { ok: false, errorClass: "fetch_timeout", detail: "Apify request failed." };
  }
}

export type PlaywrightPoll =
  | { state: "running" }
  | { state: "done"; pages: { url: string; text: string }[] }
  | { state: "failed"; errorClass: "fetch_timeout" | "fetch_blocked"; detail: string };

export async function pollPlaywrightRun(runId: string, token: string, fetchImpl: typeof fetch): Promise<PlaywrightPoll> {
  try {
    const response = await fetchImpl(`https://api.apify.com/v2/actor-runs/${encodeURIComponent(runId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json().catch(() => null) as { data?: { status?: unknown } } | null;
    const status = typeof body?.data?.status === "string" ? body.data.status : "";
    if (!response.ok) return { state: "failed", errorClass: response.status === 403 ? "fetch_blocked" : "fetch_timeout", detail: `Apify returned ${response.status}.` };
    if (status === "READY" || status === "RUNNING") return { state: "running" };
    if (status !== "SUCCEEDED") {
      const errorClass = status === "TIMED-OUT" || status === "FAILED" ? "fetch_timeout" : "fetch_blocked";
      return { state: "failed", errorClass, detail: `Playwright run ${status || "ended"}.` };
    }
    const items = await fetchImpl(`https://api.apify.com/v2/actor-runs/${encodeURIComponent(runId)}/dataset/items`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const rows = await items.json().catch(() => null) as unknown;
    return { state: "done", pages: datasetPages(rows) };
  } catch {
    return { state: "failed", errorClass: "fetch_timeout", detail: "Apify poll failed." };
  }
}

function datasetPages(rows: unknown): { url: string; text: string }[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const record = row as Record<string, unknown>;
    const url = typeof record["url"] === "string" ? record["url"] : "";
    const text = typeof record["text"] === "string" ? record["text"] : "";
    if (!url || !text) return [];
    return [{ url, text }];
  });
}
