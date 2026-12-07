import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ShopCode } from "@/components/shop-code";
import { seo, vendorsQuery } from "@/lib/catalog";
import { isFeatured } from "@/lib/featured";
import { SponsoredLabel } from "@/components/vendor-spotlight";
import { vendorScoresQuery } from "@/lib/vendor-score-read";

export const Route = createFileRoute("/vendors/")({
  head: () => ({ meta: seo("Shops", "Shops that ship in Colombia, ranked from prices, stock, and published certificates.") }),
  loader: ({ context }) => {
    const vendors = context.queryClient.ensureQueryData(vendorsQuery());
    void context.queryClient.prefetchQuery(vendorScoresQuery()).catch(() => undefined);
    return vendors;
  },
  component: Vendors,
});

function Vendors() {
  const { data } = useSuspenseQuery(vendorsQuery());
  const scores = useQuery(vendorScoresQuery());
  const rank = new Map((scores.data ?? []).map((card) => [card.vendorId, card]));
  const ordered = [...data].sort((left, right) => {
    const leftRank = rank.get(left.id)?.rank ?? Number.POSITIVE_INFINITY;
    const rightRank = rank.get(right.id)?.rank ?? Number.POSITIVE_INFINITY;
    return leftRank - rightRank || left.name.localeCompare(right.name);
  });
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Shops</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">Shops that ship in Colombia. The rank comes from prices, stock, and published certificates. A Sponsored label is a paid placement. It does not change which vial is cheapest.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {ordered.map((v) => {
          const card = rank.get(v.id);
          return (
          <Link key={v.id} to="/vendors/$slug" params={{ slug: v.slug }} className="rounded-2xl border bg-card p-5 shadow-soft hover:border-primary/40">
            <div className="flex items-center justify-between gap-2">
              <h2 className="truncate font-display text-lg font-semibold">{v.name}</h2>
              <span className="flex shrink-0 items-center gap-2 text-sm">{isFeatured(v) && <SponsoredLabel />}{v.coupon_code && <ShopCode code={v.coupon_code} />}</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{v.description}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              {card?.rank != null ? `Rank ${card.rank} · Score ${card.overall} · ` : ""}
              Ships from {v.ships_from} · {v.prices.length} listings
            </p>
          </Link>
          );
        })}
      </div>
    </div>
  );
}
