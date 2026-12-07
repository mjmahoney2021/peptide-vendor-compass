export function pesosFromDollars(dollars: number, copPerUsd: number): number | null {
  if (!(dollars > 0 && dollars < 100_000)) return null;
  if (!usableRate(copPerUsd)) return null;
  return Math.round(dollars * copPerUsd);
}

export function usableRate(copPerUsd: number): boolean {
  return copPerUsd >= 2_000 && copPerUsd <= 10_000;
}

export function toPesoOffers<T extends { price: number | null; currency: string | null }>(offers: T[], copPerUsd: number | null): T[] {
  return offers.flatMap((offer) => {
    if (offer.currency !== "USD") return [offer];
    if (offer.price == null || copPerUsd == null) return [];
    const pesos = pesosFromDollars(offer.price, copPerUsd);
    if (pesos == null) return [];
    return [{ ...offer, price: pesos, currency: "COP" }];
  });
}

export function readCopRate(body: unknown): number | null {
  const row = Array.isArray(body) ? body[0] : body;
  if (!row || typeof row !== "object") return null;
  const record = row as { valor?: unknown; rates?: { COP?: unknown } };
  const official = typeof record.valor === "string" ? Number(record.valor) : Number.NaN;
  if (usableRate(official)) return official;
  const backup = typeof record.rates?.COP === "number" ? record.rates.COP : Number.NaN;
  return usableRate(backup) ? backup : null;
}
