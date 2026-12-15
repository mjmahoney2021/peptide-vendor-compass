import { describe, expect, it } from "vitest";
import { fetchFirecrawlPage, pollPlaywrightRun, startPlaywrightRun } from "../lib/crawl-fetch.ts";
import { planObservations } from "../lib/crawl-match.ts";
import { classifyFetch, parseCatalogText } from "../lib/crawl-parse.ts";
import { dueForEnqueue, manualRetryAllowed, parseVendorCrawl, planAttemptResult, RETRY_DELAY_MS } from "../lib/crawl-policy.ts";

const page = [
  "[BPC-157](https://example.com/northpeak/bpc-157)",
  "5mg",
  "$42.00",
  "In stock",
  "TB-500 10mg",
  "$55.00",
  "Sold out",
].join("\n");

const offer = {
  id: "price-1",
  productId: "product-1",
  productName: "BPC-157",
  size: "5mg",
  sizeMg: 5,
  packCount: 1,
  price: 42,
  inStock: true,
  affiliateUrl: "https://example.com/northpeak/bpc-157",
};

describe("catalog parsing", () => {
  it("reads price, size, stock, and the product link", () => {
    const offers = parseCatalogText(page, "https://example.com/northpeak");
    expect(offers).toEqual([
      expect.objectContaining({ name: "BPC-157", sizeMg: 5, price: 42, currency: "USD", inStock: true, stockSignal: "in_stock", url: "https://example.com/northpeak/bpc-157" }),
      expect.objectContaining({ name: "TB-500 10mg", sizeMg: 10, price: 55, inStock: false, stockSignal: "out_of_stock" }),
    ]);
  });

  it("reads a Colombian peso price with dot thousands", () => {
    const offers = parseCatalogText("BPC-157 10mg\n$380.000", "https://pepti2.co/productos");
    expect(offers[0]).toMatchObject({ name: "BPC-157 10mg", price: 380000, currency: "COP" });
  });

  it("keeps the peso price and ignores the approximate dollar line", () => {
    const offers = parseCatalogText("Semaglutida\n$105 USD\n$\u00a0370.000\n10 mg", "https://pepti2.co/productos");
    expect(offers).toEqual([expect.objectContaining({ name: "Semaglutida", price: 370000, currency: "COP", sizeMg: 10 })]);
  });

  it("reads comma thousands as pesos", () => {
    const offers = parseCatalogText("Retatrutide 10mg\n$379,000.00", "https://lorphionlabs.com");
    expect(offers[0]).toMatchObject({ price: 379000, currency: "COP" });
  });

  it("keeps a dollar price when the shop does not post pesos", () => {
    const offers = parseCatalogText("Tirzepatide 10mg\n$64.00", "https://peptidoscolombia.com");
    expect(offers[0]).toMatchObject({ price: 64, currency: "USD" });
  });

  it("treats a challenge page with no price as blocked", () => {
    expect(classifyFetch({ status: 200, text: "Just a moment while we verify your browser", timedOut: false, pageUrl: "https://example.com" })).toBe("fetch_blocked");
    expect(classifyFetch({ status: null, text: "", timedOut: true, pageUrl: "https://example.com" })).toBe("fetch_timeout");
  });
});

