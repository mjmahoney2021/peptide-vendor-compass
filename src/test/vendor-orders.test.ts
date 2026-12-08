import { describe, expect, it } from "vitest";
import { matchShop, parseAmount, parseOrderImport, parseVendorOrderReport, sameCode, shopOrderSnippet } from "../lib/vendor-orders.ts";

const today = "2026-12-08";
const shops = [
  { id: "1", name: "Bogotá Peptides", slug: "bogota-peptides", coupon: "COMPARA" },
  { id: "2", name: "NovaPep", slug: "novapep", coupon: "NOVA10" },
];

describe("vendor orders", () => {
  it("reads a checkout report and a peso total written with dots", () => {
    expect(parseVendorOrderReport({ orderId: "1042", coupon: "COMPARA", productTotal: 180000, orderedAt: "2026-12-08" }, today)).toMatchObject({
      orderId: "1042",
      currency: "COP",
      productTotal: 180000,
    });
    expect(parseAmount("180.000")).toBe(180000);
    expect(parseAmount("$180.000,50")).toBe(180000.5);
    expect(parseAmount("180.50")).toBe(180.5);
  });

  it("imports lines and matches a shop by name or slug", () => {
    const parsed = parseOrderImport("shop, order, total, date, code\nBogotá Peptides, 1042, 180.000, 08/12/2026, COMPARA\nnovapep\t88\t90\t2026-12-01\tNOVA10\tUSD", today);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(2);
    expect(matchShop(parsed.rows[0].shop, shops)?.id).toBe("1");
    expect(matchShop("novapep", shops)?.coupon).toBe("NOVA10");
    expect(parsed.rows[1]).toMatchObject({ currency: "USD", productTotal: 90 });
    expect(sameCode("compara", "COMPARA")).toBe(true);
  });

  it("rejects a future date, a bad code, and a snippet without https", () => {
    expect(parseVendorOrderReport({ orderId: "1", coupon: "COMPARA", productTotal: 10, orderedAt: "2026-12-20" }, today)).toBeNull();
    expect(parseOrderImport("Bogotá Peptides, 1042, 180.000, 2026-12-08, not a code", today).rows).toEqual([]);
    expect(shopOrderSnippet("http://localhost:8080", "a".repeat(32), "COMPARA")).toBeNull();
    const snippet = shopOrderSnippet("https://peptide-vendor-compass.lovable.app", "a".repeat(32), "COMPARA");
    expect(snippet).toContain("/api/public/vendor-orders/" + "a".repeat(32));
    expect(snippet).toContain("$code = 'COMPARA';");
  });
});
