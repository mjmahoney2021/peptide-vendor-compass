import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";
import { seo } from "@/lib/catalog";

export const Route = createFileRoute("/research-disclaimer")({
  head: () => ({ meta: seo("Research disclaimer", "Research-use-only disclaimer for Compara Peptidos.") }),
  component: ResearchDisclaimer,
});

function ResearchDisclaimer() {
  return (
    <LegalPage
      title="Research disclaimer"
      updated="7 December 2026"
      sections={[
        {
          heading: "Research use only",
          body: "Products referenced here are presented as laboratory research materials. Compara Peptidos does not encourage human consumption, veterinary use, or medical use.",
        },
        {
          heading: "We do not test products",
          body: "We do not run laboratory tests. A certificate of analysis on this site is a document supplied by a vendor or laboratory. Verification on this site means an administrator reviewed the file. It is not a promise of purity, identity, or safety.",
        },
        {
          heading: "Rankings",
          body: "Vendor scores are calculated from prices, stock, price history, and published certificates in our database. A higher score is not an endorsement and is not a recommendation to buy.",
        },
        {
          heading: "Your decision",
          body: "You are responsible for checking the vendor, the current price, and whether a product is lawful for you to handle.",
        },
      ]}
    />
  );
}
