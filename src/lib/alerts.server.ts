import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendAlertEmail, type MailResult } from "@/lib/alert-mail.server";
import { SIGNUP_LIMIT, SIGNUP_WINDOW_MS } from "@/lib/affiliate-link";
import {
  ALERT_ACCEPTED,
  ALERT_UNAVAILABLE,
  MAX_ALERTS_PER_RUN,
  alertsForEvents,
  confirmMessage,
  findPriceDrops,
  hashToken,
  randomToken,
  type ActiveSubscription,
  type AlertRequest,
  type CoaNotice,
  type OutboundAlert,
  type PriceDrop,
  type PricePoint,
} from "@/lib/alerts";

const HOUR_MS = 60 * 60 * 1000;
const CONFIRM_TTL_MS = 7 * 24 * HOUR_MS;

type DbError = { code?: string; message: string };
type DbResult = { data: unknown; error: DbError | null };
type DbQuery = PromiseLike<DbResult> & {
  eq: (column: string, value: string | boolean) => DbQuery;
  gt: (column: string, value: string) => DbQuery;
  in: (column: string, values: string[]) => DbQuery;
  lte: (column: string, value: string) => DbQuery;
  range: (from: number, to: number) => DbQuery;
  is: (column: string, value: null) => DbQuery;
  order: (column: string, options?: { ascending: boolean }) => DbQuery;
  limit: (count: number) => DbQuery;
  select: (columns: string) => DbQuery;
};

type ExistingSubscription = {
  id: string;
  status: string;
  unsubscribeToken: string;
  lastEmailAt: string | null;
  confirmExpiresAt: string | null;
};

type Target = { productId: string | null; vendorId: string | null; label: string };

export async function subscribeToAlert(request: AlertRequest, origin: string): Promise<{ status: number; message: string }> {
  const target = await resolveTarget(request);
  if (target === "unavailable") return { status: 503, message: ALERT_UNAVAILABLE };
  if (!target) return { status: 404, message: "That page is not available." };
  const existing = await findSubscription(request.email, target);
  if (existing === "unavailable") return { status: 503, message: ALERT_UNAVAILABLE };
  const base = origin.replace(/\/+$/, "");
  if (existing?.status === "active") {
    if (!recent(existing.lastEmailAt)) {
      await sendAndStamp(existing.id, request.email, {
        subject: "Your Compara Peptidos alert is active",
        text: `Alerts for ${target.label} are already confirmed.\n\nUnsubscribe: ${base}/api/public/alerts/unsubscribe?token=${encodeURIComponent(existing.unsubscribeToken)}`,
      });
    }
    return { status: 200, message: ALERT_ACCEPTED };
  }
  if (existing && recent(existing.lastEmailAt)) return { status: 200, message: ALERT_ACCEPTED };
  const confirmToken = randomToken();
  const saved = await saveSubscription({
    id: existing?.id ?? crypto.randomUUID(),
    email: request.email,
    productId: target.productId,
    vendorId: target.vendorId,
    priceDrops: request.priceDrops,
    newCoas: request.newCoas,
    confirmHash: await hashToken(confirmToken),
    unsubscribeToken: existing?.unsubscribeToken ?? randomToken(),
    expiresAt: new Date(Date.now() + CONFIRM_TTL_MS).toISOString(),
    updating: Boolean(existing),
  });
  if (saved === "unavailable") return { status: 503, message: ALERT_UNAVAILABLE };
  if (saved === "duplicate") return { status: 200, message: ALERT_ACCEPTED };
  if (!saved) return { status: 500, message: "The alert could not be saved." };
  await sendAndStamp(saved, request.email, confirmMessage(base, confirmToken, target.label));
  return { status: 200, message: ALERT_ACCEPTED };
}

export async function confirmAlert(token: string): Promise<"confirmed" | "invalid" | "unavailable"> {
  if (!validToken(token)) return "invalid";
  const hash = await hashToken(token);
  const result = await admin().from("alert_subscriptions").select("id, status, confirm_expires_at").eq("confirm_token_hash", hash).limit(1);
  if (result.error) return unavailable(result.error) ? "unavailable" : "invalid";
  const row = asRows(result.data)[0];
  if (!row || text(row, "status") !== "pending") return "invalid";
  const expires = text(row, "confirm_expires_at");
  if (expires && Date.parse(expires) < Date.now()) return "invalid";
  const updated = await admin().from("alert_subscriptions").update({
    status: "active",
    confirmed_at: new Date().toISOString(),
    confirm_token_hash: null,
    confirm_expires_at: null,
  }).eq("id", text(row, "id"));
  if (updated.error) return unavailable(updated.error) ? "unavailable" : "invalid";
  return "confirmed";
}

