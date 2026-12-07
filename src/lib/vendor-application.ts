export type VendorApplicationInput = {
  shopName: string;
  website: string;
  whatsapp: string;
  couponCode: string | null;
  certificateUrl: string | null;
  note: string;
};

const NAME = /^.{2,80}$/;
const COUPON = /^[A-Za-z0-9-]{2,32}$/;

export function parseVendorApplication(value: unknown): VendorApplicationInput | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const shopName = text(body.shopName);
  const website = httpsUrl(text(body.website));
  const whatsapp = phone(text(body.whatsapp));
  const coupon = text(body.couponCode);
  const certificate = text(body.certificateUrl);
  const note = text(body.note).slice(0, 500);
  if (!NAME.test(shopName) || !website || !whatsapp) return null;
  if (coupon && !COUPON.test(coupon)) return null;
  const certificateUrl = certificate ? httpsUrl(certificate) : null;
  if (certificate && !certificateUrl) return null;
  return {
    shopName,
    website,
    whatsapp,
    couponCode: coupon || null,
    certificateUrl,
    note,
  };
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function httpsUrl(value: string): string | null {
  if (!value || value.length > 2000) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function phone(value: string): string | null {
  const compact = value.replace(/[\s()-]/g, "");
  if (!/^\+?[0-9]{8,15}$/.test(compact)) return null;
  return compact;
}
