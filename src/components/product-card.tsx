import { Link } from "@tanstack/react-router";
import { money, type CatalogSize } from "@/lib/catalog";

export function ProductCard({ p }: { p: { slug: string; name: string; category: string; sizes: CatalogSize[] } }) {
  const sizes = p.sizes.slice(0, 4);
  return (
    <Link to="/products/$slug" params={{ slug: p.slug }} className="group block rounded-2xl border bg-card p-4 shadow-soft transition hover:border-primary/40">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg font-semibold group-hover:text-primary">{p.name}</h3>
        <span className="shrink-0 text-xs text-muted-foreground">{p.category}</span>
      </div>
      {sizes.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No public price yet</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {sizes.map((size) => (
            <li key={size.size} className="min-w-28 rounded-xl bg-secondary px-3 py-2">
              <p className="text-xs text-muted-foreground">{size.size}</p>
              <p className="font-semibold">{money(size.lowest)}</p>
              <p className={`text-xs ${size.inStock ? "text-success" : "text-muted-foreground"}`}>
                {size.inStock ? "In stock" : "Out of stock"}
                {size.perMg == null ? "" : ` · ${money(size.perMg)}/mg`}
              </p>
            </li>
          ))}
          {p.sizes.length > sizes.length && <li className="self-center text-xs text-muted-foreground">+{p.sizes.length - sizes.length} sizes</li>}
        </ul>
      )}
    </Link>
  );
}