export async function unsubscribeAlert(token: string): Promise<"done" | "invalid" | "unavailable"> {
  if (!validToken(token)) return "invalid";
  const found = await admin().from("alert_subscriptions").select("id").eq("unsubscribe_token", token).limit(1);
  if (found.error) return unavailable(found.error) ? "unavailable" : "invalid";
  const row = asRows(found.data)[0];
  if (!row) return "invalid";
  const updated = await admin().from("alert_subscriptions").update({
    status: "unsubscribed",
    unsubscribed_at: new Date().toISOString(),
  }).eq("id", text(row, "id"));
  if (updated.error) return unavailable(updated.error) ? "unavailable" : "invalid";
  return "done";
}

export async function dispatchAlerts(origin: string): Promise<{ sent: number; held: number; failed: number } | { message: string }> {
  const cursor = await readCursor();
  if (cursor === "unavailable") return { message: ALERT_UNAVAILABLE };
  if (cursor === "primed") return { sent: 0, held: 0, failed: 0 };
  const counts = { sent: 0, held: 0, failed: 0 };
  await retryDeliveries(counts);
  const subscriptions = await loadActive();
  if (subscriptions === "unavailable") return { message: ALERT_UNAVAILABLE };
  const startedAt = new Date().toISOString();
  const drops = await loadDrops(cursor);
  const certificates = await loadCertificates(cursor);
  const queue = alertsForEvents({ subscriptions: subscriptions.rows, drops: drops.rows, certificates: certificates.rows, origin });
  let started = counts.sent + counts.held + counts.failed;
  let blocked = false;
  for (const alert of queue) {
    if (started >= MAX_ALERTS_PER_RUN) {
      blocked = true;
      break;
    }
    const claimed = await claim(alert);
    if (claimed === "stop") {
      blocked = true;
      break;
    }
    if (claimed === "skip") continue;
    started += 1;
    const result = await finishDelivery(claimed, alert);
    counts[result] += 1;
  }
  if (!blocked && !subscriptions.truncated) await setCursor(nextCursor(startedAt, [drops, certificates]));
  return counts;
}

export async function signupRateDecision(ipHash: string): Promise<"ok" | "limited"> {
  if (!/^[a-f0-9]{64}$/.test(ipHash)) return "limited";
  const since = new Date(Date.now() - SIGNUP_WINDOW_MS).toISOString();
  const result = await admin().from("alert_signup_attempts").select("id").eq("ip_hash", ipHash).gt("created_at", since).limit(SIGNUP_LIMIT);
  if (result.error) return unavailable(result.error) ? "ok" : "limited";
  if (asRows(result.data).length >= SIGNUP_LIMIT) return "limited";
  const inserted = await admin().from("alert_signup_attempts").insert({ ip_hash: ipHash });
  if (inserted.error) return unavailable(inserted.error) ? "ok" : "limited";
  return "ok";
}

async function resolveTarget(request: AlertRequest): Promise<Target | "unavailable" | null> {
  const table = request.target === "product" ? "products" : "vendors";
  const result = await admin().from(table).select("id, name").eq("slug", request.slug).limit(1);
  if (result.error) return unavailable(result.error) ? "unavailable" : null;
  const row = asRows(result.data)[0];
  if (!row) return null;
  const id = text(row, "id");
  const name = (text(row, "name") || request.slug).replace(/[\r\n]+/g, " ").trim().slice(0, 120);
  if (!id) return null;
  return request.target === "product"
    ? { productId: id, vendorId: null, label: name }
    : { productId: null, vendorId: id, label: name };
}

