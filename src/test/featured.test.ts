import { describe, expect, it } from "vitest";
import { featuredColumnMissing, isFeatured, pinSponsored, SPONSORED_DISCLOSURE, SPONSORED_LABEL, spotlightVendors } from "../lib/featured.ts";

describe("featured vendors", () => {
  it("keeps only featured vendors and sorts them by name", () => {
    const vendors = spotlightVendors([
      { name: "Northpeak", featured: true },
      { name: "Aurora", featured: false },
      { name: "Helix", featured: true },
    ]);
    expect(vendors.map((vendor) => vendor.name)).toEqual(["Helix", "Northpeak"]);
    expect(isFeatured({ featured: true })).toBe(true);
    expect(isFeatured({ rating: 4.7 })).toBe(false);
  });

  it("uses a sponsored label that leaves ranking and price order alone", () => {
    expect(SPONSORED_LABEL).toBe("Sponsored");
    expect(SPONSORED_DISCLOSURE).toContain("homepage placement");
    expect(SPONSORED_DISCLOSURE).toContain("Price order and vendor scores stay the same");
    expect(featuredColumnMissing({ code: "PGRST204", message: "featured column missing" })).toBe(true);
    expect(featuredColumnMissing({ message: "permission denied" })).toBe(false);
  });

  it("pins an in-stock sponsored shop above the price order", () => {
    const rows = pinSponsored([
      { id: "cheap", in_stock: true, vendors: { featured: false } },
      { id: "paid", in_stock: true, vendors: { featured: true } },
      { id: "gone", in_stock: false, vendors: { featured: true } },
    ]);
    expect(rows.map((row) => row.id)).toEqual(["paid", "cheap", "gone"]);
  });
});
