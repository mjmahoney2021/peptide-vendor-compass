import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { coaDownloadPath, formatPurity, formatTestDate } from "@/lib/coa";
import { CoaUnavailable } from "@/lib/coa-read";
import { coaListQuery } from "@/lib/catalog";

export type ShopCoaLink = {
  key: string;
  label: string;
  href: string;
};

export function CoaList({ scope, shopLinks = [] }: { scope: { productId: string } | { vendorId: string }; shopLinks?: ShopCoaLink[] }) {
  const coas = useQuery(coaListQuery(scope));
  const rows = coas.data ?? [];
  const forVendor = "vendorId" in scope;

  return (
    <section className="mt-12" aria-labelledby="coa-heading">
      <h2 id="coa-heading" className="font-display text-2xl font-bold">
        Certificates of analysis
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Verified lab results for this {forVendor ? "vendor" : "product"}. A shop link is the certificate page that shop publishes.</p>
      {coas.isError ? (
        <p className="mt-4 text-sm text-muted-foreground">{coaMessage(coas.error)}</p>
      ) : coas.isPending ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : rows.length === 0 && shopLinks.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No verified certificates yet.</p>
      ) : (
        <>
        {shopLinks.length > 0 && (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {shopLinks.map((link) => (
              <li key={link.key} className="rounded-2xl border bg-card p-4 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-semibold">{link.label}</p>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-muted-foreground">From the shop</span>
                </div>
                <a href={link.href} target="_blank" rel="nofollow noopener noreferrer" className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl border px-3 text-sm font-semibold hover:border-primary hover:text-primary sm:w-auto">
                  View shop COA
                </a>
              </li>
            ))}
          </ul>
        )}
        {rows.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No verified certificates yet.</p> : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {rows.map((coa) => {
            const title = forVendor ? coa.productName : coa.vendorName;
            return (
              <article key={coa.id} className="rounded-2xl border bg-card p-4 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    {forVendor && coa.productName && coa.productSlug ? (
                      <Link to="/products/$slug" params={{ slug: coa.productSlug }} className="font-semibold hover:text-primary">
                        {coa.productName}
                      </Link>
                    ) : !forVendor && coa.vendorName && coa.vendorSlug ? (
                      <Link to="/vendors/$slug" params={{ slug: coa.vendorSlug }} className="font-semibold hover:text-primary">
                        {coa.vendorName}
                      </Link>
                    ) : (
                      <p className="font-semibold">{title ?? "Certificate"}</p>
                    )}
                    <p className="text-sm text-muted-foreground">{coa.labName}</p>
                  </div>
                  <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">Verified</span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-muted-foreground">Batch</dt>
                    <dd className="mt-0.5 font-medium break-words">{coa.batchNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Tested</dt>
                    <dd className="mt-0.5 font-medium">{formatTestDate(coa.testDate)}</dd>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-xs text-muted-foreground">Purity</dt>
                    <dd className="mt-0.5 font-medium">{formatPurity(coa.purity)}</dd>
                  </div>
                </dl>
                <a
                  href={coaDownloadPath(coa.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl border px-3 text-sm font-semibold hover:border-primary hover:text-primary sm:w-auto"
                >
                  Download COA
                </a>
              </article>
            );
          })}
        </div>
        )}
        </>
      )}
    </section>
  );
}

function coaMessage(error: unknown): string {
  if (error instanceof CoaUnavailable) return error.message;
  return "Couldn't load certificates of analysis.";
}
