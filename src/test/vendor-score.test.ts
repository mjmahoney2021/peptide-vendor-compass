import { describe, expect, it } from "vitest";
import { scoreVendors, type ScoreOffer, type ScoreVendor } from "../lib/vendor-score.ts";

const alpha: ScoreVendor = { id: "a", slug: "alpha", name: "Alpha" };
const beta: ScoreVendor = { id: "b", slug: "beta", name: "Beta" };
const gamma: ScoreVendor = { id: "c", slug: "gamma", name: "Gamma" };

function offer(partial: Partial<ScoreOffer> & Pick<ScoreOffer, "id" | "vendorId" | "productId" | "price">): ScoreOffer {
  return {
    id: partial.id,
    vendorId: partial.vendorId,
    productId: partial.productId,
    size: partial.size ?? "5mg",
    price: partial.price,
    inStock: partial.inStock ?? true,
  };
}

function card(id: string) {
  return (cards: ReturnType<typeof scoreVendors>) => cards.find((item) => item.vendorId === id);
}

function category(id: string, key: string) {
  return (cards: ReturnType<typeof scoreVendors>) => card(id)(cards)?.categories.find((item) => item.key === key)?.score;
}

describe("vendor scores", () => {
  it("scores the cheapest matching listing at 100 and a listing twice as high at 50", () => {
    const cards = scoreVendors({
      vendors: [alpha, beta],
      offers: [
        offer({ id: "a1", vendorId: "a", productId: "p1", price: 10 }),
        offer({ id: "b1", vendorId: "b", productId: "p1", price: 20 }),
      ],
      certificates: null,
      history: null,
    });
    expect(category("a", "price")(cards)).toBe(100);
    expect(category("b", "price")(cards)).toBe(50);
  });

  it("gives a listing with no other seller a neutral price score", () => {
    const cards = scoreVendors({
      vendors: [alpha],
      offers: [offer({ id: "a1", vendorId: "a", productId: "p1", price: 10 })],
      certificates: null,
      history: null,
    });
    expect(category("a", "price")(cards)).toBe(70);
  });

  it("averages verified purity and leaves quality empty when none exist", () => {
    const withCertificates = scoreVendors({
      vendors: [alpha],
      offers: [offer({ id: "a1", vendorId: "a", productId: "p1", price: 10 })],
      certificates: [
        { vendorId: "a", productId: "p1", purity: 99 },
        { vendorId: "a", productId: "p1", purity: 97 },
      ],
      history: null,
    });
    expect(category("a", "quality")(withCertificates)).toBe(98);

    const withoutCertificates = scoreVendors({
      vendors: [alpha],
      offers: [offer({ id: "a1", vendorId: "a", productId: "p1", price: 10 })],
      certificates: [],
      history: null,
    });
    expect(category("a", "quality")(withoutCertificates)).toBeNull();
  });

  it("measures verified certificates against the products a vendor lists", () => {
    const cards = scoreVendors({
      vendors: [alpha],
      offers: [
        offer({ id: "a1", vendorId: "a", productId: "p1", price: 10 }),
        offer({ id: "a2", vendorId: "a", productId: "p2", price: 12 }),
      ],
      certificates: [{ vendorId: "a", productId: "p1", purity: 99 }, { vendorId: "a", productId: "other", purity: 99 }],
      history: null,
    });
    expect(category("a", "coverage")(cards)).toBe(50);
  });

  it("scores availability from the share of listings in stock", () => {
    const cards = scoreVendors({
      vendors: [alpha],
      offers: [
        offer({ id: "a1", vendorId: "a", productId: "p1", price: 10, inStock: true }),
        offer({ id: "a2", vendorId: "a", productId: "p2", price: 12, inStock: false }),
      ],
      certificates: null,
      history: null,
    });
    expect(category("a", "availability")(cards)).toBe(50);
  });

  it("scores reliability from stock rate and price movement, and skips a single reading", () => {
    const offers = [offer({ id: "a1", vendorId: "a", productId: "p1", price: 10 })];
    const steady = scoreVendors({
      vendors: [alpha],
      offers,
      certificates: null,
      history: new Map([["a1", [{ price: 10, inStock: true }, { price: 10, inStock: true }]]]),
    });
    expect(category("a", "reliability")(steady)).toBe(100);

    const jumped = scoreVendors({
      vendors: [alpha],
      offers,
      certificates: null,
      history: new Map([["a1", [{ price: 10, inStock: true }, { price: 20, inStock: true }]]]),
    });
    expect(category("a", "reliability")(jumped)).toBe(50);

    const thin = scoreVendors({
      vendors: [alpha],
      offers,
      certificates: null,
      history: new Map([["a1", [{ price: 10, inStock: true }]]]),
    });
    expect(category("a", "reliability")(thin)).toBeNull();
  });

  it("renormalizes the overall score across the categories that have data", () => {
    const offers: ScoreOffer[] = ["p1", "p2", "p3", "p4", "p5"].map((productId, index) =>
      offer({ id: `b${index}`, vendorId: "b", productId, price: 12.5, inStock: index < 2 }),
    );
    const rivals: ScoreOffer[] = ["p1", "p2", "p3", "p4", "p5"].map((productId, index) =>
      offer({ id: `a${index}`, vendorId: "a", productId, price: 10 }),
    );
    const cards = scoreVendors({
      vendors: [alpha, beta],
      offers: [...offers, ...rivals],
      certificates: null,
      history: null,
    });
    expect(category("b", "price")(cards)).toBe(80);
    expect(category("b", "availability")(cards)).toBe(40);
    expect(category("b", "quality")(cards)).toBeNull();
    expect(category("b", "coverage")(cards)).toBeNull();
    expect(category("b", "reliability")(cards)).toBeNull();
    expect(card("b")(cards)?.overall).toBe(62);
  });

  it("ranks by overall score and shares a rank when scores match", () => {
    const cards = scoreVendors({
      vendors: [gamma, alpha, beta, { id: "d", slug: "delta", name: "Delta" }],
      offers: [
        offer({ id: "a1", vendorId: "a", productId: "pa", price: 10, inStock: true }),
        offer({ id: "b1", vendorId: "b", productId: "pb", price: 10, inStock: false }),
        offer({ id: "c1", vendorId: "c", productId: "pc", price: 10, inStock: false }),
      ],
      certificates: null,
      history: null,
    });
    expect(cards.map((item) => [item.name, item.overall, item.rank, item.rankedCount])).toEqual([
      ["Alpha", 83, 1, 3],
      ["Beta", 39, 2, 3],
      ["Gamma", 39, 2, 3],
      ["Delta", null, null, 0],
    ]);
  });
});
