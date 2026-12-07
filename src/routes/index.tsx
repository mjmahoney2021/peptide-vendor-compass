import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search } from "lucide-react";
import { productsQuery, seo } from "@/lib/catalog";
import { featuredVendorsQuery } from "@/lib/featured-read";
import { ProductCard } from "@/components/product-card";
import { VendorSpotlight } from "@/components/vendor-spotlight";

export const Route = createFileRoute("/")({
  head: () => ({ meta: seo("Compare peptide prices in pesos", "Shops that ship in Colombia, on one list. Dollar prices are converted at the official daily rate so you can compare a vial.") }),
  loader: ({ context }) => {
    const products = context.queryClient.ensureQueryData(productsQuery());
    void context.queryClient.prefetchQuery(featuredVendorsQuery()).catch(() => undefined);
    return products;
  },
  component: Index,
});

function Index() {
  const { data } = useSuspenseQuery(productsQuery());
  const featured = useQuery(featuredVendorsQuery());
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const list = term ? data.filter((product) => `${product.name} ${product.category}`.toLowerCase().includes(term)) : data;
  return (
    <>
      <section className="bg-hero">
        <div className="mx-auto max-w-6xl px-4 py-12 text-center sm:py-16">
          <h1 className="mx-auto max-w-3xl font-display text-4xl font-bold tracking-tight sm:text-6xl">Compare peptide prices in pesos.</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">Shops that ship in Colombia, on one list. A shop that prices in dollars is converted at the official daily rate, so you can compare a vial without doing the exchange yourself.</p>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">Mixing a vial? Use the <Link to="/reconstitution" className="font-medium text-primary">reconstitution calculator</Link>.</p>
          <form
            onSubmit={(e) => e.preventDefault()}
            className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-2xl border bg-card p-2 shadow-elegant"
          >
            <Search className="ml-2 h-5 w-5 shrink-0 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search BPC-157, Semaglutide…" aria-label="Search products" className="min-w-0 flex-1 bg-transparent px-2 py-2 outline-hidden" />
            <button className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Search</button>
          </form>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl font-bold">Browse peptides</h2>
          <Link to="/products" search={{ q: "" }} className="text-sm font-medium text-primary">See the full list →</Link>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">The price on each size is the lowest vial still in stock. If none are available, that size is marked out of stock.</p>
        <div className="mt-6 grid gap-3">
          {list.map((p) => <ProductCard key={p.id} p={p} />)}
          {list.length === 0 && <p className="text-muted-foreground">Nothing matches “{q}”.</p>}
        </div>
      </section>
      <VendorSpotlight vendors={featured.data ?? []} />
    </>
  );
}
