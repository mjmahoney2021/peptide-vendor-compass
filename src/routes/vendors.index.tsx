import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { seo, vendorsQuery } from "@/lib/catalog";

export const Route = createFileRoute("/vendors/")({
  head: () => ({ meta: seo("Peptide vendors", "Ratings, shipping regions and coupons for every peptide vendor we track.") }),
  loader: ({ context }) => context.queryClient.ensureQueryData(vendorsQuery()),
  component: Vendors,
});

function Vendors() {
  const { data } = useSuspenseQuery(vendorsQuery());
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Vendors</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {data.map((v) => (
          <Link key={v.id} to="/vendors/$slug" params={{ slug: v.slug }} className="rounded-2xl border bg-card p-5 shadow-soft hover:border-primary/40">
            <div className="flex items-center justify-between gap-2">
              <h2 className="truncate font-display text-lg font-semibold">{v.name}</h2>
              <span className="flex shrink-0 items-center gap-1 text-sm"><Star className="h-4 w-4 fill-current text-warning" />{v.rating}</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{v.description}</p>
            <p className="mt-3 text-xs text-muted-foreground">Ships from {v.ships_from} · {v.prices.length} listings</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
