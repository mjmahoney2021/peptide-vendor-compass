import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { productsQuery, seo } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";

export const Route = createFileRoute("/products/")({
  validateSearch: (s: Record<string, unknown>) => ({ q: typeof s["q"] === "string" ? s["q"] : "" }),
  head: () => ({ meta: seo("Peptides", "Every peptide we track, with the lowest in-stock price for each vial size.") }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery()),
  component: Products,
});

function Products() {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(productsQuery());
  const term = q.trim().toLowerCase();
  const list = term ? data.filter((p) => `${p.name} ${p.category}`.toLowerCase().includes(term)) : data;
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Peptides</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">Every peptide we track. Open one to see the shops, the price per milligram, and a certificate link when the shop publishes one.</p>
      <input
        value={q}
        onChange={(e) => void navigate({ to: ".", search: { q: e.target.value }, replace: true })}
        placeholder="Filter products…"
        aria-label="Filter products"
        className="mt-6 w-full max-w-md rounded-xl border bg-card px-4 py-2.5 outline-hidden focus:border-primary"
      />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => <ProductCard key={p.id} p={p} />)}
      </div>
      {list.length === 0 && <p className="mt-8 text-muted-foreground">No products match “{q}”.</p>}
    </div>
  );
}
