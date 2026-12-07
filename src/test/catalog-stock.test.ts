import { describe, expect, it } from "vitest";
import { sizeSummaries } from "../lib/catalog.ts";

describe("stock on the catalog", () => {
  it("prices a size from the vials that are in stock", () => {
    const sizes = sizeSummaries([
      { size: "10mg", price: 100000, in_stock: false },
      { size: "10mg", price: 180000, in_stock: true },
      { size: "20mg", price: 90000, in_stock: false },
    ]);
    expect(sizes).toEqual([
      { size: "10mg", lowest: 180000, perMg: 18000, shops: 1, inStock: true },
      { size: "20mg", lowest: 90000, perMg: 4500, shops: 1, inStock: false },
    ]);
  });
});
