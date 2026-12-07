import { createFileRoute } from "@tanstack/react-router";
import { SIGNUP_WINDOW_MS, signupAllowed } from "@/lib/affiliate-link";
import { hashToken } from "@/lib/alerts";
import { parseVendorApplication } from "@/lib/vendor-application";

export const Route = createFileRoute("/api/public/vendor-applications")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown = null;
        try {
          body = await request.json();
        } catch {
          body = null;
        }
        const parsed = parseVendorApplication(body);
        if (!parsed) {
          return Response.json(
            { message: "Enter the shop name, an https website, and a WhatsApp number. The code and certificate link are optional." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }
        const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
        if (!rememberClaim(await hashToken(`vendor-claim:${ip}`))) {
          return Response.json({ message: "Too many requests. Try again later." }, { status: 429, headers: { "Cache-Control": "no-store" } });
        }
        try {
          const { storeVendorApplication } = await import("@/lib/vendor-application.server");
          const result = await storeVendorApplication(parsed);
          if (result === "unavailable") {
            return Response.json({ message: "Shop claims are not open yet." }, { status: 503, headers: { "Cache-Control": "no-store" } });
          }
          return Response.json(
            { message: "Received. We will review the shop, the code, and any certificate before anything changes on the site." },
            { status: 200, headers: { "Cache-Control": "no-store" } },
          );
        } catch {
          console.error("vendor application failed");
          return Response.json({ message: "The claim could not be saved." }, { status: 500, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});

const claimHits = new Map<string, number[]>();

function rememberClaim(key: string): boolean {
  const now = Date.now();
  const prior = (claimHits.get(key) ?? []).filter((time) => now - time < SIGNUP_WINDOW_MS);
  if (!signupAllowed(prior, now)) {
    claimHits.set(key, prior);
    return false;
  }
  prior.push(now);
  claimHits.set(key, prior);
  return true;
}
