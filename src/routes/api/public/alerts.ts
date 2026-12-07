import { createFileRoute } from "@tanstack/react-router";
import { hashToken, parseAlertRequest } from "@/lib/alerts";
import { SIGNUP_WINDOW_MS, signupAllowed } from "@/lib/affiliate-link";

export const Route = createFileRoute("/api/public/alerts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown = null;
        try {
          body = await request.json();
        } catch {
          body = null;
        }
        const parsed = parseAlertRequest(body);
        if (!parsed) {
          return Response.json(
            { message: "Enter a valid email and choose at least one alert." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }
        const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
        if (!rememberSignup(await hashToken(`signup:${ip}`))) {
          return Response.json({ message: "Too many requests. Try again later." }, { status: 429, headers: { "Cache-Control": "no-store" } });
        }
        try {
          const { signupRateDecision, subscribeToAlert } = await import("@/lib/alerts.server");
          const decision = await signupRateDecision(await hashToken(`signup:${ip}`));
          if (decision === "limited") {
            return Response.json({ message: "Too many requests. Try again later." }, { status: 429, headers: { "Cache-Control": "no-store" } });
          }
          const origin = siteOrigin(request);
          const result = await subscribeToAlert(parsed, origin);
          return Response.json({ message: result.message }, { status: result.status, headers: { "Cache-Control": "no-store" } });
        } catch {
          console.error("alert subscribe failed");
          return Response.json({ message: "The alert could not be saved." }, { status: 500, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});

function siteOrigin(request: Request): string {
  const configured = process.env.ALERT_SITE_URL || process.env.SITE_URL || new URL(request.url).origin;
  return configured.replace(/\/+$/, "");
}

const signupHits = new Map<string, number[]>();

function rememberSignup(key: string): boolean {
  const now = Date.now();
  const prior = (signupHits.get(key) ?? []).filter((time) => now - time < SIGNUP_WINDOW_MS);
  if (!signupAllowed(prior, now)) {
    signupHits.set(key, prior);
    return false;
  }
  prior.push(now);
  signupHits.set(key, prior);
  return true;
}
