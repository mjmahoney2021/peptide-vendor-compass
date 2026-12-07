import { useQuery } from "@tanstack/react-query";
import type { GuidePage } from "@/lib/seo-guides";
import { guidesForProduct, guidesForVendor } from "@/lib/seo-guides";
import { guidesQuery } from "@/lib/seo-guides-read";
import { seo } from "@/lib/catalog";

export function guideHead(page: GuidePage | undefined, fallback: string) {
  if (!page) {
    return { meta: [{ title: `${fallback} | Compara Peptidos` }, { name: "robots", content: "noindex" }] };
  }
  return {
    meta: seo(page.title, page.description),
    links: [{ rel: "canonical", href: page.path }],
  };
}

export function GuideArticle({ page }: { page: GuidePage }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <a href="/guides" className="text-sm text-muted-foreground hover:text-foreground">← Guides</a>
      <h1 className="mt-4 font-display text-4xl font-bold">{page.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Generated from current listings and vendor scores.</p>
      <dl className="mt-6 grid gap-3 sm:grid-cols-2">
        {page.facts.map((fact) => (
          <div key={fact.label} className="rounded-2xl border bg-card p-4">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">{fact.label}</dt>
            <dd className="mt-1 font-semibold">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 space-y-4 text-lg leading-relaxed">
        {page.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      {page.links.length > 0 && (
        <nav className="mt-10" aria-label="Related pages">
          <h2 className="font-display text-xl font-bold">Related pages</h2>
          <ul className="mt-3 space-y-2">
            {page.links.map((link) => (
              <li key={link.path}><a href={link.path} className="font-medium text-primary hover:underline">{link.label}</a></li>
            ))}
          </ul>
        </nav>
      )}
    </article>
  );
}

export function RelatedGuides({ productSlug, vendorSlug }: { productSlug?: string; vendorSlug?: string }) {
  const guides = useQuery(guidesQuery());
  const links = productSlug
    ? guidesForProduct(guides.data ?? [], productSlug)
    : vendorSlug
      ? guidesForVendor(guides.data ?? [], vendorSlug)
      : [];
  if (links.length === 0) return null;
  return (
    <section className="mt-8" aria-labelledby="related-guides-heading">
      <h2 id="related-guides-heading" className="font-display text-2xl font-bold">Guides</h2>
      <ul className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {links.map((link) => (
          <li key={link.path}><a href={link.path} className="inline-block rounded-full border px-3 py-1 text-sm font-medium hover:border-primary hover:text-primary">{link.label}</a></li>
        ))}
      </ul>
    </section>
  );
}
