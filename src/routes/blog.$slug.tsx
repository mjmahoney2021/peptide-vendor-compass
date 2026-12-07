import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { postQuery, seo } from "@/lib/catalog";

export const Route = createFileRoute("/blog/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(postQuery(params.slug)),
  head: ({ loaderData }) => ({
    meta: loaderData ? [...seo(loaderData.title, loaderData.excerpt).filter((m) => !("property" in m && m.property === "og:type")), { property: "og:type", content: "article" }] : [{ title: "Post | Compara Peptidos" }, { name: "robots", content: "noindex" }],
  }),
  component: Post,
  notFoundComponent: () => <p className="mx-auto max-w-3xl px-4 py-20">Post not found.</p>,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="mx-auto max-w-3xl px-4 py-20">Couldn't load post: {error instanceof Error ? error.message : "Unknown error"}</p>,
});

function Post() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(postQuery(slug));
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <Link to="/blog" className="text-sm text-muted-foreground hover:text-foreground">← Notes</Link>
      <p className="mt-6 text-sm text-muted-foreground">{new Date(data.published_at).toLocaleDateString()}</p>
      <h1 className="mt-2 font-display text-4xl font-bold">{data.title}</h1>
      <div className="mt-8 space-y-4 text-lg leading-relaxed">
        {data.body.split(/\n\n+/).map((para, i) => <p key={i}>{para}</p>)}
      </div>
    </article>
  );
}
