import { Link } from "@tanstack/react-router";
import { SPONSORED_DISCLOSURE, SPONSORED_LABEL, type FeaturedVendor } from "@/lib/featured";

export function SponsoredLabel() {
  return <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{SPONSORED_LABEL}</span>;
}

export function SponsoredDisclosure() {
  return <p className="text-sm text-muted-foreground">{SPONSORED_DISCLOSURE}</p>;
}

export function VendorSpotlight({ vendors }: { vendors: FeaturedVendor[] }) {
  if (vendors.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-12" aria-labelledby="vendor-spotlight-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="vendor-spotlight-heading" className="font-display text-2xl font-bold">Vendor spotlight</h2>
        <SponsoredDisclosure />
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {vendors.map((vendor) => (
          <Link key={vendor.id} to="/vendors/$slug" params={{ slug: vendor.slug }} className="rounded-2xl border bg-card p-5 shadow-soft hover:border-primary/40">
            <SponsoredLabel />
            <h3 className="mt-3 font-display text-lg font-semibold">{vendor.name}</h3>
            <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{vendor.description}</p>
            {vendor.shipsFrom && <p className="mt-3 text-xs text-muted-foreground">Ships from {vendor.shipsFrom}</p>}
          </Link>
        ))}
      </div>
    </section>
  );
}