describe("offer decisions", () => {
  it("keeps stock when the page does not say, and holds a large price jump", () => {
    const same = planObservations([{ name: "BPC-157", sizeLabel: "5mg", sizeMg: 5, packCount: 1, price: 42, currency: "USD", inStock: null, stockSignal: "unknown", url: offer.affiliateUrl }], [offer]);
    expect(same[0]).toMatchObject({ action: "unchanged", nextPrice: 42, nextInStock: null, touchChecked: true });

    const moved = planObservations([{ name: "BPC-157", sizeLabel: "5mg", sizeMg: 5, packCount: 1, price: 50, currency: "USD", inStock: null, stockSignal: "unknown", url: null }], [offer]);
    expect(moved[0]).toMatchObject({ action: "update", nextPrice: 50, nextInStock: null, matchMethod: "name" });

    const jump = planObservations([{ name: "BPC-157", sizeLabel: "5mg", sizeMg: 5, packCount: 1, price: 90, currency: "USD", inStock: true, stockSignal: "in_stock", url: offer.affiliateUrl }], [offer]);
    expect(jump[0]).toMatchObject({ action: "hold", holdReason: "price_jump", touchChecked: false });
  });

  it("does not write a 10mg price onto the 5mg offer", () => {
    const plans = planObservations([{ name: "BPC-157", sizeLabel: "10mg", sizeMg: 10, packCount: 1, price: 70, currency: "USD", inStock: true, stockSignal: "in_stock", url: offer.affiliateUrl }], [offer]);
    expect(plans[0]).toMatchObject({ action: "hold", holdReason: "unmatched", touchChecked: false });
  });

  it("updates a peso price and holds euros", () => {
    const listed = { ...offer, price: 350000 };
    const cop = planObservations([{ name: "BPC-157", sizeLabel: "5mg", sizeMg: 5, packCount: 1, price: 380000, currency: "COP", inStock: true, stockSignal: "in_stock", url: null }], [listed]);
    expect(cop[0]).toMatchObject({ action: "update", nextPrice: 380000 });
    const euro = planObservations([{ name: "BPC-157", sizeLabel: "5mg", sizeMg: 5, packCount: 1, price: 40, currency: "EUR", inStock: true, stockSignal: "in_stock", url: null }], [offer]);
    expect(euro[0]).toMatchObject({ action: "hold", holdReason: "currency" });
  });

  it("holds a second conflicting price for the same offer", () => {
    const raw = { name: "BPC-157", sizeLabel: "5mg", sizeMg: 5, packCount: 1, price: 42, currency: "USD", inStock: true, stockSignal: "in_stock" as const, url: offer.affiliateUrl };
    const plans = planObservations([raw, { ...raw, price: 40 }], [offer]);
    expect(plans[1]).toMatchObject({ action: "hold", holdReason: "ambiguous" });
  });
});

describe("retries and schedule", () => {
  it("retries timeouts once and escalates an empty Firecrawl page to Playwright", () => {
    const timeout = planAttemptResult({ extractor: "firecrawl", attempt: 1, fetchError: "fetch_timeout", pagesAttempted: 1, pagesOk: 0, held: 0, vendorName: "Northpeak" });
    expect(timeout.retry).toEqual({ extractor: "firecrawl", attempt: 2, delayMs: RETRY_DELAY_MS });
    expect(planAttemptResult({ extractor: "firecrawl", attempt: 2, fetchError: "fetch_timeout", pagesAttempted: 1, pagesOk: 0, held: 0, vendorName: "Northpeak" }).retry).toBeNull();

    const empty = planAttemptResult({ extractor: "firecrawl", attempt: 1, fetchError: "parse_empty", pagesAttempted: 1, pagesOk: 0, held: 0, vendorName: "Northpeak" });
    expect(empty.retry).toEqual({ extractor: "playwright", attempt: 2, delayMs: 0 });
    expect(planAttemptResult({ extractor: "playwright", attempt: 1, fetchError: "parse_empty", pagesAttempted: 1, pagesOk: 0, held: 0, vendorName: "Northpeak" }).retry).toBeNull();

    const blocked = planAttemptResult({ extractor: "firecrawl", attempt: 1, fetchError: "fetch_blocked", pagesAttempted: 1, pagesOk: 0, held: 0, vendorName: "Northpeak" });
    expect(blocked.status).toBe("failed");
    expect(blocked.retry).toBeNull();
    expect(blocked.alerts[0]?.severity).toBe("critical");
  });

  it("alerts when fewer than 90 percent of pages are readable", () => {
    const partial = planAttemptResult({ extractor: "firecrawl", attempt: 1, fetchError: null, pagesAttempted: 4, pagesOk: 1, held: 0, vendorName: "Northpeak" });
    expect(partial.status).toBe("partial");
    expect(partial.alerts.map((alert) => alert.alertClass)).toContain("success_rate");
  });

  it("queues the daily scan after the configured hour and lets an admin run it early", () => {
    const morning = new Date("2026-12-07T05:00:00.000Z");
    expect(dueForEnqueue({ enabled: true, runHourUtc: 6, lastEnqueuedOn: null, now: morning, force: false })).toBe(false);
    expect(dueForEnqueue({ enabled: true, runHourUtc: 6, lastEnqueuedOn: null, now: new Date("2026-12-07T06:00:00.000Z"), force: false })).toBe(true);
    expect(dueForEnqueue({ enabled: false, runHourUtc: 0, lastEnqueuedOn: null, now: morning, force: true })).toBe(true);
    expect(dueForEnqueue({ enabled: true, runHourUtc: 0, lastEnqueuedOn: "2026-12-07", now: morning, force: false })).toBe(false);
    expect(manualRetryAllowed("failed", 2)).toBe(true);
    expect(manualRetryAllowed("failed", 3)).toBe(false);
    expect(parseVendorCrawl({ catalogUrl: "http://example.com", extractor: "firecrawl" })).toEqual({ ok: false, message: "Catalog URL must start with https://." });
  });
});

