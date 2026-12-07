const CAMPAIGN: Record<string, string> = {
  utm_source: "compara-peptidos",
  utm_medium: "affiliate",
  utm_campaign: "price-comparison",
};

export function safeAffiliateDestination(value: string, content: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const label = content.replace(/[^a-z0-9-]/gi, "").slice(0, 80) || "offer";
  for (const [key, campaignValue] of Object.entries(CAMPAIGN)) {
    if (!url.searchParams.has(key)) url.searchParams.set(key, campaignValue);
  }
  if (!url.searchParams.has("utm_content")) url.searchParams.set("utm_content", label);
  return url.toString();
}

const SHOP_CODE = /^[A-Za-z0-9-]{2,32}$/;

export function withShopCode(destination: string, code: string | null | undefined): string {
  const coupon = (code ?? "").trim();
  if (!SHOP_CODE.test(coupon)) return destination;
  let url: URL;
  try {
    url = new URL(destination);
  } catch {
    return destination;
  }
  const values = [...url.searchParams.values()].map((value) => value.toLowerCase());
  if (values.includes(coupon.toLowerCase()) || url.searchParams.has("coupon")) return destination;
  url.searchParams.set("coupon", coupon);
  return url.toString();
}

export function safeReferrer(value: string | null): { referrer: string | null; path: string | null } {
  if (!value) return { referrer: null, path: null };
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return { referrer: null, path: null };
    const path = url.pathname.slice(0, 500);
    return { referrer: `${url.origin}${path}`.slice(0, 500), path };
  } catch {
    return { referrer: null, path: null };
  }
}

export const SIGNUP_LIMIT = 5;
export const SIGNUP_WINDOW_MS = 60 * 60 * 1000;

export function signupAllowed(timestamps: number[], now: number): boolean {
  return timestamps.filter((time) => now - time < SIGNUP_WINDOW_MS).length < SIGNUP_LIMIT;
}