async function findSubscription(email: string, target: Target): Promise<ExistingSubscription | "unavailable" | null> {
  let query = admin().from("alert_subscriptions").select("id, status, unsubscribe_token, last_email_at, confirm_expires_at").eq("email", email);
  query = target.productId ? query.eq("product_id", target.productId).is("vendor_id", null) : query.eq("vendor_id", target.vendorId ?? "").is("product_id", null);
  const result = await query.limit(1);
  if (result.error) return unavailable(result.error) ? "unavailable" : null;
  const row = asRows(result.data)[0];
  if (!row) return null;
  return {
    id: text(row, "id"),
    status: text(row, "status"),
    unsubscribeToken: text(row, "unsubscribe_token"),
    lastEmailAt: text(row, "last_email_at") || null,
    confirmExpiresAt: text(row, "confirm_expires_at") || null,
  };
}

async function saveSubscription(input: {
  id: string;
  email: string;
  productId: string | null;
  vendorId: string | null;
  priceDrops: boolean;
  newCoas: boolean;
  confirmHash: string;
  unsubscribeToken: string;
  expiresAt: string;
  updating: boolean;
}): Promise<string | "unavailable" | "duplicate" | null> {
  const values = {
    email: input.email,
    product_id: input.productId,
    vendor_id: input.vendorId,
    price_drops: input.priceDrops,
    new_coas: input.newCoas,
    status: "pending",
    confirm_token_hash: input.confirmHash,
    confirm_expires_at: input.expiresAt,
    unsubscribe_token: input.unsubscribeToken,
    confirmed_at: null,
    unsubscribed_at: null,
  };
  const result = input.updating
    ? await admin().from("alert_subscriptions").update(values).eq("id", input.id)
    : await admin().from("alert_subscriptions").insert({ ...values, id: input.id });
  if (result.error?.code === "23505") return "duplicate";
  if (result.error) return unavailable(result.error) ? "unavailable" : null;
  return input.id;
}

async function readCursor(): Promise<string | "primed" | "unavailable"> {
  const result = await admin().from("alert_dispatch").select("cursor_at").eq("id", "main").limit(1);
  if (result.error) return unavailable(result.error) ? "unavailable" : "unavailable";
  const row = asRows(result.data)[0];
  if (row) return text(row, "cursor_at") || new Date().toISOString();
  const inserted = await admin().from("alert_dispatch").insert({ id: "main", cursor_at: new Date().toISOString() });
  if (!inserted.error) return "primed";
  if (inserted.error.code !== "23505") return "unavailable";
  const again = await admin().from("alert_dispatch").select("cursor_at").eq("id", "main").limit(1);
  const existing = asRows(again.data)[0];
  return existing ? text(existing, "cursor_at") || new Date().toISOString() : "primed";
}

async function setCursor(cursor: string): Promise<void> {
  await admin().from("alert_dispatch").update({ cursor_at: cursor, updated_at: new Date().toISOString() }).eq("id", "main");
}