describe("extractor clients", () => {
  it("asks Firecrawl for markdown and reports a missing key without calling the network", async () => {
    let called = false;
    const missing = await fetchFirecrawlPage("https://example.com/northpeak", undefined, async () => {
      called = true;
      return new Response("");
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.errorClass).toBe("config_missing");
    expect(called).toBe(false);

    const ok = await fetchFirecrawlPage("https://example.com/northpeak", "fc-test", async (url, init) => {
      expect(String(url)).toBe("https://api.firecrawl.dev/v2/scrape");
      const body = JSON.parse(String(init?.body));
      expect(body.location).toEqual({ country: "CO", languages: ["es"] });
      expect(body.proxy).toBe("basic");
      return new Response(JSON.stringify({ data: { markdown: page, metadata: { statusCode: 200 } } }), { status: 200 });
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(parseCatalogText(ok.text, ok.url)[0]?.name).toBe("BPC-157");

    const denied = await fetchFirecrawlPage("https://example.com/northpeak", "fc-test", async () => new Response("{}", { status: 401 }));
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.errorClass).toBe("config_missing");
  });

  it("starts and polls an Apify Playwright run", async () => {
    const missing = await startPlaywrightRun(["https://example.com/northpeak"], undefined, "apify~playwright-scraper", async () => new Response(""));
    expect(missing.ok).toBe(false);

    const started = await startPlaywrightRun(["https://example.com/northpeak"], "token", "apify/playwright-scraper", async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      expect(body.startUrls).toEqual([{ url: "https://example.com/northpeak" }]);
      expect(body.proxyConfiguration.useApifyProxy).toBe(false);
      expect(String(body.pageFunction)).toContain("innerText");
      return new Response(JSON.stringify({ data: { id: "run-1" } }), { status: 201 });
    });
    expect(started).toEqual({ ok: true, runId: "run-1" });

    const running = await pollPlaywrightRun("run-1", "token", async () => new Response(JSON.stringify({ data: { status: "RUNNING" } }), { status: 200 }));
    expect(running).toEqual({ state: "running" });

    const done = await pollPlaywrightRun("run-1", "token", async (url) => {
      if (String(url).includes("dataset")) return new Response(JSON.stringify([{ url: "https://example.com/northpeak", text: page }]), { status: 200 });
      return new Response(JSON.stringify({ data: { status: "SUCCEEDED" } }), { status: 200 });
    });
    expect(done).toEqual({ state: "done", pages: [{ url: "https://example.com/northpeak", text: page }] });
  });
});
