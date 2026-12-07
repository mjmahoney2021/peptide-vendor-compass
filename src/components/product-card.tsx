import { Link } from "@tanstack/react-router";
import { money } from "@/lib/catalog";

export function ProductCard({ p }: { p: { slug: string; name: string; category: string; lowest: number | null; offers: number } }) {
  return (
    <Link to="/products/$slug" params={{ slug: p.slug }} className="group rounded-2xl border bg-card p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40">
      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">{p.category}</span>
      <h3 className="mt-3 font-display text-lg font-semibold group-hover:text-primary">{p.name}</h3>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <p className="text-xs text-muted-foreground">From</p>
          <p className="text-2xl font-bold">{p.lowest === null ? "—" : money(p.lowest)}</p>
        </div>
        <p className="text-xs text-muted-foreground">{p.offers} offers</p>
      </div>
    </Link>
  );
}
