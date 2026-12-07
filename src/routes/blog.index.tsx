import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { postsQuery, seo } from "@/lib/catalog";

export const Route = createFileRoute("/blog/")({
  head: () => ({ meta: seo("Notes", "Notes on prices, certificates, and how Compara Peptidos compares shops.") }),
  loader: ({ context }) => context.queryClient.ensureQueryData(postsQuery()),
  component: Blog,
});

function Blog() {
  const { data } = useSuspenseQuery(postsQuery());
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Notes</h1>
      <p className="mt-3 text-muted-foreground">How we read a price, a certificate, and a shop. These notes do not tell you what to buy.</p>
      <div className="mt-8 space-y-4">
        {data.map((p) => (
          <Link key={p.id} to="/blog/$slug" params={{ slug: p.slug }} className="block rounded-2xl border bg-card p-6 hover:border-primary/40">
            <p className="text-xs text-muted-foreground">{new Date(p.published_at).toLocaleDateString()}</p>
            <h2 className="mt-1 font-display text-xl font-semibold">{p.title}</h2>
            <p className="mt-2 text-muted-foreground">{p.excerpt}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
