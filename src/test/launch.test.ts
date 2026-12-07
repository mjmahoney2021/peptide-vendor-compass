import { describe, expect, it } from "vitest";
import { safeAffiliateDestination, safeReferrer, signupAllowed, withShopCode } from "../lib/affiliate-link.ts";

describe("launch controls", () => {
  it("allows only https affiliate destinations and adds campaign labels", () => {
    expect(safeAffiliateDestination("http://vendor.example/item", "bpc-157")).toBeNull();
    expect(safeAffiliateDestination("javascript:alert(1)", "bpc-157")).toBeNull();
    const destination = safeAffiliateDestination("https://vendor.example/item", "bpc-157");
    expect(destination).toContain("https://vendor.example/item");
    expect(destination).toContain("utm_source=compara-peptidos");
    expect(destination).toContain("utm_medium=affiliate");
    expect(destination).toContain("utm_campaign=price-comparison");
    expect(destination).toContain("utm_content=bpc-157");
    const existing = safeAffiliateDestination("https://vendor.example/item?utm_source=keep", "bpc-157");
    expect(existing).toContain("utm_source=keep");
  });

  it("adds the shop code to the visit link and leaves a code that is already there", () => {
    const tagged = safeAffiliateDestination("https://vendor.example/item", "bpc-157");
    expect(withShopCode(tagged ?? "", "COMPARA")).toContain("coupon=COMPARA");
    expect(withShopCode("https://vendor.example/item?ref=COMPARA", "COMPARA")).not.toContain("coupon=");
    expect(withShopCode("https://vendor.example/item?coupon=SHOP", "COMPARA")).toContain("coupon=SHOP");
    expect(withShopCode("https://vendor.example/item", "bad code")).not.toContain("coupon=");
  });

  it("keeps the referring path and drops the query string", () => {
    expect(safeReferrer("https://example.com/products/bpc-157?token=secret")).toEqual({
      referrer: "https://example.com/products/bpc-157",
      path: "/products/bpc-157",
    });
    expect(safeReferrer("not a url")).toEqual({ referrer: null, path: null });
  });

  it("limits alert signups to five per hour", () => {
    const now = 1_000_000;
    expect(signupAllowed([now - 10, now - 20, now - 30, now - 40], now)).toBe(true);
    expect(signupAllowed([now - 10, now - 20, now - 30, now - 40, now - 50], now)).toBe(false);
    expect(signupAllowed([now - 60 * 60 * 1000 - 1, now - 10, now - 20, now - 30, now - 40], now)).toBe(true);
  });
});