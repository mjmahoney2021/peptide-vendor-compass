const OLD_HOSTS = ["lovable.cloud", "uyzbldpwfzikftyrajjc"];

function catalogUrl(): string {
  const candidates = [import.meta.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_URL];
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate.startsWith("https://")) continue;
    if (OLD_HOSTS.some((host) => candidate.includes(host))) continue;
    return candidate.replace(/\/+$/, "");
  }
  throw new Error("Catalog URL is not configured");
}

function catalogKey(): string {
  const candidates = [import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, process.env.VITE_SUPABASE_PUBLISHABLE_KEY];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.startsWith("sb_publishable_")) return candidate;
  }
  throw new Error("Catalog key is not configured");
}

export type PublicClick = {
  affiliate_url: string | null;
  product_id: string | null;
  vendor_id: string | null;
  coupon_code: string | null;
  outcome: string | null;
};

export async function recordPublicClick(input: {
  offerId: string;
  referrer: string | null;
  requestPath: string | null;
  userAgentHash: string | null;
}): Promise<{ row: PublicClick | null; failed: boolean }> {
  const response = await fetch(`${catalogUrl()}/rest/v1/rpc/record_public_click`, {
    method: "POST",
    headers: {
      apikey: catalogKey(),
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      offer_id: input.offerId,
      referrer: input.referrer,
      request_path: input.requestPath,
      user_agent_hash: input.userAgentHash,
    }),
  });
  if (!response.ok) return { row: null, failed: true };
  const body: unknown = await response.json();
  const row = Array.isArray(body) ? body[0] : body;
  if (!row || typeof row !== "object") return { row: null, failed: false };
  const record = row as Record<string, unknown>;
  return {
    row: {
      affiliate_url: typeof record.affiliate_url === "string" ? record.affiliate_url : null,
      product_id: typeof record.product_id === "string" ? record.product_id : null,
      vendor_id: typeof record.vendor_id === "string" ? record.vendor_id : null,
      coupon_code: typeof record.coupon_code === "string" ? record.coupon_code : null,
      outcome: typeof record.outcome === "string" ? record.outcome : null,
    },
    failed: false,
  };
}
