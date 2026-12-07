import { describe, expect, it } from "vitest";
import { doseInMcg, formatCalc, parseAmount, reconstitute } from "../lib/reconstitution.ts";

describe("reconstitution calculator", () => {
  it("divides a 10 mg vial in 2 mL by a 250 mcg dose", () => {
    const result = reconstitute(10, 2, 250);
    expect(result).toEqual({
      concentrationMcgPerMl: 5000,
      concentrationMgPerMl: 5,
      drawMl: 0.05,
      syringeUnits: 5,
      doses: 40,
      doseExceedsVial: false,
    });
  });

  it("converts a milligram dose and flags a dose larger than the vial", () => {
    expect(doseInMcg(1, "mg")).toBe(1000);
    expect(reconstitute(5, 1, 6000)?.doseExceedsVial).toBe(true);
    expect(reconstitute(5, 1, 6000)?.doses).toBeCloseTo(5 / 6);
  });

  it("accepts a comma decimal and rejects empty or zero input", () => {
    expect(parseAmount("2,5")).toBe(2.5);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("0")).toBeNull();
    expect(reconstitute(10, null, 250)).toBeNull();
  });

  it("formats small volumes with a comma", () => {
    expect(formatCalc(0.05)).toBe("0,05");
    expect(formatCalc(5000)).toBe("5.000");
  });
});
