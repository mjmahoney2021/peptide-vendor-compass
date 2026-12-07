import { describe, expect, it } from "vitest";
import { publicOrigin, renderRobots, renderSitemap, sitemapEntriesFrom } from "../lib/sitemap.ts";

const source = {
  products: [
    { slug: "bpc-157", updatedAt: "2026-12-01T00:00:00.000Z" },
    { slug: "bpc-157", updatedAt: "2026-12-06T15:00:00.000Z" },
    { slug: "../secret", updatedAt: "2026-12-07T00:00:00.000Z" },
  ],
  vendors: [{ slug: "northpeak-labs", updatedAt: "2026-11-02T00:00:00.000Z" }],
  posts: [
    { slug: "how-to-compare-peptide-vendors", updatedAt: "2026-10-03T00:00:00.000Z" },
    { slug: "draft post", updatedAt: "2026-12-07T00:00:00.000Z" },
  ],
};

describe("sitemap", () => {
  it("lists products, vendors, blog posts, and comparison pages", () => {
    const entries = sitemapEntriesFrom(source);
    expect(entries.map((entry) => entry.path)).toEqual([
      "/",
      "/products",
      "/products/bpc-157",
      "/vendors",
      "/vendors/apply",
      "/vendors/northpeak-labs",
      "/blog",
      "/blog/how-to-compare-peptide-vendors",
      "/reconstitution",
      "/terms",
      "/privacy-policy",
      "/research-disclaimer",
      "/affiliate-disclosure",
    ]);
    expect(entries.find((entry) => entry.path === "/products/bpc-157")?.lastmod).toBe("2026-12-06");
    expect(entries.find((entry) => entry.path === "/")?.lastmod).toBe("2026-12-06");
  });

  it("escapes the location and points robots at the sitemap", () => {
    const xml = renderSitemap("https://example.com", sitemapEntriesFrom(source));
    expect(xml).toContain("<loc>https://example.com/products/bpc-157</loc>");
    expect(xml).toContain("<lastmod>2026-12-06</lastmod>");
    expect(xml).not.toContain("../secret");
    expect(xml).not.toContain("draft post");

    const robots = renderRobots("https://example.com");
    expect(robots).toContain("Sitemap: https://example.com/sitemap.xml");
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Disallow: /login");
    expect(robots).toContain("Disallow: /api/");
    expect(robots).toContain("Disallow: /vendors/board");
    expect(publicOrigin("https://example.com/sitemap.xml")).toBe("https://example.com");
    expect(publicOrigin("javascript:alert(1)")).toBeNull();
    expect(renderSitemap("https://example.com", [{ path: "/products/a&b", lastmod: null }])).toContain("https://example.com/products/a&amp;b");
  });
});
