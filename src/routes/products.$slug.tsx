import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Star } from "lucide-react";
import { AlertSignup } from "@/components/alert-signup";
import { CoaList, type ShopCoaLink } from "@/components/coa-list";
import { RelatedGuides } from "@/components/guide-article";
import { PriceHistoryChart } from "@/components/price-history-chart";
import { SponsoredLabel } from "@/components/vendor-spotlight";
import { formatPurity } from "@/lib/coa";
import { isFeatured, pinSponsored } from "@/lib/featured";
import { coaListQuery, goUrl, milligrams, money, perMg, productPriceHistoryQuery, productQuery, seo } from "@/lib/catalog";
import { guidesQuery } from "@/lib/seo-guides-read";

export const Route = createFileRoute("/products/$slug")({
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(productQuery(params.slug));
    if (product.prices.length > 0) {
      try {
        await context.queryClient.prefetchQuery(productPriceHistoryQuery(product.prices.map((price) => price.id)));
      } catch {
        // The chart reports a missing history table on its own.
      }
    }
    try {
      await context.queryClient.prefetchQuery(coaListQuery({ productId: product.id }));
    } catch {
      // The certificate section reports a missing table on its own.
    }
    try {
      await context.queryClient.prefetchQuery(guidesQuery());
    } catch {
      // Guide links stay hidden when the guide query fails.
    }
    return product;
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? seo(`${loaderData.name} price comparison`, `Compare ${loaderData.name} prices from ${loaderData.prices.length} vendors. ${loaderData.description}`)
      : [{ title: "Product | Compara Peptidos" }, { name: "robots", content: "noindex" }],
  }),
  component: Product,
  notFoundComponent: () => <p className="mx-auto max-w-6xl px-4 py-20">Product not found. <Link to="/products" search={{ q: "" }} className="text-primary">Browse all</Link></p>,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="mx-auto max-w-6xl px-4 py-20">Couldn't load this product: {error instanceof Error ? error.message : "Unknown error"}</p>,
});

function shopCertificateLinks(prices: { size: string; coaUrl?: string | null; vendors?: { slug: string; name: string } | null }[]): ShopCoaLink[] {
  const grouped = new Map<string, { label: string; href: string; sizes: string[] }>();
  for (const price of prices) {
    if (!price.coaUrl || !price.vendors) continue;
    const key = `${price.vendors.slug}|${price.coaUrl}`;
    const current = grouped.get(key);
    if (current) current.sizes.push(price.size);
    else grouped.set(key, { label: price.vendors.name, href: price.coaUrl, sizes: [price.size] });
  }
  return [...grouped.entries()].map(([key, link]) => ({
    key,
    href: link.href,
    label: link.sizes.length === 1 ? `${link.label} ${link.sizes[0]}` : link.label,
  }));
}

function defaultSize(prices: { size: string; in_stock: boolean }[]): string {
  const counts = new Map<string, number>();
  for (const price of prices) {
    if (!price.in_stock) continue;
    counts.set(price.size, (counts.get(price.size) ?? 0) + 1);
  }
  const sizes = [...(counts.size > 0 ? counts.keys() : new Set(prices.map((price) => price.size)))];
  return sizes.sort((left, right) => (counts.get(right) ?? 0) - (counts.get(left) ?? 0) || (milligrams(left) ?? 0) - (milligrams(right) ?? 0))[0] ?? "";
}

