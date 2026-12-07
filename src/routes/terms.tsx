import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";
import { seo } from "@/lib/catalog";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: seo("Terms", "Terms for using the Compara Peptidos research peptide comparison site.") }),
  component: Terms,
});

function Terms() {
  return (
    <LegalPage
      title="Terms"
      updated="7 December 2026"
      sections={[
        {
          heading: "Who may use this site",
          body: "Compara Peptidos is an independent comparison site for products marketed as research use only. You must be 21 or older. If you do not agree, leave the site.",
        },
        {
          heading: "What this site does",
          body: "We list publicly described products, prices, and vendor links so you can compare them. We do not sell, manufacture, ship, or take payment for those products. A purchase is a transaction between you and the vendor.",
        },
        {
          heading: "No medical or human-use advice",
          body: "Nothing on this site is medical, veterinary, or legal advice. Listings are not an instruction to use a product in a person or an animal. You are responsible for following the law where you are.",
        },
        {
          heading: "Accuracy",
          body: "Prices, stock, and documents change. We show the information we have and the time we last recorded a price when that data is available. Confirm the current offer on the vendor site before you buy.",
        },
        {
          heading: "Accounts",
          body: "Public registration is closed. Admin access is assigned manually. You are responsible for activity under an account issued to you.",
        },
      ]}
    />
  );
}
