import { Link } from "@tanstack/react-router";
import type { VendorScorecard } from "@/lib/vendor-score";

export function VendorScoreSummary({ card }: { card: VendorScorecard }) {
  return (
    <section className="mt-8" aria-labelledby="vendor-score-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="vendor-score-heading" className="font-display text-2xl font-bold">Score</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {card.rank == null ? "Not enough listings for a rank yet." : `Ranked ${card.rank} of ${card.rankedCount}.`}
          </p>
        </div>
        <p className="font-display text-4xl font-bold">{card.overall == null ? "—" : card.overall}</p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {card.categories.map((category) => (
          <article key={category.key} className="rounded-2xl border bg-card p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-semibold">{category.label}</h3>
              <p className="text-lg font-bold">{category.score == null ? "—" : category.score}</p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
              <div className="h-full rounded-full bg-primary" style={{ width: `${category.score ?? 0}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{category.detail}</p>
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">The score blends the categories that have data: price 25, quality 20, certificates 20, stock 20, and how steady the price has been 15. A higher score is not a recommendation to buy.</p>
    </section>
  );
}

export function VendorRankingList({ cards, currentId }: { cards: VendorScorecard[]; currentId?: string }) {
  const ranked = cards.filter((card) => card.rank != null);
  if (ranked.length === 0) return null;
  return (
    <section className="mt-8" aria-labelledby="vendor-ranking-heading">
      <h2 id="vendor-ranking-heading" className="font-display text-2xl font-bold">Rankings</h2>
      <ol className="mt-4 divide-y rounded-2xl border bg-card">
        {ranked.map((card) => (
          <li key={card.vendorId} className={card.vendorId === currentId ? "bg-secondary/60" : undefined}>
            <Link to="/vendors/$slug" params={{ slug: card.slug }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 text-sm hover:text-primary">
              <span className="w-6 font-bold">{card.rank}</span>
              <span className="truncate font-medium">{card.name}</span>
              <span className="font-bold">{card.overall}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
