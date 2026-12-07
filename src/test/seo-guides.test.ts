import { describe, expect, it } from "vitest";
import { buildGuides, canonicalCompareSlugs, type GuideCatalog } from "../lib/seo-guides.ts";
import { sitemapEntriesFrom } from "../lib/sitemap.ts";

const catalog: GuideCatalog = {
  products: [
    { id: "p1", slug: "bpc-157", name: "BPC-157", category: "Recovery", description: "Tissue research." },
    { id: "p2", slug: "tb-500", name: "TB-500", category: "Recovery", description: "Healing research." },
    { id: "p3", slug: "semaglutide", name: "Semaglutide", category: "Metabolic", description: "Metabolic research." },
    { id: "p4", slug: "ghk-cu", name: "GHK-Cu", category: "Cosmetic", description: "Copper peptide." },
  ],
  vendors: [
    { id: "v1", slug: "alpha", name: "Alpha Labs", shipsFrom: "USA", coupon: "ALPHA" },
    { id: "v2", slug: "beta", name: "Beta Labs", shipsFrom: "EU", coupon: null },
  ],
  offers: [
    { productId: "p1", vendorId: "v1", size: "5mg", price: 40, inStock: true, updatedAt: "2026-12-01T00:00:00.000Z" },
    { productId: "p1", vendorId: "v2", size: "5mg", price: 30, inStock: true, updatedAt: "2026-12-06T00:00:00.000Z" },
    { productId: "p2", vendorId: "v1", size: "5mg", price: 50, inStock: true, updatedAt: "2026-11-01T00:00:00.000Z" },
    { productId: "p2", vendorId: "v2", size: "10mg", price: 55, inStock: false, updatedAt: null },
    { productId: "p3", vendorId: "v1", size: "5mg", price: 80, inStock: true, updatedAt: null },
    { productId: "p4", vendorId: "v2", size: "50mg", price: 20, inStock: true, updatedAt: null },
  ],
  scores: [
    { vendorId: "v1", overall: 90, rank: 1, rankedCount: 2, categories: [{ label: "Price", score: 80 }, { label: "Quality", score: 95 }, { label: "Historical reliability", score: 60 }] },
    { vendorId: "v2", overall: 70, rank: 2, rankedCount: 2, categories: [{ label: "Price", score: 90 }, { label: "Quality", score: 70 }, { label: "Historical reliability", score: 50 }] },
  ],
};

function page(path: string) {
  return buildGuides(catalog).find((item) => item.path === path);
}

describe("seo guides", () => {
  const guides = buildGuides(catalog);

  it("publishes a best-vendor page from scores and a different cheapest page from price", () => {
    const best = page("/guides/best/bpc-157");
    const cheapest = page("/guides/cheapest/bpc-157");
    expect(best?.title).toBe("Best vendor for BPC-157");
    expect(best?.paragraphs.join(" ")).toContain("Alpha Labs");
    expect(best?.paragraphs.join(" ")).toContain("90");
    expect(cheapest?.title).toBe("Cheapest BPC-157");
    expect(cheapest?.paragraphs.join(" ")).toContain("$30.00");
    expect(cheapest?.paragraphs.join(" ")).toContain("$10.00");
    expect(best?.description).not.toBe(cheapest?.description);
    expect(page("/guides/best/semaglutide")).toBeUndefined();
    expect(page("/guides/cheapest/semaglutide")).toBeUndefined();
  });

  it("publishes one canonical comparison and skips unrelated products", () => {
    expect(canonicalCompareSlugs("tb-500", "bpc-157")).toEqual(["bpc-157", "tb-500"]);
    expect(canonicalCompareSlugs("bpc-157", "bpc-157")).toBeNull();
    expect(page("/guides/compare/bpc-157/tb-500")?.title).toBe("BPC-157 vs TB-500");
    expect(page("/guides/compare/tb-500/bpc-157")).toBeUndefined();
    expect(page("/guides/compare/ghk-cu/semaglutide")).toBeUndefined();
    expect(page("/guides/compare/bpc-157/semaglutide")).toBeDefined();
    const tb = page("/guides/cheapest/tb-500");
    expect(tb?.paragraphs.join(" ")).toContain("per mg");
    expect(tb?.paragraphs.join(" ")).toContain("10mg");
  });

  it("writes a vendor review from scores without copying a product description", () => {
    const review = page("/guides/review/alpha");
    expect(review?.title).toBe("Alpha Labs review");
    expect(review?.paragraphs[0]).toContain("ranks 1 of 2");
    expect(review?.paragraphs.join(" ")).toContain("Quality");
    expect(review?.paragraphs.join(" ")).toContain("ALPHA");
    expect(review?.paragraphs.join(" ")).not.toContain("Tissue research");
    expect(new Set(guides.map((item) => item.path)).size).toBe(guides.length);
    expect(new Set(guides.map((item) => item.paragraphs.join("\n"))).size).toBe(guides.length);
  });

  it("adds eligible guide urls to the sitemap", () => {
    const entries = sitemapEntriesFrom({
      products: [],
      vendors: [],
      posts: [],
      guides: guides.map((item) => ({ path: item.path, lastmod: item.updatedAt })),
    });
    expect(entries.map((entry) => entry.path)).toContain("/guides/best/bpc-157");
    expect(entries.map((entry) => entry.path)).toContain("/guides/compare/bpc-157/tb-500");
    expect(entries.map((entry) => entry.path)).not.toContain("/guides/compare/tb-500/bpc-157");
  });
});
