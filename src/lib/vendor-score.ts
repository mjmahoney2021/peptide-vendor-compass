export type ScoreVendor = {
  id: string;
  slug: string;
  name: string;
};

export type ScoreOffer = {
  id: string;
  vendorId: string;
  productId: string;
  size: string;
  price: number;
  inStock: boolean;
};

export type ScoreCertificate = {
  vendorId: string;
  productId: string;
  purity: number;
};

export type ScoreHistoryPoint = {
  price: number;
  inStock: boolean;
};

export type ScoreCategoryKey = "price" | "quality" | "coverage" | "availability" | "reliability";

export type ScoreCategory = {
  key: ScoreCategoryKey;
  label: string;
  score: number | null;
  detail: string;
};

export type VendorScorecard = {
  vendorId: string;
  slug: string;
  name: string;
  overall: number | null;
  rank: number | null;
  rankedCount: number;
  categories: ScoreCategory[];
};

export const SCORE_WEIGHTS: Record<ScoreCategoryKey, number> = {
  price: 25,
  quality: 20,
  coverage: 20,
  availability: 20,
  reliability: 15,
};

const CATEGORY_LABELS: Record<ScoreCategoryKey, string> = {
  price: "Price",
  quality: "Quality",
  coverage: "COA coverage",
  availability: "Product availability",
  reliability: "Historical reliability",
};

export function scoreVendors(input: {
  vendors: ScoreVendor[];
  offers: ScoreOffer[];
  certificates: ScoreCertificate[] | null;
  history: Map<string, ScoreHistoryPoint[]> | null;
}): VendorScorecard[] {
  const priceByVendor = priceScores(input.offers);
  const cards = input.vendors.map((vendor) => {
    const offers = input.offers.filter((offer) => offer.vendorId === vendor.id);
    const certificates = (input.certificates ?? []).filter((certificate) => certificate.vendorId === vendor.id);
    const categories = [
      priceCategory(priceByVendor.get(vendor.id) ?? null, offers.length),
      qualityCategory(certificates, input.certificates != null),
      coverageCategory(offers, certificates, input.certificates != null),
      availabilityCategory(offers),
      reliabilityCategory(offers, input.history),
    ];
    return {
      vendorId: vendor.id,
      slug: vendor.slug,
      name: vendor.name,
      overall: overallScore(categories),
      rank: null,
      rankedCount: 0,
      categories,
    };
  });
  return assignRanks(cards);
}

function priceScores(offers: ScoreOffer[]): Map<string, { score: number; compared: number; solo: number }> {
  const groups = new Map<string, ScoreOffer[]>();
  for (const offer of offers) {
    if (!(offer.price > 0) || !offer.productId) continue;
    const key = `${offer.productId}:${offer.size.trim().toLowerCase()}`;
    const group = groups.get(key) ?? [];
    group.push(offer);
    groups.set(key, group);
  }
  const totals = new Map<string, { sum: number; compared: number; solo: number }>();
  for (const group of groups.values()) {
    const lowest = Math.min(...group.map((offer) => offer.price));
    for (const offer of group) {
      const current = totals.get(offer.vendorId) ?? { sum: 0, compared: 0, solo: 0 };
      if (group.length === 1) {
        current.sum += 70;
        current.solo += 1;
      } else {
        current.sum += clamp(100 * (lowest / offer.price));
        current.compared += 1;
      }
      totals.set(offer.vendorId, current);
    }
  }
  const scores = new Map<string, { score: number; compared: number; solo: number }>();
  for (const [vendorId, total] of totals) {
    const count = total.compared + total.solo;
    scores.set(vendorId, { score: total.sum / count, compared: total.compared, solo: total.solo });
  }
  return scores;
}

function priceCategory(result: { score: number; compared: number; solo: number } | null, offerCount: number): ScoreCategory {
  if (!result || offerCount === 0) {
    return category("price", null, "No listings to compare.");
  }
  if (result.compared === 0) {
    const listings = result.solo === 1 ? "1 listing is" : `${result.solo} listings are`;
    return category("price", result.score, `${listings} the only seller for that product and size.`);
  }
  const compared = result.compared === 1 ? "1 listing compared" : `${result.compared} listings compared`;
  const solo = result.solo > 0 ? ` ${result.solo} ${result.solo === 1 ? "listing is" : "listings are"} the only seller for that product and size.` : "";
  return category("price", result.score, `${compared} with the lowest price for the same product and size.${solo}`);
}

