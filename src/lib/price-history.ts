export const PRICE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

const DEFAULT_LIMIT = 500;
const MAX_LIMIT = 1000;

export type HistoryPoint = {
  id: number;
  listPrice: string;
  effectivePrice: string;
  inStock: boolean;
  couponCode: string | null;
  couponPercent: string | null;
  source: string;
  observedAt: string;
};

export type HistoryRow = {
  id: number | string;
  price_id: string;
  list_price: number | string;
  effective_price: number | string;
  in_stock: boolean;
  coupon_code: string | null;
  coupon_percent: number | string | null;
  source: string;
  observed_at: string;
};

export function parseHistoryLimit(raw: string | null): number | null {
  if (raw == null || raw === "") return DEFAULT_LIMIT;
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  if (value < 1 || value > MAX_LIMIT) return null;
  return value;
}

export function toHistoryPoint(row: HistoryRow): HistoryPoint {
  return {
    id: Number(row.id),
    listPrice: decimal(row.list_price),
    effectivePrice: decimal(row.effective_price),
    inStock: row.in_stock,
    couponCode: row.coupon_code,
    couponPercent: row.coupon_percent == null ? null : decimal(row.coupon_percent),
    source: row.source,
    observedAt: row.observed_at,
  };
}

function decimal(value: number | string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return amount.toFixed(2);
}
