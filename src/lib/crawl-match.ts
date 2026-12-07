import { normalizeKey, parseSize, type RawOffer } from "./crawl-parse.ts";

export type TrackedOffer = {
  id: string;
  productId: string;
  productName: string;
  size: string;
  sizeMg: number | null;
  packCount: number;
  price: number;
  inStock: boolean;
  affiliateUrl: string;
};

export type ObservationPlan = {
  name: string;
  sizeLabel: string | null;
  packCount: number;
  price: number | null;
  currency: string | null;
  inStock: boolean | null;
  stockSignal: RawOffer["stockSignal"];
  sourceUrl: string | null;
  action: "update" | "unchanged" | "hold";
  holdReason: "price_jump" | "currency" | "unmatched" | "ambiguous" | null;
  priceId: string | null;
  matchMethod: "url" | "name" | null;
  matchScore: number;
  nextPrice: number | null;
  nextInStock: boolean | null;
  touchChecked: boolean;
};

const JUMP_RATIO = 0.7;

export function planObservations(raws: RawOffer[], offers: TrackedOffer[]): ObservationPlan[] {
  const claimed = new Set<string>();
  return raws.map((raw) => planOne(raw, offers, claimed));
}

export function urlsMatch(left: string, right: string): boolean {
  return canonicalUrl(left) === canonicalUrl(right);
}

function planOne(raw: RawOffer, offers: TrackedOffer[], claimed: Set<string>): ObservationPlan {
  const base = {
    name: raw.name,
    sizeLabel: raw.sizeLabel,
    packCount: raw.packCount,
    price: raw.price,
    currency: raw.currency,
    inStock: raw.inStock,
    stockSignal: raw.stockSignal,
    sourceUrl: raw.url,
  };
  if (raw.currency && raw.currency !== "USD" && raw.currency !== "COP") {
    return hold(base, "currency", null, null, 0);
  }
  const cap = raw.currency === "COP" ? 100_000_000 : 100_000;
  if (raw.price != null && !(raw.price > 0 && raw.price < cap)) {
    return hold(base, "unmatched", null, null, 0);
  }
  const match = findMatch(raw, offers);
  if (match.kind === "none") return hold(base, "unmatched", null, null, match.score);
  if (match.kind === "ambiguous") return hold(base, "ambiguous", null, null, match.score);
  const offer = match.offer;
  if (claimed.has(offer.id)) return hold(base, "ambiguous", offer.id, match.method, match.score);
  claimed.add(offer.id);
  if (raw.price == null) {
    if (raw.inStock == null) return hold(base, "unmatched", offer.id, match.method, match.score);
    if (raw.inStock === offer.inStock) return done(base, "unchanged", offer.id, match.method, match.score, offer.price, raw.inStock, true);
    return done(base, "update", offer.id, match.method, match.score, offer.price, raw.inStock, true);
  }
  if (jumped(offer.price, raw.price)) return hold(base, "price_jump", offer.id, match.method, match.score);
  const samePrice = Math.abs(offer.price - raw.price) < 0.001;
  const stockKnown = raw.inStock != null;
  const sameStock = !stockKnown || raw.inStock === offer.inStock;
  if (samePrice && sameStock) {
    return done(base, "unchanged", offer.id, match.method, match.score, raw.price, stockKnown ? raw.inStock : null, true);
  }
  return done(base, "update", offer.id, match.method, match.score, raw.price, stockKnown ? raw.inStock : null, true);
}

function findMatch(raw: RawOffer, offers: TrackedOffer[]): { kind: "one"; offer: TrackedOffer; method: "url" | "name"; score: number } | { kind: "none" | "ambiguous"; score: number } {
  if (raw.url) {
    const byUrl = offers.filter((offer) => urlsMatch(offer.affiliateUrl, raw.url ?? ""));
    const sized = raw.sizeMg == null ? byUrl : byUrl.filter((offer) => sameSize(raw, offer));
    const packed = sized.filter((offer) => offer.packCount === raw.packCount);
    const pool = packed.length > 0 ? packed : sized;
    if (pool.length === 1 && pool[0]) return { kind: "one", offer: pool[0], method: "url", score: 0.99 };
    if (pool.length > 1) return { kind: "ambiguous", score: 0.99 };
  }
  const ranked = offers
    .map((offer) => ({ offer, key: normalizeKey(offer.productName) }))
    .filter((item) => item.key.length >= 4 && normalizeKey(raw.name).includes(item.key))
    .sort((left, right) => right.key.length - left.key.length);
  const bestKey = ranked[0]?.key;
  if (!bestKey) return { kind: "none", score: 0 };
  const named = ranked.filter((item) => item.key === bestKey).map((item) => item.offer);
  const sized = raw.sizeMg == null ? named : named.filter((offer) => sameSize(raw, offer));
  const packed = sized.filter((offer) => offer.packCount === raw.packCount);
  if (packed.length === 1 && packed[0]) return { kind: "one", offer: packed[0], method: "name", score: raw.sizeMg == null ? 0.84 : 0.92 };
  if (packed.length > 1) return { kind: "ambiguous", score: 0.92 };
  if (raw.sizeMg == null && named.length === 1 && named[0]) return { kind: "one", offer: named[0], method: "name", score: 0.84 };
  return { kind: "none", score: 0.4 };
}

function sameSize(raw: RawOffer, offer: TrackedOffer): boolean {
  const offerMg = offer.sizeMg ?? parseSize(offer.size)?.mg ?? null;
  if (raw.sizeMg == null || offerMg == null) return normalizeKey(raw.sizeLabel ?? "") === normalizeKey(offer.size);
  return Math.abs(raw.sizeMg - offerMg) < 0.001;
}

function jumped(current: number, next: number): boolean {
  if (!(current > 0)) return true;
  return Math.abs(next - current) / current > JUMP_RATIO;
}

function hold(
  base: Omit<ObservationPlan, "action" | "holdReason" | "priceId" | "matchMethod" | "matchScore" | "nextPrice" | "nextInStock" | "touchChecked">,
  reason: ObservationPlan["holdReason"],
  priceId: string | null,
  method: ObservationPlan["matchMethod"],
  score: number,
): ObservationPlan {
  return { ...base, action: "hold", holdReason: reason, priceId, matchMethod: method, matchScore: score, nextPrice: null, nextInStock: null, touchChecked: false };
}

function done(
  base: Omit<ObservationPlan, "action" | "holdReason" | "priceId" | "matchMethod" | "matchScore" | "nextPrice" | "nextInStock" | "touchChecked">,
  action: "update" | "unchanged",
  priceId: string,
  method: "url" | "name",
  score: number,
  nextPrice: number | null,
  nextInStock: boolean | null,
  touchChecked: boolean,
): ObservationPlan {
  return { ...base, action, holdReason: null, priceId, matchMethod: method, matchScore: score, nextPrice, nextInStock, touchChecked };
}

export function canonicalUrl(value: string): string {
  try {
    const url = new URL(value);
    url.hash = "";
    const path = url.pathname.replace(/\/+$/, "") || "/";
    return `${url.protocol}//${url.host.toLowerCase()}${path}${url.search}`;
  } catch {
    return value.trim().toLowerCase();
  }
}
