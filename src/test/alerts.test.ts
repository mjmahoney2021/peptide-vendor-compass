import { describe, expect, it } from "vitest";
import { ALERT_ACCEPTED, alertsForEvents, confirmMessage, findPriceDrops, hashToken, parseAlertRequest, type ActiveSubscription, type CoaNotice, type PricePoint } from "../lib/alerts.ts";

const product: ActiveSubscription = {
  id: "sub-product",
  email: "buyer@example.com",
  productId: "product-1",
  vendorId: null,
  priceDrops: true,
  newCoas: true,
  unsubscribeToken: "unsub-token",
};

const vendor: ActiveSubscription = {
  id: "sub-vendor",
  email: "shopper@example.com",
  productId: null,
  vendorId: "vendor-1",
  priceDrops: true,
  newCoas: false,
  unsubscribeToken: "vendor-token",
};

function point(overrides: Partial<PricePoint>): PricePoint {
  return {
    priceId: "price-1",
    productId: "product-1",
    vendorId: "vendor-1",
    productName: "BPC-157",
    productSlug: "bpc-157",
    vendorName: "Northpeak",
    size: "5mg",
    price: 40,
    observedAt: "2026-12-02T00:00:00.000Z",
    ...overrides,
  };
}

describe("email alerts", () => {
  it("accepts a product or vendor subscription with one channel", () => {
    expect(parseAlertRequest({ email: " Buyer@Example.com ", target: "product", slug: "bpc-157", priceDrops: true, newCoas: false })?.email).toBe("buyer@example.com");
    expect(parseAlertRequest({ email: "buyer@example.com", target: "vendor", slug: "northpeak", priceDrops: false, newCoas: false })).toBeNull();
    expect(parseAlertRequest({ email: "not-an-email", target: "product", slug: "bpc-157", priceDrops: true, newCoas: true })).toBeNull();
    expect(ALERT_ACCEPTED.includes("buyer@example.com")).toBe(false);
  });

  it("emits only lower prices observed after the cursor", () => {
    const history = [
      point({ price: 42, observedAt: "2026-12-01T00:00:00.000Z" }),
      point({ price: 40, observedAt: "2026-12-02T00:00:00.000Z" }),
      point({ price: 41, observedAt: "2026-12-03T00:00:00.000Z" }),
      point({ price: 39, observedAt: "2026-12-04T00:00:00.000Z" }),
    ];
    const drops = findPriceDrops(history, "2026-12-02T00:00:00.000Z");
    expect(drops.map((drop) => drop.next)).toEqual([39]);
    expect(drops[0]?.dedupeKey).toBe("price:price-1:2026-12-04T00:00:00.000Z:3900");
  });

  it("matches product and vendor subscriptions without crossing channels", () => {
    const certificate: CoaNotice = {
      dedupeKey: "coa:coa-1",
      coaId: "coa-1",
      productId: "product-1",
      vendorId: "vendor-1",
      productName: "BPC-157\n",
      productSlug: "bpc-157",
      vendorName: "Northpeak",
      labName: "Janoshik",
      purity: 99.2,
      verifiedAt: "2026-12-05T00:00:00.000Z",
    };
    const drop = findPriceDrops([
      point({ price: 42, observedAt: "2026-12-01T00:00:00.000Z" }),
      point({ price: 38, observedAt: "2026-12-05T00:00:00.000Z" }),
    ], "2026-12-02T00:00:00.000Z")[0];
    expect(drop).toBeTruthy();
    const alerts = alertsForEvents({
      subscriptions: [product, vendor, { ...product, id: "other", productId: "product-2", unsubscribeToken: "other-token" }],
      drops: drop ? [drop] : [],
      certificates: [certificate],
      origin: "https://example.com/",
    });
    const keys = alerts.map((alert) => `${alert.subscriptionId}:${alert.kind}`);
    expect(keys).toEqual(["sub-product:price_drop", "sub-vendor:price_drop", "sub-product:new_coa"]);
    expect(alerts[0]?.text).toContain("https://example.com/products/bpc-157");
    expect(alerts[0]?.text).toContain("unsubscribe?token=unsub-token");
    expect(alerts[2]?.subject).toBe("New lab report: BPC-157");
    expect(alerts[2]?.subject.includes("\n")).toBe(false);
  });

  it("builds a one-time confirmation link", async () => {
    const message = confirmMessage("https://example.com", "abc_token", "BPC-157");
    expect(message.text).toContain("https://example.com/api/public/alerts/confirm?token=abc_token");
    expect(await hashToken("abc_token")).toHaveLength(64);
    expect(await hashToken("abc_token")).toBe(await hashToken("abc_token"));
  });
});
