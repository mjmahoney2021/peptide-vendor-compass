import { createFileRoute, notFound } from "@tanstack/react-router";
import { GuideArticle, guideHead } from "@/components/guide-article";
import { isGuideSlug } from "@/lib/seo-guides";
import { ensureGuide } from "@/lib/seo-guides-read";

export const Route = createFileRoute("/guides/cheapest/$slug")({
  loader: ({ context, params }) => {
    if (!isGuideSlug(params.slug)) throw notFound();
    return ensureGuide(context.queryClient, `/guides/cheapest/${params.slug}`);
  },
  head: ({ loaderData }) => guideHead(loaderData, "Cheapest"),
  component: () => <GuideArticle page={Route.useLoaderData()} />,
  notFoundComponent: () => <p className="mx-auto max-w-3xl px-4 py-20">That guide is not available.</p>,
});
