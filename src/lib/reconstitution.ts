export type DoseUnit = "mcg" | "mg";

export type ReconstitutionResult = {
  concentrationMcgPerMl: number;
  concentrationMgPerMl: number;
  drawMl: number;
  syringeUnits: number;
  doses: number;
  doseExceedsVial: boolean;
};

export function parseAmount(value: string): number | null {
  const trimmed = value.trim().replace(/\s+/g, "").replace(",", ".");
  if (!trimmed) return null;
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount;
}

export function doseInMcg(amount: number | null, unit: DoseUnit): number | null {
  if (amount == null) return null;
  return unit === "mg" ? amount * 1000 : amount;
}

export function reconstitute(vialMg: number | null, waterMl: number | null, doseMcg: number | null): ReconstitutionResult | null {
  if (vialMg == null || waterMl == null || doseMcg == null) return null;
  const concentrationMcgPerMl = (vialMg * 1000) / waterMl;
  const drawMl = doseMcg / concentrationMcgPerMl;
  return {
    concentrationMcgPerMl,
    concentrationMgPerMl: vialMg / waterMl,
    drawMl,
    syringeUnits: drawMl * 100,
    doses: (vialMg * 1000) / doseMcg,
    doseExceedsVial: doseMcg > vialMg * 1000,
  };
}

export function formatCalc(value: number): string {
  const digits = value >= 100 ? 1 : value >= 1 ? 2 : 3;
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits: digits }).format(value);
}
