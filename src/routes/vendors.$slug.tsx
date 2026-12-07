import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { VendorRankingList, VendorScoreSummary } from "@/components/vendor-rankings";
import { AlertSignup } from "@/components/alert-signup";
import { RelatedGuides } from "@/components/guide-article";
import { CoaList, type ShopCoaLink } from "@/components/coa-list";
import { coaListQuery, goUrl, money, perMg, seo, vendorQuery } from "@/lib/catalog";
import { vendorScoresQuery } from "@/lib/vendor-score-read";
import { guidesQuery } from "@/lib/seo-guides-read";
import { isFeatured, SPONSORED_DISCLOSURE } from "@/lib/featured";
import { SponsoredLabel } from "@/components/vendor-spotlight";

export const Route = createFileRoute("/vendors/$slug")({
  loader: async ({ context, params }) => {
    const vendor = await context.queryClient.ensureQueryData(vendorQuery(params.slug));
    try {
      await context.queryClient.prefetchQuery(coaListQuery({ vendorId: vendor.id }));
    } catch {
      // The certificate section reports a missing table on its own.
    }
    try {
      await context.queryClient.prefetchQuery(vendorScoresQuery());
    } catch {
      // Rankings render after the vendor details if the score query fails.
    }
    try {
      await context.queryClient.prefetchQuery(guidesQuery());
    } catch {
      // Guide links stay hidden when the guide query fails.
    }
    return vendor;
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? seo(`${loaderData.name} review & prices`, loaderData.description) : [{ title: "Vendor | Compara Peptidos" }, { name: "robots", content: "noindex" }],
  }),
  component: Vendor,
  notFoundComponent: () => <p className="mx-auto max-w-6xl px-4 py-20">Vendor not found.</p>,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="mx-auto max-w-6xl px-4 py-20">Couldn't load vendor: {error instanceof Error ? error.message : "Unknown error"}</p>,
});

function vendorCertificateLinks(prices: { id: string; size: string; coaUrl?: string | null; products?: { name: string } | null }[]): ShopCoaLink[] {
  const grouped = new Map<string, { label: string; href: string; sizes: string[] }>();
  for (const price of prices) {
    if (!price.coaUrl) continue;
    const label = price.products?.name ?? "Certificate";
    const current = grouped.get(price.coaUrl);
    if (current) current.sizes.push(price.size);
    else grouped.set(price.coaUrl, { label, href: price.coaUrl, sizes: [price.size] });
  }
  return [...grouped.entries()].map(([href, link]) => ({
    key: href,
    href,
    label: link.sizes.length === 1 ? `${link.label} ${link.sizes[0]}` : link.label,
  }));
}

function Vendor() {
  const { slug } = Route.useParams();
  const { data: v } = useSuspenseQuery(vendorQuery(slug));
  const scores = useQuery(vendorScoresQuery());
  const card = scores.data?.find((item) => item.vendorId === v.id) ?? null;
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <Link to="/vendors" className="text-sm text-muted-foreground hover:text-foreground">← Shops</Link>
      <h1 className="mt-4 font-display text-4xl font-bold">{v.name}</h1>
      {isFeatured(v) && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <SponsoredLabel />
          {SPONSORED_DISCLOSURE}
        </p>
      )}
      <p className="mt-3 max-w-2xl text-muted-foreground">{v.description}</p>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <span className="rounded-full border px-3 py-1">★ {v.rating}</span>
        <span className="rounded-full border px-3 py-1">Ships from {v.ships_from}</span>
        {v.coupon_code && <span className="rounded-full bg-accent px-3 py-1 text-accent-foreground">Coupon: {v.coupon_code}</span>}
      </div>
      {card && <VendorScoreSummary card={card} />}
      {scores.isError && <p className="mt-8 text-sm text-muted-foreground">Scores are unavailable right now.</p>}
      {scores.data && <VendorRankingList cards={scores.data} currentId={v.id} />}
      <RelatedGuides vendorSlug={v.slug} />
      <AlertSignup target="vendor" slug={v.slug} name={v.name} />
      <h2 className="mt-10 font-display text-2xl font-bold">What this shop lists</h2>
      <div className="mt-4 divide-y rounded-2xl border bg-card">
        {v.prices.map((r) => (
          <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 sm:flex sm:justify-between">
            <div className="min-w-0">
              {r.products && <Link to="/products/$slug" params={{ slug: r.products.slug }} className="font-semibold hover:text-primary">{r.products.name}</Link>}
              <p className="text-xs text-muted-foreground">{r.size}{perMg(r.price, r.size) == null ? "" : ` · ${money(perMg(r.price, r.size) ?? 0)}/mg`}</p>
              <p className={`text-xs font-medium ${r.in_stock ? "text-success" : "text-muted-foreground"}`}>{r.in_stock ? "In stock" : "Out of stock"}</p>
              {r.coaUrl && <a href={r.coaUrl} target="_blank" rel="nofollow noopener noreferrer" className="text-xs font-semibold text-primary hover:underline">Shop COA</a>}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="font-bold">{money(r.price)}</span>
              {r.in_stock ? <a href={goUrl(r.id)} rel="sponsored nofollow noopener" target="_blank" className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">Visit</a> : <span className="rounded-lg border border-dashed px-3 py-1.5 text-sm text-muted-foreground">Out of stock</span>}
            </div>
          </div>
        ))}
      </div>
      <CoaList scope={{ vendorId: v.id }} shopLinks={vendorCertificateLinks(v.prices)} />
    </div>
  );
}
