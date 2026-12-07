import { supabase } from "@/integrations/supabase/client";
import { toHistoryPoint, type HistoryPoint, type HistoryRow } from "@/lib/price-history";

export class PriceHistoryUnavailable extends Error {
  constructor() {
    super("Price history is not available");
    this.name = "PriceHistoryUnavailable";
  }
}

type QueryError = { message: string; code?: string };

type HistoryFilter = {
  eq: (column: string, value: string) => HistoryFilter;
  in: (column: string, values: string[]) => HistoryFilter;
  order: (column: string, options: { ascending: boolean }) => HistoryFilter;
  limit: (count: number) => Promise<{ data: HistoryRow[] | null; error: QueryError | null }>;
};

type HistoryTable = {
  from: (table: "price_history") => {
    select: (columns: string) => HistoryFilter;
  };
};

const HISTORY_COLUMNS =
  "id, price_id, list_price, effective_price, in_stock, coupon_code, coupon_percent, source, observed_at";

export async function historyForPrice(priceId: string, limit: number): Promise<HistoryPoint[]> {
  const grouped = await historyForPrices([priceId], limit);
  return grouped.get(priceId) ?? [];
}

export async function historyForPrices(
  priceIds: string[],
  limit: number,
): Promise<Map<string, HistoryPoint[]>> {
  const grouped = new Map<string, HistoryPoint[]>();
  if (priceIds.length === 0) return grouped;

  const rows = await Promise.all(priceIds.map((priceId) => loadPriceHistory(priceId, limit)));
  priceIds.forEach((priceId, index) => {
    grouped.set(priceId, rows[index].map(toHistoryPoint));
  });
  return grouped;
}

async function loadPriceHistory(priceId: string, limit: number): Promise<HistoryRow[]> {
  const history = supabase as unknown as HistoryTable;
  const { data, error } = await history
    .from("price_history")
    .select(HISTORY_COLUMNS)
    .eq("price_id", priceId)
    .order("observed_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);

  if (error) {
    if (isMissingHistory(error)) throw new PriceHistoryUnavailable();
    throw new Error(error.message);
  }
  // Keep the newest `limit` rows, then return them oldest-first.
  return (data ?? []).reverse();
}

function isMissingHistory(error: QueryError): boolean {
  const message = error.message.toLowerCase();
  return error.code === "PGRST205" || error.code === "42P01" || message.includes("price_history");
}
