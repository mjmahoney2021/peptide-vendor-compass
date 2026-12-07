import { describe, expect, it } from "vitest";
import { pesosFromDollars, readCopRate, toPesoOffers } from "../lib/fx.ts";

describe("dollar conversion", () => {
  it("turns a shop dollar price into pesos at the official rate", () => {
    expect(pesosFromDollars(64, 3523.12)).toBe(225480);
    expect(readCopRate([{ valor: "3523.12", unidad: "COP" }])).toBe(3523.12);
    const converted = toPesoOffers([{ price: 64, currency: "USD" }, { price: 370000, currency: "COP" }], 3523.12);
    expect(converted).toEqual([{ price: 225480, currency: "COP" }, { price: 370000, currency: "COP" }]);
  });

  it("does not invent a peso amount when the rate is missing or absurd", () => {
    expect(pesosFromDollars(64, 1)).toBeNull();
    expect(toPesoOffers([{ price: 64, currency: "USD" }], null)).toEqual([]);
  });
});
