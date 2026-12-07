export const HISTORY_DAY_MS = 86_400_000;

export const HISTORY_RANGES = [
  { id: "30d", label: "30 days", days: 30 },
  { id: "90d", label: "90 days", days: 90 },
  { id: "12m", label: "12 months", days: 365 },
] as const;

export type HistoryRangeId = (typeof HISTORY_RANGES)[number]["id"];

export type TrackedPoint = {
  effectivePrice: number;
  observedAt: number;
};

export type TrackedOffer = {
  priceId: string;
  size: string;
  points: TrackedPoint[];
};

export type PriceStep = {
  at: number;
  price: number;
};

export type PriceWindow = {
  lowest: number | null;
  highest: number | null;
  current: number | null;
  average: number | null;
  start: number;
  end: number;
  points: PriceStep[];
};

/** Lowest tracked price across the selected offers, carried forward between changes. */
export function priceWindow(
  offers: TrackedOffer[],
  size: string,
  priceId: string | "lowest",
  rangeDays: number,
  now: number,
): PriceWindow {
  const start = now - rangeDays * HISTORY_DAY_MS;
  const timelines = offers
    .filter((offer) => offer.size === size && (priceId === "lowest" || offer.priceId === priceId))
    .map((offer) =>
      offer.points
        .filter((point) => Number.isFinite(point.effectivePrice) && Number.isFinite(point.observedAt) && point.observedAt <= now)
        .map((point) => ({ ...point, effectivePrice: cents(point.effectivePrice) }))
        .sort((a, b) => a.observedAt - b.observedAt),
    );

  const events = new Set<number>([start, now]);
  for (const timeline of timelines) {
    for (const point of timeline) {
      if (point.observedAt > start) events.add(point.observedAt);
    }
  }

  const series: PriceStep[] = [];
  for (const at of [...events].sort((a, b) => a - b)) {
    let low: number | null = null;
    for (const timeline of timelines) {
      const price = priceAt(timeline, at);
      if (price == null) continue;
      low = low == null ? price : Math.min(low, price);
    }
    if (low == null) continue;
    series.push({ at, price: low });
  }

  const points = compactPriceSteps(series);
  const latest = points[points.length - 1];
  if (!latest) {
    return { lowest: null, highest: null, current: null, average: null, start, end: now, points: [] };
  }

  return {
    lowest: Math.min(...points.map((point) => point.price)),
    highest: Math.max(...points.map((point) => point.price)),
    current: latest.price,
    average: timeWeightedAverage(points),
    start,
    end: now,
    points,
  };
}

function priceAt(points: TrackedPoint[], at: number): number | null {
  let price: number | null = null;
  for (const point of points) {
    if (point.observedAt <= at) price = point.effectivePrice;
    else break;
  }
  return price;
}

function compactPriceSteps(points: PriceStep[]): PriceStep[] {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length <= 2) return points;
  const kept: PriceStep[] = [first];
  for (let index = 1; index < points.length - 1; index++) {
    const point = points[index];
    const previous = kept[kept.length - 1];
    if (point && previous && point.price !== previous.price) kept.push(point);
  }
  const tail = kept[kept.length - 1];
  if (tail && tail.at !== last.at) kept.push(last);
  return kept;
}

function timeWeightedAverage(points: PriceStep[]): number {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length === 1) return first?.price ?? last?.price ?? 0;
  let weighted = 0;
  let duration = 0;
  for (let index = 0; index < points.length - 1; index++) {
    const current = points[index];
    const next = points[index + 1];
    if (!current || !next) continue;
    const span = next.at - current.at;
    weighted += current.price * span;
    duration += span;
  }
  if (duration <= 0) return last.price;
  return weighted / duration;
}

function cents(price: number): number {
  return Math.round(price * 100) / 100;
}
