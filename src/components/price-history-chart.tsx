import { Component, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { money, productPriceHistoryQuery } from "@/lib/catalog";
import { HISTORY_DAY_MS, HISTORY_RANGES, priceWindow, type HistoryRangeId, type TrackedOffer } from "@/lib/price-history-chart";
import { PriceHistoryUnavailable } from "@/lib/price-history-read";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

export type ChartOffer = {
  priceId: string;
  size: string;
  vendorName: string;
};

const chartConfig = {
  price: { label: "Price", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function PriceHistoryChart({ offers }: { offers: ChartOffer[] }) {
  const ids = offers.map((offer) => offer.priceId);
  const history = useQuery({ ...productPriceHistoryQuery(ids), enabled: ids.length > 0 });
  const [ready, setReady] = useState(false);
  const [range, setRange] = useState<HistoryRangeId>("30d");
  const [size, setSize] = useState(offers[0]?.size ?? "");
  const [vendorId, setVendorId] = useState<string | "lowest">("lowest");

  useEffect(() => {
    setReady(true);
  }, []);

  const sizes = [...new Set(offers.map((offer) => offer.size))];
  const activeSize = sizes.includes(size) ? size : (sizes[0] ?? "");
  const sizeOffers = offers.filter((offer) => offer.size === activeSize);
  const activeVendor = vendorId === "lowest" || sizeOffers.some((offer) => offer.priceId === vendorId) ? vendorId : "lowest";
  const rangeDays = HISTORY_RANGES.find((item) => item.id === range)?.days ?? 30;

  const summary =
    ready && history.data
      ? priceWindow(toTrackedOffers(offers, history.data), activeSize, activeVendor, rangeDays, Date.now())
      : null;
  const selectedVendor = sizeOffers.find((offer) => offer.priceId === activeVendor);
  const firstPoint = summary?.points[0];

  return (
    <section className="mt-12" aria-labelledby="price-history-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="price-history-heading" className="font-display text-2xl font-bold">
            Price history
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {selectedVendor
              ? `${selectedVendor.vendorName} · ${activeSize}`
              : sizeOffers.length > 1
                ? `Lowest price across vendors for ${activeSize}`
                : `${sizeOffers[0]?.vendorName ?? "Vendor"} · ${activeSize}`}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:w-auto" role="group" aria-label="Price history range">
          {HISTORY_RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={range === item.id}
              onClick={() => setRange(item.id)}
              className={cn(
                "min-h-9 rounded-full px-1.5 text-xs font-medium sm:px-3 sm:text-sm",
                range === item.id ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {sizes.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Vial size">
          {sizes.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === activeSize}
              onClick={() => setSize(item)}
              className={cn(
                "min-h-9 rounded-full px-3 text-sm font-medium",
                item === activeSize ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
              )}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {sizeOffers.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Vendor">
          <FilterButton pressed={activeVendor === "lowest"} onClick={() => setVendorId("lowest")}>
            Lowest
          </FilterButton>
          {sizeOffers.map((offer) => (
            <FilterButton key={offer.priceId} pressed={activeVendor === offer.priceId} onClick={() => setVendorId(offer.priceId)}>
              {offer.vendorName}
            </FilterButton>
          ))}
        </div>
      )}

      {history.isError ? (
        <p className="mt-4 text-sm text-muted-foreground">{historyMessage(history.error)}</p>
      ) : !summary ? (
        <HistorySkeleton />
      ) : summary.points.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No tracked prices for this selection yet.</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Lowest price" value={summary.lowest} />
            <Stat label="Highest price" value={summary.highest} />
            <Stat label="Current price" value={summary.current} />
            <Stat label="Average price" value={summary.average} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Average counts how long each price lasted.
            {firstPoint && firstPoint.at > summary.start + HISTORY_DAY_MS
              ? ` Tracking for this range starts ${format(new Date(firstPoint.at), "MMM d, yyyy")}.`
              : ""}
          </p>
          <div className="mt-3 rounded-2xl border bg-card p-3 shadow-soft sm:p-5">
            <ChartBoundary>
            <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full min-w-0 sm:h-72">
              <LineChart data={summary.points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="at"
                  type="number"
                  scale="linear"
                  domain={[summary.start, summary.end]}
                  tickFormatter={(value) => format(new Date(Number(value)), rangeDays > 90 ? "MMM yyyy" : "MMM d")}
                  minTickGap={28}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  domain={priceDomain(summary.points)}
                  tickFormatter={(value) => money(Number(value))}
                  width={64}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={4}
                />
                <ChartTooltip
                  content={({ active, payload }) => {
                    const point = payload?.[0]?.payload as { at?: number; price?: number } | undefined;
                    if (!active || point?.at == null || point.price == null) return null;
                    return (
                      <div className="rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
                        <p className="text-muted-foreground">{format(new Date(point.at), "MMM d, yyyy")}</p>
                        <p className="font-mono font-medium tabular-nums">{money(point.price)}</p>
                      </div>
                    );
                  }}
                />
                <Line
                  type="stepAfter"
                  dataKey="price"
                  stroke="var(--color-price)"
                  strokeWidth={2}
                  dot={summary.points.length === 1}
                  isAnimationActive={false}
                />
              </LineChart>
            </ChartContainer>
            </ChartBoundary>
          </div>
        </>
      )}
    </section>
  );
}

function FilterButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "min-h-9 shrink-0 rounded-full px-3 text-sm font-medium",
        pressed ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums sm:text-xl">{value == null ? "—" : money(value)}</p>
    </div>
  );
}

class ChartBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <p className="py-8 text-center text-sm text-muted-foreground">Couldn't draw this chart.</p>;
    }
    return this.props.children;
  }
}

function HistorySkeleton() {
  return (
    <div className="mt-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-16 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="mt-4 h-56 animate-pulse rounded-xl bg-muted sm:h-72" />
    </div>
  );
}

function historyMessage(error: unknown): string {
  if (error instanceof PriceHistoryUnavailable) return error.message;
  return "Couldn't load price history.";
}

function toTrackedOffers(offers: ChartOffer[], history: { priceId: string; history: { effectivePrice: string; observedAt: string }[] }[]): TrackedOffer[] {
  return offers.map((offer) => ({
    priceId: offer.priceId,
    size: offer.size,
    points: (history.find((row) => row.priceId === offer.priceId)?.history ?? []).map((point) => ({
      effectivePrice: Number(point.effectivePrice),
      observedAt: Date.parse(point.observedAt),
    })),
  }));
}

function priceDomain(points: { price: number }[]): [number, number] {
  const prices = points.map((point) => point.price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const span = high - low;
  const pad = span === 0 ? Math.max(Math.abs(low) * 0.08, 1) : span * 0.2;
  return [Math.max(0, low - pad), high + pad];
}
