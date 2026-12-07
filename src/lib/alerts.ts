export const ALERT_ACCEPTED = "Check your email to confirm. Every message includes an unsubscribe link.";
export const ALERT_UNAVAILABLE = "Email alerts aren't available yet.";
export const MAX_ALERTS_PER_RUN = 50;

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export type AlertTarget = "product" | "vendor";
export type AlertKind = "price_drop" | "new_coa";

export type AlertRequest = {
  email: string;
  target: AlertTarget;
  slug: string;
  priceDrops: boolean;
  newCoas: boolean;
};

export type PricePoint = {
  priceId: string;
  productId: string;
  vendorId: string;
  productName: string;
  productSlug: string;
  vendorName: string;
  size: string;
  price: number;
  observedAt: string;
};

export type PriceDrop = {
  dedupeKey: string;
  productId: string;
  vendorId: string;
  productName: string;
  productSlug: string;
  vendorName: string;
  size: string;
  previous: number;
  next: number;
  observedAt: string;
};

export type CoaNotice = {
  dedupeKey: string;
  coaId: string;
  productId: string;
  vendorId: string;
  productName: string;
  productSlug: string;
  vendorName: string;
  labName: string;
  purity: number | null;
  verifiedAt: string;
};

export type ActiveSubscription = {
  id: string;
  email: string;
  productId: string | null;
  vendorId: string | null;
  priceDrops: boolean;
  newCoas: boolean;
  unsubscribeToken: string;
};

export type OutboundAlert = {
  subscriptionId: string;
  email: string;
  kind: AlertKind;
  dedupeKey: string;
  subject: string;
  text: string;
};

export function normalizeEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (email.length < 6 || email.length > 254 || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

export function parseAlertRequest(value: unknown): AlertRequest | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : null;
  const target = body.target === "product" || body.target === "vendor" ? body.target : null;
  const slug = typeof body.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(body.slug) && body.slug.length <= 120 ? body.slug : null;
  if (!email || !target || !slug || typeof body.priceDrops !== "boolean" || typeof body.newCoas !== "boolean") return null;
  if (!body.priceDrops && !body.newCoas) return null;
  return { email, target, slug, priceDrops: body.priceDrops, newCoas: body.newCoas };
}

export function findPriceDrops(history: PricePoint[], cursorIso: string): PriceDrop[] {
  const grouped = new Map<string, PricePoint[]>();
  for (const point of history) {
    if (!(point.price > 0)) continue;
    const list = grouped.get(point.priceId) ?? [];
    list.push(point);
    grouped.set(point.priceId, list);
  }
  const drops: PriceDrop[] = [];
  for (const points of grouped.values()) {
    points.sort((left, right) => left.observedAt.localeCompare(right.observedAt));
    for (let index = 1; index < points.length; index += 1) {
      const previous = points[index - 1];
      const next = points[index];
      if (!previous || !next || next.observedAt <= cursorIso) continue;
      if (cents(next.price) >= cents(previous.price)) continue;
      drops.push({
        dedupeKey: `price:${next.priceId}:${next.observedAt}:${cents(next.price)}`,
        productId: next.productId,
        vendorId: next.vendorId,
        productName: next.productName,
        productSlug: next.productSlug,
        vendorName: next.vendorName,
        size: next.size,
        previous: previous.price,
        next: next.price,
        observedAt: next.observedAt,
      });
    }
  }
  return drops.sort((left, right) => left.observedAt.localeCompare(right.observedAt));
}

export function alertsForEvents(input: {
  subscriptions: ActiveSubscription[];
  drops: PriceDrop[];
  certificates: CoaNotice[];
  origin: string;
}): OutboundAlert[] {
  const origin = input.origin.replace(/\/+$/, "");
  const alerts: OutboundAlert[] = [];
  for (const drop of input.drops) {
    for (const subscription of input.subscriptions) {
      if (!subscription.priceDrops || !watches(subscription, drop.productId, drop.vendorId)) continue;
      alerts.push({
        subscriptionId: subscription.id,
        email: subscription.email,
        kind: "price_drop",
        dedupeKey: drop.dedupeKey,
        subject: subject("price_drop", drop.productName),
        text: [
          `${clean(drop.productName)} at ${clean(drop.vendorName)} dropped from ${money(drop.previous)} to ${money(drop.next)} for ${clean(drop.size) || "the listed size"}.`,
          "",
          `View the comparison: ${origin}/products/${drop.productSlug}`,
          unsubscribeLine(origin, subscription.unsubscribeToken),
        ].join("\n"),
      });
    }
  }
  for (const certificate of input.certificates) {
    for (const subscription of input.subscriptions) {
      if (!subscription.newCoas || !watches(subscription, certificate.productId, certificate.vendorId)) continue;
      const purity = certificate.purity == null ? "" : ` Purity is listed at ${certificate.purity}%.`;
      alerts.push({
        subscriptionId: subscription.id,
        email: subscription.email,
        kind: "new_coa",
        dedupeKey: certificate.dedupeKey,
        subject: subject("new_coa", certificate.productName),
        text: [
          `A verified lab report for ${clean(certificate.productName)} from ${clean(certificate.vendorName)} is now published. Lab: ${clean(certificate.labName) || "listed on the certificate"}.${purity}`,
          "",
          `View the product: ${origin}/products/${certificate.productSlug}`,
          unsubscribeLine(origin, subscription.unsubscribeToken),
        ].join("\n"),
      });
    }
  }
  return alerts;
}

export function confirmMessage(origin: string, token: string, label: string): { subject: string; text: string } {
  const base = origin.replace(/\/+$/, "");
  return {
    subject: "Confirm your Compara Peptidos alert",
    text: [
      `Confirm email alerts for ${clean(label)}.`,
      "",
      `${base}/api/public/alerts/confirm?token=${encodeURIComponent(token)}`,
      "",
      "If you did not ask for this, ignore the message.",
    ].join("\n"),
  };
}

export function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function watches(subscription: ActiveSubscription, productId: string, vendorId: string): boolean {
  return subscription.productId === productId || subscription.vendorId === vendorId;
}

function unsubscribeLine(origin: string, token: string): string {
  return `Unsubscribe: ${origin}/api/public/alerts/unsubscribe?token=${encodeURIComponent(token)}`;
}

function subject(kind: AlertKind, name: string): string {
  const label = clean(name).slice(0, 80);
  return kind === "price_drop" ? `Price drop: ${label}` : `New lab report: ${label}`;
}

function clean(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function money(value: number): string {
  const cents = Math.round(Math.abs(value) * 100);
  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const body = fraction === 0 ? grouped : `${grouped},${String(fraction).padStart(2, "0")}`;
  return `${value < 0 ? "-" : ""}$${body}`;
}

function cents(value: number): number {
  return Math.round(value * 100);
}
