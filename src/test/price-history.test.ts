import { describe, expect, it } from "vitest";
import { parseHistoryLimit, toHistoryPoint } from "@/lib/price-history";

describe("price history", () => {
  it("keeps the default limit and rejects values outside 1 to 1000", () => {
    expect(parseHistoryLimit(null)).toBe(500);
    expect(parseHistoryLimit("1")).toBe(1);
    expect(parseHistoryLimit("1000")).toBe(1000);
    expect(parseHistoryLimit("0")).toBeNull();
    expect(parseHistoryLimit("1001")).toBeNull();
    expect(parseHistoryLimit("12.5")).toBeNull();
  });

  it("formats a stored row without dropping the observation time", () => {
    expect(
      toHistoryPoint({
        id: "4",
        price_id: "20000000-0000-0000-0000-000000000001",
        list_price: "42.5",
        effective_price: 38,
        in_stock: true,
        coupon_code: "PEAK10",
        coupon_percent: "10",
        source: "app",
        observed_at: "2026-12-07T03:00:00.000Z",
      }),
    ).toEqual({
      id: 4,
      listPrice: "42.50",
      effectivePrice: "38.00",
      inStock: true,
      couponCode: "PEAK10",
      couponPercent: "10.00",
      source: "app",
      observedAt: "2026-12-07T03:00:00.000Z",
    });
  });
});