function qualityCategory(certificates: ScoreCertificate[], known: boolean): ScoreCategory {
  if (!known) return category("quality", null, "Certificate data is not available yet.");
  const purities = certificates.map((certificate) => certificate.purity).filter((purity) => purity >= 0 && purity <= 100);
  if (purities.length === 0) return category("quality", null, "No verified certificates to average.");
  const score = average(purities);
  return category("quality", score, `Average purity across ${purities.length} verified certificate${purities.length === 1 ? "" : "s"}.`);
}

function coverageCategory(offers: ScoreOffer[], certificates: ScoreCertificate[], known: boolean): ScoreCategory {
  if (!known) return category("coverage", null, "Certificate data is not available yet.");
  const products = new Set(offers.map((offer) => offer.productId).filter(Boolean));
  if (products.size === 0) return category("coverage", null, "No products listed.");
  const covered = new Set(certificates.filter((certificate) => products.has(certificate.productId)).map((certificate) => certificate.productId));
  return category("coverage", (100 * covered.size) / products.size, `${covered.size} of ${products.size} listed products have a verified certificate.`);
}

function availabilityCategory(offers: ScoreOffer[]): ScoreCategory {
  if (offers.length === 0) return category("availability", null, "No listings to check.");
  const inStock = offers.filter((offer) => offer.inStock).length;
  return category("availability", (100 * inStock) / offers.length, `${inStock} of ${offers.length} listings are in stock.`);
}

function reliabilityCategory(offers: ScoreOffer[], history: Map<string, ScoreHistoryPoint[]> | null): ScoreCategory {
  if (!history) return category("reliability", null, "Price history is not available yet.");
  const series = offers
    .map((offer) => history.get(offer.id) ?? [])
    .filter((points) => points.length >= 2);
  if (series.length === 0) return category("reliability", null, "At least two recorded prices are needed.");
  const score = average(series.map(seriesReliability));
  return category("reliability", score, `Based on ${series.length} listing${series.length === 1 ? "" : "s"} with repeated price checks.`);
}

function seriesReliability(points: ScoreHistoryPoint[]): number {
  let change = 0;
  let steps = 0;
  let inStock = 0;
  for (const point of points) if (point.inStock) inStock += 1;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const next = points[index];
    if (!previous || !next || !(previous.price > 0)) continue;
    change += Math.min(1, Math.abs(next.price - previous.price) / previous.price);
    steps += 1;
  }
  const stability = steps === 0 ? 100 : clamp(100 * (1 - change / steps));
  const stock = (100 * inStock) / points.length;
  return 0.5 * stability + 0.5 * stock;
}

function overallScore(categories: ScoreCategory[]): number | null {
  let weighted = 0;
  let weight = 0;
  for (const category of categories) {
    if (category.score == null) continue;
    const categoryWeight = SCORE_WEIGHTS[category.key];
    weighted += category.score * categoryWeight;
    weight += categoryWeight;
  }
  if (weight === 0) return null;
  return clamp(weighted / weight);
}

function assignRanks(cards: VendorScorecard[]): VendorScorecard[] {
  const ranked = cards
    .filter((card) => card.overall != null)
    .sort((left, right) => (right.overall ?? 0) - (left.overall ?? 0) || left.name.localeCompare(right.name));
  let rank = 0;
  let previous: number | null = null;
  for (const card of ranked) {
    if (previous == null || card.overall !== previous) rank += 1;
    previous = card.overall;
    card.rank = rank;
    card.rankedCount = ranked.length;
  }
  return [...cards].sort((left, right) => {
    if (left.rank == null && right.rank == null) return left.name.localeCompare(right.name);
    if (left.rank == null) return 1;
    if (right.rank == null) return -1;
    return left.rank - right.rank || left.name.localeCompare(right.name);
  });
}

function category(key: ScoreCategoryKey, score: number | null, detail: string): ScoreCategory {
  return { key, label: CATEGORY_LABELS[key], score: score == null ? null : clamp(score), detail };
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}
