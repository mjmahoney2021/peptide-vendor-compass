import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Delivery = { id: string; to_email: string; kind: string; status: string; created_at: string };
type Subscription = { status: string; product_id: string | null; vendor_id: string | null };

export function AdminAlerts() {
  const [note, setNote] = useState<string | null>(null);
  const [counts, setCounts] = useState({ products: 0, vendors: 0, pending: 0 });
  const [rows, setRows] = useState<Delivery[]>([]);

  useEffect(() => {
    void (async () => {
      const db = supabase as unknown as {
        from: (table: string) => {
          select: (columns: string) => {
            limit: (count: number) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
            order: (column: string, options: { ascending: boolean }) => {
              limit: (count: number) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
            };
          };
        };
      };
      const subscriptions = await db.from("alert_subscriptions").select("status, product_id, vendor_id").limit(2000);
      if (subscriptions.error && missing(subscriptions.error)) {
        setNote("Alert tables aren't available yet.");
        return;
      }
      if (subscriptions.error) {
        setNote(subscriptions.error.message);
        return;
      }
      const list = Array.isArray(subscriptions.data) ? subscriptions.data as Subscription[] : [];
      setCounts({
        products: list.filter((row) => row.status === "active" && row.product_id).length,
        vendors: list.filter((row) => row.status === "active" && row.vendor_id).length,
        pending: list.filter((row) => row.status === "pending").length,
      });
      const deliveries = await db.from("alert_deliveries").select("id, to_email, kind, status, created_at").order("created_at", { ascending: false }).limit(20);
      if (deliveries.error && missing(deliveries.error)) {
        setNote("Alert tables aren't available yet.");
        return;
      }
      if (!deliveries.error && Array.isArray(deliveries.data)) setRows(deliveries.data as Delivery[]);
    })();
  }, []);

  return (
    <div>
      <h2 className="font-display text-2xl font-bold">Alerts</h2>
      <p className="mt-1 text-sm text-muted-foreground">Confirmed product and vendor subscriptions. Message bodies stay off this screen.</p>
      {note && <p className="mt-4 text-sm text-muted-foreground">{note}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Count label="Active product alerts" value={counts.products} />
        <Count label="Active vendor alerts" value={counts.vendors} />
        <Count label="Waiting for confirmation" value={counts.pending} />
      </div>
      <div className="mt-6 overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-secondary text-left text-muted-foreground">
            <tr><th className="p-4">Email</th><th className="p-4">Kind</th><th className="p-4">Status</th><th className="p-4">Time</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="p-4">{row.to_email}</td>
                <td className="p-4">{row.kind === "new_coa" ? "Lab report" : "Price drop"}</td>
                <td className="p-4 capitalize">{row.status}</td>
                <td className="p-4">{row.created_at?.slice(0, 16).replace("T", " ")}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={4}>No deliveries yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

function missing(error: { code?: string; message: string }): boolean {
  const message = error.message.toLowerCase();
  return error.code === "PGRST205" || error.code === "42P01" || message.includes("schema cache");
}
