import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { goUrl, money, seo, vendorQuery } from "@/lib/catalog";

export const Route = createFileRoute("/vendors/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(vendorQuery(params.slug)),
  head: ({ loaderData }) => ({
    meta: loaderData ? seo(`${loaderData.name} review & prices`, loaderData.description) : [{ title: "Vendor | Compara Peptidos" }, { name: "robots", content: "noindex" }],
  }),
  component: Vendor,
  notFoundComponent: () => <p className="mx-auto max-w-6xl px-4 py-20">Vendor not found.</p>,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="mx-auto max-w-6xl px-4 py-20">Couldn't load vendor: {error instanceof Error ? error.message : "Unknown error"}</p>,
});

function Vendor() {
  const { slug } = Route.useParams();
  const { data: v } = useSuspenseQuery(vendorQuery(slug));
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <Link to="/vendors" className="text-sm text-muted-foreground hover:text-foreground">← All vendors</Link>
      <h1 className="mt-4 font-display text-4xl font-bold">{v.name}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{v.description}</p>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <span className="rounded-full border px-3 py-1">★ {v.rating}</span>
        <span className="rounded-full border px-3 py-1">Ships from {v.ships_from}</span>
        {v.coupon_code && <span className="rounded-full bg-accent px-3 py-1 text-accent-foreground">Coupon: {v.coupon_code}</span>}
      </div>
      <h2 className="mt-10 font-display text-2xl font-bold">Products</h2>
      <div className="mt-4 divide-y rounded-2xl border bg-card">
        {v.prices.map((r) => (
          <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 sm:flex sm:justify-between">
            <div className="min-w-0">
              {r.products && <Link to="/products/$slug" params={{ slug: r.products.slug }} className="font-semibold hover:text-primary">{r.products.name}</Link>}
              <p className="text-xs text-muted-foreground">{r.size} · {r.in_stock ? "In stock" : "Out of stock"}</p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="font-bold">{money(r.price)}</span>
              <a href={goUrl(r.id)} rel="sponsored nofollow noopener" target="_blank" className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">Visit</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
