import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";
import { seo } from "@/lib/catalog";

export const Route = createFileRoute("/affiliate-disclosure")({
  head: () => ({ meta: seo("Affiliate disclosure", "How Compara Peptidos earns a commission from vendor links.") }),
  component: AffiliateDisclosure,
});

function AffiliateDisclosure() {
  return (
    <LegalPage
      title="Affiliate disclosure"
      updated="7 December 2026"
      sections={[
        {
          heading: "We may earn a commission",
          body: "Some vendor links are affiliate links. If you buy after using one, we may earn a commission. That does not change the price the vendor charges you. Outbound links are labeled and pass through our click redirect.",
        },
        {
          heading: "Sponsored shops",
          body: "A shop marked Sponsored pays to appear on the homepage and above a vial size. That payment does not change which vial is cheapest, and it does not change the shop score.",
        },
        {
          heading: "What we record",
          body: "The redirect records the offer, product, vendor, referring path, and campaign labels before sending you to an https vendor address. The vendor address is not shown in the public catalog.",
        },
      ]}
    />
  );
}
