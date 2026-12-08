import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/money";
import { matchShop, parseOrderImport, sameCode, shopOrderSnippet, type ShopCandidate } from "@/lib/vendor-orders";

const field = "w-full rounded-lg border bg-background px-3 py-2 text-sm";

type OrderRow = {
  id: string;
  orderId: string;
  shop: string;
  coupon: string;
  productTotal: number;
  currency: "COP" | "USD";
  orderedAt: string;
  source: "shop" | "import";
};

type Result = PromiseLike<{ data: unknown; error: { message: string } | null }>;
type Filter = Result & {
  eq: (column: string, value: string) => Filter;
  order: (column: string, options?: { ascending: boolean }) => Filter;
  limit: (count: number) => Filter;
};
type Table = {
  select: (columns: string) => Filter;
  upsert: (values: Record<string, unknown> | Record<string, unknown>[], options?: { onConflict: string }) => Result;
  delete: () => { eq: (column: string, value: string) => Result };
};

const db = supabase as unknown as { from: (table: string) => Table };

export function AdminOrders() {
  const [shops, setShops] = useState<ShopCandidate[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [vendorId, setVendorId] = useState("");
  const [token, setToken] = useState("");
  const [paste, setPaste] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  function reload() {
    void supabase.from("vendors").select("id, name, slug, coupon_code").order("name").then(({ data, error }) => {
      if (error) return;
      setShops(asRows(data).flatMap((row) => {
        const id = text(row.id);
        const name = text(row.name);
        const slug = text(row.slug);
        if (!id || !name || !slug) return [];
        return [{ id, name, slug, coupon: text(row.coupon_code) || null }];
      }));
    });
    void db.from("vendor_orders").select("id, external_order_id, coupon_code, product_total, currency, ordered_at, source, vendors(name)").order("ordered_at", { ascending: false }).limit(500).then(({ data, error }) => {
      if (error) {
        setNotice(error.message.includes("vendor_orders") ? "Run the vendor orders SQL before orders can be stored." : error.message);
        return;
      }
      setNotice("");
      setOrders(asRows(data).flatMap(orderRow));
    });
  }

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    if (!vendorId) {
      setToken("");
      return;
    }
    void db.from("vendor_order_keys").select("report_token").eq("vendor_id", vendorId).then(({ data, error }) => {
      if (error) return;
      setToken(text(asRows(data)[0]?.report_token));
    });
  }, [vendorId]);

  const shop = shops.find((candidate) => candidate.id === vendorId) ?? null;
  const snippet = token && shop?.coupon && typeof window !== "undefined" ? shopOrderSnippet(window.location.origin, token, shop.coupon) : null;
  const reportUrl = token && typeof window !== "undefined" ? `${window.location.origin}/api/public/vendor-orders/${token}` : "";

  async function createKey() {
    if (!vendorId) return;
    const next = token || randomToken();
    const { error } = await db.from("vendor_order_keys").upsert({ vendor_id: vendorId, report_token: next }, { onConflict: "vendor_id" });
    if (error) {
      toast.error(error.message.includes("vendor_order_keys") ? "Run the vendor orders SQL before creating a report link." : error.message);
      return;
    }
    setToken(next);
    toast.success("Report link saved");
  }

  async function importOrders(event: FormEvent) {
    event.preventDefault();
    const parsed = parseOrderImport(paste, new Date().toISOString().slice(0, 10));
    const issues = [...parsed.errors];
    const ready = new Map<string, Record<string, unknown>>();
    for (const row of parsed.rows) {
      const match = matchShop(row.shop, shops);
      if (match === "several") {
        issues.push(`${row.shop} matches more than one shop.`);
        continue;
      }
      if (!match) {
        issues.push(`${row.shop} is not a shop on the site.`);
        continue;
      }
      if (!match.coupon || !sameCode(match.coupon, row.coupon)) {
        issues.push(`Order ${row.orderId} does not use the code saved for ${match.name}.`);
        continue;
      }
      ready.set(`${match.id}:${row.orderId}`, {
        vendor_id: match.id,
        external_order_id: row.orderId,
        coupon_code: match.coupon,
        product_total: row.productTotal,
        currency: row.currency,
        ordered_at: row.orderedAt,
        source: "import",
      });
    }
    setProblems(issues);
    if (ready.size === 0) {
      toast.error(issues[0] ?? "No orders to import.");
      return;
    }
    const { error } = await db.from("vendor_orders").upsert([...ready.values()], { onConflict: "vendor_id,external_order_id" });
    if (error) {
      toast.error(error.message.includes("vendor_orders") ? "Run the vendor orders SQL before importing orders." : error.message);
      return;
    }
    toast.success(`Imported ${ready.size} ${ready.size === 1 ? "order" : "orders"}`);
    setPaste("");
    reload();
  }

  async function remove(id: string) {
    const { error } = await db.from("vendor_orders").delete().eq("id", id);
    if (error) toast.error(error.message);
    else reload();
  }

  const cop = orders.filter((order) => order.currency === "COP").reduce((sum, order) => sum + order.productTotal, 0);
  const usd = orders.filter((order) => order.currency === "USD").reduce((sum, order) => sum + order.productTotal, 0);

  return (
    <div className="space-y-6">
      {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
      <form onSubmit={(event) => void importOrders(event)} className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Import orders</h2>
        <p className="text-sm text-muted-foreground">Paste one paid order per line: shop, order number, product total, date, code. Shipping stays out of the total. The same order number for a shop updates that row instead of adding a second one. Visits stay on the Clicks tab.</p>
        <textarea
          aria-label="Orders to import"
          value={paste}
          onChange={(event) => setPaste(event.target.value)}
          placeholder={"Bogotá Peptides, 1042, 180.000, 2026-12-08, COMPARA\nNovaPep, 88, 250000, 08/12/2026, NOVA10"}
          className={`${field} min-h-36 font-mono`}
        />
        <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Import</button>
        {problems.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {problems.map((problem, index) => <li key={`${problem}-${index}`}>{problem}</li>)}
          </ul>
        )}
      </form>
      <div className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Checkout report</h2>
        <p className="text-sm text-muted-foreground">Save a code on Claims first. Create a report link, then send the shop the snippet. Their checkout reports an order only when that code was used. The link is a secret. It is not the shop page.</p>
        <select aria-label="Shop for the report link" value={vendorId} onChange={(event) => setVendorId(event.target.value)} className={field}>
          <option value="">Choose a shop</option>
          {shops.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.coupon ? ` · ${candidate.coupon}` : ""}</option>)}
        </select>
        <button type="button" onClick={() => void createKey()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Create report link</button>
        {reportUrl && <p className="break-all text-sm">Report address: {reportUrl}</p>}
        {vendorId && !shop?.coupon && <p className="text-sm text-muted-foreground">Save a code for this shop on Claims before sending the snippet.</p>}
        {snippet && (
          <>
            <textarea aria-label="WooCommerce snippet" readOnly value={snippet} className={`${field} min-h-64 font-mono`} />
            <button type="button" onClick={() => void navigator.clipboard.writeText(snippet).then(() => toast.success("Snippet copied")).catch(() => toast.error("Copy failed"))} className="text-sm font-medium text-primary">Copy snippet</button>
          </>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Orders in this list" value={String(orders.length)} />
        <Stat label="Product total, COP" value={money(cop)} />
        <Stat label="Product total, USD" value={usd ? `USD ${money(usd)}` : "$0"} />
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-secondary text-left">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Shop</th>
              <th className="p-3">Order</th>
              <th className="p-3">Code</th>
              <th className="p-3">Product total</th>
              <th className="p-3">From</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-t">
                <td className="p-3">{order.orderedAt}</td>
                <td className="p-3">{order.shop}</td>
                <td className="p-3">{order.orderId}</td>
                <td className="p-3">{order.coupon}</td>
                <td className="p-3">{order.currency === "USD" ? `USD ${money(order.productTotal)}` : money(order.productTotal)}</td>
                <td className="p-3">{order.source === "shop" ? "Checkout" : "Import"}</td>
                <td className="p-3 text-right"><button type="button" onClick={() => void remove(order.id)} className="text-destructive">Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && !notice && <p className="p-4 text-sm text-muted-foreground">No orders yet.</p>}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>;
}

function orderRow(row: Record<string, unknown>): OrderRow[] {
  const id = text(row.id);
  const orderId = text(row.external_order_id);
  const shop = shopName(row.vendors);
  const currency = text(row.currency);
  const productTotal = typeof row.product_total === "number" ? row.product_total : Number(text(row.product_total));
  if (!id || !orderId || !shop || !Number.isFinite(productTotal) || (currency !== "COP" && currency !== "USD")) return [];
  return [{
    id,
    orderId,
    shop,
    coupon: text(row.coupon_code),
    productTotal,
    currency,
    orderedAt: text(row.ordered_at).slice(0, 10),
    source: text(row.source) === "shop" ? "shop" : "import",
  }];
}

function shopName(value: unknown): string {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object" || !("name" in row)) return "";
  const name = (row as { name?: unknown }).name;
  return typeof name === "string" ? name : "";
}

function asRows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((row): row is Record<string, unknown> => !!row && typeof row === "object") : [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function randomToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
