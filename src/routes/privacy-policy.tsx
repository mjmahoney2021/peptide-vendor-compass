import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal-page";
import { seo } from "@/lib/catalog";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({ meta: seo("Privacy policy", "How Compara Peptidos handles account, alert, and click data.") }),
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="7 December 2026"
      sections={[
        {
          heading: "What we collect",
          body: "If you subscribe to an alert, we store your email address, the product or vendor you chose, and confirmation status. If a shop sends a claim, we store the shop name, website, WhatsApp number, optional code, optional certificate link, and note. If you follow a vendor link, we store the offer id, the product, the vendor, the page path you came from, campaign labels, and a hash of the browser string. We do not store the raw browser string. The age acknowledgment is stored in your browser and is not sent to us.",
        },
        {
          heading: "Why we collect it",
          body: "Email is used to send the confirmation you requested and later price or lab-report alerts. Click records are used to understand which offers were used and to operate affiliate relationships. Admin sign-in uses your email and a password hash held by the authentication provider.",
        },
        {
          heading: "How long it stays",
          body: "Alert subscriptions stay until you unsubscribe. Click records stay for operations and accounting. You can unsubscribe from every alert email. To ask about a stored email address, use the contact shown in those messages.",
        },
        {
          heading: "Who receives it",
          body: "The site host and the email provider that delivers alerts can process this data to run the service. A vendor sees a normal visit after you leave our site. We do not sell personal information.",
        },
        {
          heading: "Mailing address",
          body: "Commercial alert email includes the operator mailing address configured for this site. That address is not published on this page.",
        },
      ]}
    />
  );
}
