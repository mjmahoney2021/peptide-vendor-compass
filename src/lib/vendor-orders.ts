export type VendorOrderReport = {
  orderId: string;
  coupon: string;
  productTotal: number;
  currency: "COP" | "USD";
  orderedAt: string;
};

export type OrderImportRow = VendorOrderReport & { shop: string };

export type ShopCandidate = { id: string; name: string; slug: string; coupon: string | null };

const ORDER_ID = /^[A-Za-z0-9-]{1,40}$/;
const COUPON = /^[A-Za-z0-9-]{2,32}$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseVendorOrderReport(value: unknown, today: string): VendorOrderReport | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const orderId = text(body.orderId);
  const coupon = text(body.coupon);
  const productTotal = amount(body.productTotal);
  const orderedAt = text(body.orderedAt) || today;
  const currency = currencyOf(text(body.currency) || "COP");
  if (!ORDER_ID.test(orderId) || !COUPON.test(coupon) || productTotal == null || !currency) return null;
  if (!validDate(orderedAt, today)) return null;
  return { orderId, coupon, productTotal, currency, orderedAt };
}

export function parseOrderImport(value: string, today: string): { rows: OrderImportRow[]; errors: string[] } {
  const lines = value.split(/\r?\n/);
  const filled = lines.map((line, index) => ({ line: line.trim(), lineNo: index + 1 })).filter((entry) => entry.line);
  if (filled.length === 0) return { rows: [], errors: ["Paste at least one order."] };
  if (filled.length > 200) return { rows: [], errors: ["Paste up to 200 orders at a time."] };
  const rows: OrderImportRow[] = [];
  const errors: string[] = [];
  let headerSkipped = false;
  for (const entry of filled) {
    if (!headerSkipped && isHeader(entry.line)) {
      headerSkipped = true;
      continue;
    }
    headerSkipped = true;
    const parsed = parseImportLine(entry.line, today);
    if (!parsed) errors.push(`Line ${entry.lineNo} needs a shop, order number, product total, date, and code.`);
    else rows.push(parsed);
  }
  if (rows.length === 0 && errors.length === 0) return { rows: [], errors: ["Paste at least one order."] };
  return { rows, errors };
}

export function matchShop(label: string, shops: ShopCandidate[]): ShopCandidate | null | "several" {
  const wanted = fold(label);
  if (!wanted) return null;
  const matches = shops.filter((shop) => fold(shop.name) === wanted || fold(shop.slug) === wanted);
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) return "several";
  return null;
}

export function sameCode(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function shopOrderSnippet(pageOrigin: string, token: string, code: string): string | null {
  if (!/^[a-f0-9]{32}$/.test(token) || !COUPON.test(code)) return null;
  let origin: URL;
  try {
    origin = new URL(pageOrigin);
  } catch {
    return null;
  }
  if (origin.protocol !== "https:" || origin.username || origin.password) return null;
  const endpoint = `${origin.origin}/api/public/vendor-orders/${token}`;
  return `add_action( 'woocommerce_thankyou', function ( $order_id ) {
	if ( ! $order_id ) {
		return;
	}
	$order = wc_get_order( $order_id );
	if ( ! $order ) {
		return;
	}
	$code = '${code}';
	$used = array_map( 'strtolower', $order->get_coupon_codes() );
	if ( ! in_array( strtolower( $code ), $used, true ) ) {
		return;
	}
	$total = (float) $order->get_total() - (float) $order->get_shipping_total();
	wp_remote_post( '${endpoint}', array(
		'timeout' => 8,
		'headers' => array( 'Content-Type' => 'application/json' ),
		'body' => wp_json_encode( array(
			'orderId' => (string) $order->get_id(),
			'coupon' => $code,
			'productTotal' => $total,
			'currency' => $order->get_currency() === 'USD' ? 'USD' : 'COP',
			'orderedAt' => $order->get_date_created() ? $order->get_date_created()->date( 'Y-m-d' ) : '',
		) ),
	) );
} );`;
}

export function parseAmount(value: string): number | null {
  const cleaned = value.trim().replace(/[$\s]/g, "").replace(/COP|USD/gi, "");
  if (!cleaned || cleaned.startsWith("-")) return null;
  let normalized = cleaned;
  if (cleaned.includes(",")) normalized = cleaned.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) normalized = cleaned.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return finiteAmount(Number(normalized));
}

function parseImportLine(line: string, today: string): OrderImportRow | null {
  const cells = (line.includes("\t") ? line.split("\t") : line.split(",")).map((cell) => cell.trim());
  if (cells.length < 5 || cells.length > 6) return null;
  const [shop, orderId, total, date, coupon, currencyCell] = cells;
  const productTotal = parseAmount(total);
  const orderedAt = normalizeDate(date);
  const currency = currencyOf(currencyCell || "COP");
  if (!shop || shop.length > 80 || !ORDER_ID.test(orderId) || !COUPON.test(coupon)) return null;
  if (productTotal == null || !orderedAt || !currency || !validDate(orderedAt, today)) return null;
  return { shop, orderId, coupon, productTotal, currency, orderedAt };
}

function isHeader(line: string): boolean {
  const first = (line.includes("\t") ? line.split("\t")[0] : line.split(",")[0])?.trim().toLowerCase() ?? "";
  return first === "shop" || first === "vendor" || first === "tienda" || first === "store";
}

function amount(value: unknown): number | null {
  if (typeof value === "number") return finiteAmount(value);
  if (typeof value === "string") return parseAmount(value);
  return null;
}

function finiteAmount(value: number): number | null {
  if (!Number.isFinite(value) || value < 0 || value > 1_000_000_000) return null;
  return Math.round(value * 100) / 100;
}

function currencyOf(value: string): "COP" | "USD" | null {
  const currency = value.trim().toUpperCase();
  if (currency === "COP" || currency === "USD") return currency;
  return null;
}

function normalizeDate(value: string): string | null {
  const iso = ISO_DATE.exec(value.trim());
  if (iso) return calendarDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!local) return null;
  return calendarDate(Number(local[3]), Number(local[2]), Number(local[1]));
}

function calendarDate(year: number, month: number, day: number): string | null {
  if (year < 2020 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function validDate(value: string, today: string): boolean {
  const parts = value.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) return false;
  if (!calendarDate(parts[0], parts[1], parts[2])) return false;
  return value <= nextDay(today);
}

function nextDay(iso: string): string {
  const parts = iso.split("-").map(Number);
  const date = new Date(Date.UTC(parts[0] ?? 2020, (parts[1] ?? 1) - 1, (parts[2] ?? 1) + 1));
  return date.toISOString().slice(0, 10);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}
