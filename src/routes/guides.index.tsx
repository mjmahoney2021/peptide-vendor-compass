import { createFileRoute } from "@tanstack/react-router";
import { seo } from "@/lib/catalog";
import type { GuideKind } from "@/lib/seo-guides";
import { guidesQuery } from "@/lib/seo-guides-read";

const groups: { kind: GuideKind; title: string }[] = [
  { kind: "best", title: "Best vendor" },
  { kind: "cheapest", title: "Cheapest" },
  { kind: "review", title: "Vendor reviews" },
  { kind: "compare", title: "Product comparisons" },
];

export const Route = createFileRoute("/guides/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(guidesQuery()),
  head: ({ loaderData }) => ({
    meta: loaderData && loaderData.length > 0
      ? seo("Guides", "Short pages from the prices on this site: the cheapest vial, a shop review, and a side-by-side of two peptides.")
      : [{ title: "Guides | Compara Peptidos" }, { name: "robots", content: "noindex" }],
    links: loaderData && loaderData.length > 0 ? [{ rel: "canonical", href: "/guides" }] : [],
  }),
  component: Guides,
});

function Guides() {
  const pages = Route.useLoaderData();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Guides</h1>
      <p className="mt-3 text-muted-foreground">Short pages written from the prices on this site: the cheapest vial, a look at one shop, and a side-by-side of two peptides.</p>
      {pages.length === 0 && <p className="mt-8 text-muted-foreground">Guides appear when a product is sold by more than one vendor.</p>}
      {groups.map((group) => {
        const items = pages.filter((page) => page.kind === group.kind);
        if (items.length === 0) return null;
        return (
          <section key={group.kind} className="mt-10">
            <h2 className="font-display text-2xl font-bold">{group.title}</h2>
            <ul className="mt-4 divide-y rounded-2xl border bg-card">
              {items.map((page) => (
                <li key={page.path}>
                  <a href={page.path} className="block p-4 hover:text-primary">
                    <span className="font-semibold">{page.title}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{page.description}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
