import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { GuideArticle, guideHead } from "@/components/guide-article";
import { canonicalCompareSlugs } from "@/lib/seo-guides";
import { ensureGuide } from "@/lib/seo-guides-read";

export const Route = createFileRoute("/guides/compare/$left/$right")({
  beforeLoad: ({ params }) => {
    const ordered = canonicalCompareSlugs(params.left, params.right);
    if (!ordered) throw notFound();
    const [left, right] = ordered;
    if (left !== params.left || right !== params.right) {
      throw redirect({ to: "/guides/compare/$left/$right", params: { left, right }, statusCode: 301 });
    }
  },
  loader: ({ context, params }) => ensureGuide(context.queryClient, `/guides/compare/${params.left}/${params.right}`),
  head: ({ loaderData }) => guideHead(loaderData, "Compare"),
  component: () => <GuideArticle page={Route.useLoaderData()} />,
  notFoundComponent: () => <p className="mx-auto max-w-3xl px-4 py-20">That comparison is not available.</p>,
});
