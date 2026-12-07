import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { postsQuery, seo } from "@/lib/catalog";

export const Route = createFileRoute("/blog/")({
  head: () => ({ meta: seo("Blog", "Guides on buying research peptides smarter: pricing, testing and vendor quality.") }),
  loader: ({ context }) => context.queryClient.ensureQueryData(postsQuery()),
  component: Blog,
});

function Blog() {
  const { data } = useSuspenseQuery(postsQuery());
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Blog</h1>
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
