import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { goUrl, money, productQuery, seo } from "@/lib/catalog";

export const Route = createFileRoute("/products/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(productQuery(params.slug)),
  head: ({ loaderData }) => ({
    meta: loaderData
      ? seo(`${loaderData.name} price comparison`, `Compare ${loaderData.name} prices from ${loaderData.prices.length} vendors. ${loaderData.description}`)
      : [{ title: "Product | Compara Peptidos" }, { name: "robots", content: "noindex" }],
  }),
  component: Product,
  notFoundComponent: () => <p className="mx-auto max-w-6xl px-4 py-20">Product not found. <Link to="/products" search={{ q: "" }} className="text-primary">Browse all</Link></p>,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="mx-auto max-w-6xl px-4 py-20">Couldn't load this product: {error instanceof Error ? error.message : "Unknown error"}</p>,
});

function Product() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(productQuery(slug));
  const best = data.prices[0];
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <Link to="/products" search={{ q: "" }} className="text-sm text-muted-foreground hover:text-foreground">← All products</Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">{data.category}</span>
          <h1 className="mt-3 font-display text-4xl font-bold">{data.name}</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">{data.description}</p>
        </div>
        {best && (
          <div className="rounded-2xl border bg-card p-5 shadow-soft">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Best price</p>
            <p className="mt-1 text-3xl font-bold">{money(best.price)}</p>
            <p className="text-sm text-muted-foreground">{best.size} at {best.vendors?.name}</p>
            <a href={goUrl(best.id)} rel="sponsored nofollow noopener" target="_blank" className="mt-4 block rounded-xl bg-primary py-2.5 text-center text-sm font-semibold text-primary-foreground hover:bg-primary/90">Go to deal</a>
          </div>
        )}
      </div>
      <h2 className="mt-12 font-display text-2xl font-bold">Compare prices</h2>
      <div className="mt-4 overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-secondary text-left text-muted-foreground">
            <tr><th className="p-4">Vendor</th><th className="p-4">Size</th><th className="p-4">Price</th><th className="p-4">Coupon</th><th className="p-4">Stock</th><th className="p-4" /></tr>
          </thead>
          <tbody>
            {data.prices.map((r, i) => (
              <tr key={r.id} className="border-t">
                <td className="p-4">
                  {r.vendors && <Link to="/vendors/$slug" params={{ slug: r.vendors.slug }} className="font-semibold hover:text-primary">{r.vendors.name}</Link>}
                  <div className="flex items-center gap-1 text-xs text-muted-foreground"><Star className="h-3 w-3 fill-current text-warning" />{r.vendors?.rating} · {r.vendors?.ships_from}</div>
                </td>
                <td className="p-4">{r.size}</td>
                <td className="p-4 font-bold">{money(r.price)} {i === 0 && <span className="ml-1 rounded bg-success/15 px-1.5 py-0.5 text-xs font-semibold text-success">Lowest</span>}</td>
                <td className="p-4">{r.vendors?.coupon_code ? <code className="rounded bg-accent px-2 py-0.5 text-xs">{r.vendors.coupon_code}</code> : "—"}</td>
                <td className="p-4">{r.in_stock ? <span className="text-success">In stock</span> : <span className="text-muted-foreground">Out of stock</span>}</td>
                <td className="p-4 text-right"><a href={goUrl(r.id)} rel="sponsored nofollow noopener" target="_blank" className="rounded-lg border px-3 py-1.5 font-medium hover:border-primary hover:text-primary">Visit</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Prices may change. We may earn a commission from vendor links.</p>
    </div>
  );
}
