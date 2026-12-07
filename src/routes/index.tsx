import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, ShieldCheck, TrendingDown, Truck } from "lucide-react";
import { productsQuery, seo } from "@/lib/catalog";
import { featuredVendorsQuery } from "@/lib/featured-read";
import { ProductCard } from "@/components/product-card";
import { VendorSpotlight } from "@/components/vendor-spotlight";

export const Route = createFileRoute("/")({
  head: () => ({ meta: seo("Compare research peptide prices", "Compare prices on research peptides across trusted vendors and find the best deal in seconds.") }),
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
  const navigate = useNavigate();
  return (
    <>
      <section className="bg-hero">
        <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:py-28">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">Updated daily</p>
          <h1 className="mx-auto mt-3 max-w-3xl font-display text-4xl font-bold tracking-tight sm:text-6xl">Stop overpaying for research peptides.</h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">Compare live prices from vetted vendors side by side, with coupons and stock status in one place.</p>
          <form
            onSubmit={(e) => { e.preventDefault(); void navigate({ to: "/products", search: { q } }); }}
            className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-2xl border bg-card p-2 shadow-elegant"
          >
            <Search className="ml-2 h-5 w-5 shrink-0 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search BPC-157, Semaglutide…" aria-label="Search products" className="min-w-0 flex-1 bg-transparent px-2 py-2 outline-hidden" />
            <button className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Search</button>
          </form>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-12 sm:grid-cols-3">
        {[[TrendingDown, "Lowest price first", "Every table is sorted so the best deal is on top."], [ShieldCheck, "Vetted vendors", "Ratings and testing info for every seller."], [Truck, "Stock & shipping", "See availability and ship-from region at a glance."]].map(([Icon, t, d]) => {
          const I = Icon as typeof Search;
          return (
            <div key={t as string} className="rounded-2xl border bg-card p-5">
              <I className="h-6 w-6 text-primary" />
              <h3 className="mt-3 font-semibold">{t as string}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{d as string}</p>
            </div>
          );
        })}
      </section>
      <VendorSpotlight vendors={featured.data ?? []} />
      <section className="mx-auto max-w-6xl px-4">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold">Popular peptides</h2>
          <Link to="/products" search={{ q: "" }} className="text-sm font-medium text-primary">View all →</Link>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.slice(0, 6).map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </section>
    </>
  );
}