async function loadActive(): Promise<{ rows: ActiveSubscription[]; truncated: boolean } | "unavailable"> {
  const rows: ActiveSubscription[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const result = await admin().from("alert_subscriptions").select("id, email, product_id, vendor_id, price_drops, new_coas, unsubscribe_token").eq("status", "active").range(offset, offset + 999);
    if (result.error) return unavailable(result.error) ? "unavailable" : { rows, truncated: true };
    const page = asRows(result.data).flatMap((row) => {
      const id = text(row, "id");
      const email = text(row, "email");
      const unsubscribeToken = text(row, "unsubscribe_token");
      if (!id || !email || !unsubscribeToken) return [];
      return [{
        id,
        email,
        productId: text(row, "product_id") || null,
        vendorId: text(row, "vendor_id") || null,
        priceDrops: row.price_drops === true,
        newCoas: row.new_coas === true,
        unsubscribeToken,
      }];
    });
    rows.push(...page);
    if (asRows(result.data).length < 1000) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

async function loadDrops(cursor: string): Promise<{ rows: PriceDrop[]; open: boolean; boundary: string | null }> {
  const recent = await admin().from("price_history").select("price_id, list_price, observed_at").gt("observed_at", cursor).order("observed_at", { ascending: true }).limit(200);
  if (recent.error) {
    const missing = unavailable(recent.error);
    return { rows: [], open: !missing, boundary: missing ? null : cursor };
  }
  const fresh = asRows(recent.data);
  const priceIds = [...new Set(fresh.map((row) => text(row, "price_id")).filter(Boolean))];
  const window = pageWindow(fresh, "observed_at", cursor, 200);
  if (priceIds.length === 0) return { rows: [], ...window };
  const offers = await loadOffers(priceIds);
  const points: PricePoint[] = [];
  for (const priceId of priceIds) {
    const prior = await admin().from("price_history").select("price_id, list_price, observed_at").eq("price_id", priceId).lte("observed_at", cursor).order("observed_at", { ascending: false }).limit(1);
    const row = asRows(prior.data)[0];
    const point = row ? toPoint(row, offers) : null;
    if (point) points.push(point);
  }
  for (const row of fresh) {
    const point = toPoint(row, offers);
    if (point) points.push(point);
  }
  return { rows: findPriceDrops(points, cursor), ...window };
}

async function loadCertificates(cursor: string): Promise<{ rows: CoaNotice[]; open: boolean; boundary: string | null }> {
  const result = await admin().from("coa_documents").select("id, product_id, vendor_id, lab_name, purity, verified_at").eq("verification_status", "verified").gt("verified_at", cursor).order("verified_at", { ascending: true }).limit(200);
  if (result.error) {
    const missing = unavailable(result.error);
    return { rows: [], open: !missing, boundary: missing ? null : cursor };
  }
  const rows = asRows(result.data);
  const window = pageWindow(rows, "verified_at", cursor, 200);
  const productIds = [...new Set(rows.map((row) => text(row, "product_id")).filter(Boolean))];
  const vendorIds = [...new Set(rows.map((row) => text(row, "vendor_id")).filter(Boolean))];
  const products = await namesById("products", productIds);
  const vendors = await namesById("vendors", vendorIds);
  const notices = rows.flatMap((row) => {
    const id = text(row, "id");
    const productId = text(row, "product_id");
    const vendorId = text(row, "vendor_id");
    const product = products.get(productId);
    const vendor = vendors.get(vendorId);
    const verifiedAt = text(row, "verified_at");
    if (!id || !productId || !vendorId || !product || !vendor || !verifiedAt) return [];
    const purity = typeof row.purity === "number" ? row.purity : Number(row.purity);
    return [{
      dedupeKey: `coa:${id}`,
      coaId: id,
      productId,
      vendorId,
      productName: product.name,
      productSlug: product.slug,
      vendorName: vendor.name,
      labName: text(row, "lab_name"),
      purity: Number.isFinite(purity) ? purity : null,
      verifiedAt,
    }];
  });
  return { rows: notices, ...window };
}

async function loadOffers(priceIds: string[]): Promise<Map<string, { productId: string; vendorId: string; size: string; productName: string; productSlug: string; vendorName: string }>> {
  const result = await admin().from("prices").select("id, product_id, vendor_id, size").in("id", priceIds).limit(500);
  const rows = asRows(result.data);
  const products = await namesById("products", rows.map((row) => text(row, "product_id")));
  const vendors = await namesById("vendors", rows.map((row) => text(row, "vendor_id")));
  const offers = new Map<string, { productId: string; vendorId: string; size: string; productName: string; productSlug: string; vendorName: string }>();
  for (const row of rows) {
    const id = text(row, "id");
    const product = products.get(text(row, "product_id"));
    const vendor = vendors.get(text(row, "vendor_id"));
    if (!id || !product || !vendor) continue;
    offers.set(id, {
      productId: text(row, "product_id"),
      vendorId: text(row, "vendor_id"),
      size: text(row, "size"),
      productName: product.name,
      productSlug: product.slug,
      vendorName: vendor.name,
    });
  }
  return offers;
}

async function namesById(table: "products" | "vendors", ids: string[]): Promise<Map<string, { name: string; slug: string }>> {
  const unique = [...new Set(ids.filter(Boolean))];
  const names = new Map<string, { name: string; slug: string }>();
  if (unique.length === 0) return names;
  const result = await admin().from(table).select("id, name, slug").in("id", unique).limit(500);
  for (const row of asRows(result.data)) {
    const id = text(row, "id");
    if (id) names.set(id, { name: text(row, "name"), slug: text(row, "slug") });
  }
  return names;
}

function toPoint(row: Record<string, unknown>, offers: Map<string, { productId: string; vendorId: string; size: string; productName: string; productSlug: string; vendorName: string }>): PricePoint | null {
  const priceId = text(row, "price_id");
  const offer = offers.get(priceId);
  const price = typeof row.list_price === "number" ? row.list_price : Number(row.list_price);
  const observedAt = text(row, "observed_at");
  if (!offer || !observedAt || !Number.isFinite(price)) return null;
  return { priceId, ...offer, price, observedAt };
}

async function retryDeliveries(counts: { sent: number; held: number; failed: number }): Promise<void> {
  const result = await admin().from("alert_deliveries").select("id, to_email, subject, body, status").in("status", ["held", "failed"]).order("created_at", { ascending: true }).limit(25);
  if (result.error) return;
  for (const row of asRows(result.data)) {
    if (counts.sent + counts.held + counts.failed >= MAX_ALERTS_PER_RUN) return;
    const id = text(row, "id");
    const email = text(row, "to_email");
    const subject = text(row, "subject");
    const body = text(row, "body");
    if (!id || !email || !subject || !body) continue;
    const status = await sendAlertEmail({ to: email, subject, text: body });
    await markDelivery(id, status);
    counts[status] += 1;
  }
}

async function claim(alert: OutboundAlert): Promise<string | "skip" | "stop"> {
  const id = crypto.randomUUID();
  const result = await admin().from("alert_deliveries").insert({
    id,
    subscription_id: alert.subscriptionId,
    kind: alert.kind,
    dedupe_key: alert.dedupeKey,
    to_email: alert.email,
    subject: alert.subject,
    body: alert.text,
    status: "held",
  });
  if (!result.error) return id;
  return result.error.code === "23505" ? "skip" : "stop";
}

async function finishDelivery(id: string, alert: OutboundAlert): Promise<MailResult> {
  const status = await sendAlertEmail({ to: alert.email, subject: alert.subject, text: alert.text });
  await markDelivery(id, status);
  if (status === "sent") await admin().from("alert_subscriptions").update({ last_email_at: new Date().toISOString() }).eq("id", alert.subscriptionId);
  return status;
}

async function markDelivery(id: string, status: MailResult): Promise<void> {
  await admin().from("alert_deliveries").update({
    status,
    sent_at: status === "sent" ? new Date().toISOString() : null,
  }).eq("id", id);
}

async function sendAndStamp(id: string, email: string, message: { subject: string; text: string }): Promise<void> {
  const status = await sendAlertEmail({ to: email, subject: message.subject, text: message.text });
  if (status === "sent") await admin().from("alert_subscriptions").update({ last_email_at: new Date().toISOString() }).eq("id", id);
}

function pageWindow(rows: Record<string, unknown>[], key: string, cursor: string, limit: number): { open: boolean; boundary: string | null } {
  if (rows.length < limit) return { open: false, boundary: null };
  const last = text(rows[rows.length - 1] ?? {}, key);
  const earlier = [...rows].reverse().find((row) => {
    const value = text(row, key);
    return value !== "" && value < last;
  });
  if (!earlier) return { open: true, boundary: cursor };
  return { open: true, boundary: text(earlier, key) };
}

function nextCursor(startedAt: string, parts: { open: boolean; boundary: string | null }[]): string {
  const boundaries = parts.flatMap((part) => (part.open && part.boundary ? [part.boundary] : []));
  boundaries.sort();
  return boundaries[0] ?? startedAt;
}

function admin() {
  return supabaseAdmin as unknown as {
    from: (table: string) => {
      select: (columns: string) => DbQuery;
      insert: (values: unknown) => DbQuery;
      update: (values: unknown) => DbQuery;
    };
  };
}

function unavailable(error: DbError): boolean {
  const message = error.message.toLowerCase();
  return error.code === "PGRST205" || error.code === "42P01" || error.code === "PGRST204" || message.includes("schema cache");
}

function recent(value: string | null): boolean {
  if (!value) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && Date.now() - time < HOUR_MS;
}

function validToken(token: string): boolean {
  return token.length >= 20 && token.length <= 200 && /^[A-Za-z0-9_-]+$/.test(token);
}

function asRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}