function Product() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(productQuery(slug));
  const certificates = useQuery(coaListQuery({ productId: data.id }));
  const sizes = [...new Set(data.prices.map((price) => price.size))].sort((left, right) => (milligrams(left) ?? Number.MAX_SAFE_INTEGER) - (milligrams(right) ?? Number.MAX_SAFE_INTEGER));
  const [chosen, setChosen] = useState("");
  const active = sizes.includes(chosen) ? chosen : defaultSize(data.prices);
  const rows = data.prices.filter((price) => price.size === active).sort((left, right) => Number(right.in_stock) - Number(left.in_stock) || Number(left.price) - Number(right.price));
  const ordered = pinSponsored(rows);
  const best = rows.find((price) => price.in_stock) ?? rows[0];
  const deal = rows.find((price) => price.in_stock);
  const pinned = ordered.filter((price) => price.in_stock && isFeatured(price.vendors ?? {}));
  const purityFor = (vendorSlug: string | undefined) => certificates.data?.find((coa) => coa.vendorSlug === vendorSlug);
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <Link to="/products" search={{ q: "" }} className="text-sm text-muted-foreground hover:text-foreground">← All products</Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">{data.category}</span>
          <h1 className="mt-3 font-display text-4xl font-bold">{data.name}</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">{data.description}</p>
          <RelatedGuides productSlug={data.slug} />
        </div>
        {best && (
          <div className="rounded-2xl border bg-card p-5 shadow-soft">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{best.in_stock ? "Lowest in stock" : "Last listed price"}</p>
            <p className="mt-1 text-3xl font-bold">{money(best.price)}</p>
            <p className="text-sm text-muted-foreground">{best.size} at {best.vendors?.name}{perMg(best.price, best.size) == null ? "" : ` · ${money(perMg(best.price, best.size) ?? 0)}/mg`}</p>
            <p className={`mt-2 text-sm font-medium ${best.in_stock ? "text-success" : "text-muted-foreground"}`}>{best.in_stock ? "In stock" : "Out of stock"}</p>
            {deal ? <a href={goUrl(deal.id)} rel="sponsored nofollow noopener" target="_blank" className="mt-4 block rounded-xl bg-primary py-2.5 text-center text-sm font-semibold text-primary-foreground hover:bg-primary/90">Visit shop</a> : <p className="mt-4 rounded-xl border border-dashed py-2.5 text-center text-sm text-muted-foreground">No shop has this size in stock</p>}
          </div>
        )}
      </div>
      <h2 className="mt-12 font-display text-2xl font-bold">Compare {active || "prices"}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {sizes.map((size) => (
          <button key={size} type="button" onClick={() => setChosen(size)} className={`rounded-full border px-3 py-1.5 text-sm font-medium ${size === active ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary"}`}>{size}</button>
        ))}
      </div>
      {pinned.length > 0 && <p className="mt-3 text-sm text-muted-foreground">A Sponsored row is a paid placement. It sits above this size and does not change which vial is cheapest.</p>}
      <div className="mt-4 overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-secondary text-left text-muted-foreground">
            <tr><th className="p-4">Vendor</th><th className="p-4">Price</th><th className="p-4">Per mg</th><th className="p-4">Coupon</th><th className="p-4">Purity</th><th className="p-4">Stock</th><th className="p-4" /></tr>
          </thead>
          <tbody>
            {ordered.map((r) => {
              const certificate = purityFor(r.vendors?.slug);
              const unit = perMg(r.price, r.size);
              return (
                <tr key={r.id} className="border-t">
                  <td className="p-4">
                    {r.vendors && <Link to="/vendors/$slug" params={{ slug: r.vendors.slug }} className="font-semibold hover:text-primary">{r.vendors.name}</Link>}
                    {pinned.includes(r) && <div className="mt-1"><SponsoredLabel /></div>}
                    <div className="flex items-center gap-1 text-xs text-muted-foreground"><Star className="h-3 w-3 fill-current text-warning" />{r.vendors?.rating} · {r.vendors?.ships_from}</div>
                  </td>
                  <td className="p-4 font-bold">{money(r.price)} {r.id === best?.id && r.in_stock && <span className="ml-1 rounded bg-success/15 px-1.5 py-0.5 text-xs font-semibold text-success">Lowest</span>}</td>
                  <td className="p-4">{unit == null ? "—" : money(unit)}</td>
                  <td className="p-4">{r.vendors?.coupon_code ? <code className="rounded bg-accent px-2 py-0.5 text-xs">{r.vendors.coupon_code}</code> : "—"}</td>
                  <td className="p-4">{certificate ? formatPurity(certificate.purity) : "—"}{r.coaUrl && <a href={r.coaUrl} target="_blank" rel="nofollow noopener noreferrer" className="mt-1 block text-xs font-semibold text-primary hover:underline">Shop COA</a>}</td>
                  <td className="p-4">{r.in_stock ? <span className="rounded bg-success/15 px-1.5 py-0.5 text-xs font-semibold text-success">In stock</span> : <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">Out of stock</span>}</td>
                  <td className="p-4 text-right">{r.in_stock ? <a href={goUrl(r.id)} rel="sponsored nofollow noopener" target="_blank" className="rounded-lg border px-3 py-1.5 font-medium hover:border-primary hover:text-primary">Visit</a> : <span className="text-muted-foreground">Unavailable</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Prices can change. A shop that lists dollars is shown in pesos at the official daily rate. We may earn a commission when you leave through a shop link.</p>
      <AlertSignup target="product" slug={data.slug} name={data.name} />
      <CoaList scope={{ productId: data.id }} shopLinks={shopCertificateLinks(ordered)} />
      {data.prices.length > 0 && (
        <PriceHistoryChart
          offers={data.prices.map((price) => ({
            priceId: price.id,
            size: price.size,
            vendorName: price.vendors?.name ?? "Vendor",
          }))}
        />
      )}
    </div>
  );
}
