import { describe, expect, it } from "vitest";
import { HISTORY_DAY_MS, priceWindow, type TrackedOffer } from "@/lib/price-history-chart";

const NOW = Date.UTC(2026, 11, 7);

function offer(priceId: string, size: string, points: [number, number][]): TrackedOffer {
  return {
    priceId,
    size,
    points: points.map(([daysAgo, effectivePrice]) => ({
      effectivePrice,
      observedAt: NOW - daysAgo * HISTORY_DAY_MS,
    })),
  };
}

describe("priceWindow", () => {
  const offers = [
    offer("a", "5mg", [
      [100, 50],
      [17, 40],
    ]),
    offer("b", "5mg", [
      [36, 45],
      [6, 48],
    ]),
    offer("c", "10mg", [[10, 1]]),
  ];

  it("tracks the lowest 5mg price for 30 days and ignores other sizes", () => {
    const summary = priceWindow(offers, "5mg", "lowest", 30, NOW);

    expect(summary.lowest).toBe(40);
    expect(summary.highest).toBe(45);
    expect(summary.current).toBe(40);
    expect(summary.average).toBeCloseTo((45 * 13 + 40 * 17) / 30, 8);
    expect(summary.points.map((point) => point.price)).toEqual([45, 40, 40]);
  });

  it("uses a single vendor when that offer is selected", () => {
    const summary = priceWindow(offers, "5mg", "b", 30, NOW);

    expect(summary.lowest).toBe(45);
    expect(summary.highest).toBe(48);
    expect(summary.current).toBe(48);
    expect(summary.average).toBeCloseTo((45 * 24 + 48 * 6) / 30, 8);
  });

  it("carries the last price into a shorter range and includes the earlier change in 12 months", () => {
    const series = [offer("a", "5mg", [
      [200, 10],
      [40, 80],
    ])];

    const month = priceWindow(series, "5mg", "lowest", 30, NOW);
    expect(month.lowest).toBe(80);
    expect(month.highest).toBe(80);
    expect(month.current).toBe(80);
    expect(month.average).toBe(80);

    const year = priceWindow(series, "5mg", "lowest", 365, NOW);
    expect(year.lowest).toBe(10);
    expect(year.highest).toBe(80);
    expect(year.current).toBe(80);
    expect(year.average).toBeCloseTo((10 * 160 + 80 * 40) / 200, 8);
  });

  it("returns an empty window when nothing was tracked", () => {
    expect(priceWindow([offer("a", "5mg", [])], "5mg", "lowest", 90, NOW)).toMatchObject({
      lowest: null,
      highest: null,
      current: null,
      average: null,
      points: [],
    });
  });
});
