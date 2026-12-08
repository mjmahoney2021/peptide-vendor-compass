import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { AdminAlerts } from "@/components/admin-alerts";
import { AdminCoas } from "@/components/admin-coas";
import { AdminCrawler } from "@/components/admin-crawler";
import { AdminApplications } from "@/components/admin-applications";
import { AdminOrders } from "@/components/admin-orders";
import { AdminVendors } from "@/components/admin-vendors";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/catalog";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin | Compara Peptidos" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

type Tab = "prices" | "products" | "vendors" | "claims" | "orders" | "posts" | "clicks" | "coas" | "crawler" | "alerts";
const field = "w-full rounded-lg border bg-background px-3 py-2 text-sm";

function Admin() {
  const navigate = useNavigate();
  const [state, setState] = useState<"loading" | "out" | "denied" | "ok">("loading");
  const [tab, setTab] = useState<Tab>("prices");
  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return setState("out");
      const { data: roles } = await supabase.from("user_roles").select("role").eq("role", "admin");
      setState(roles && roles.length ? "ok" : "denied");
    })();
  }, []);
  if (state === "loading") return <p className="mx-auto max-w-6xl px-4 py-20">Loading…</p>;
  if (state === "out") return <p className="mx-auto max-w-6xl px-4 py-20">Please <Link to="/login" className="text-primary">sign in</Link> to manage the site.</p>;
  if (state === "denied") return <p className="mx-auto max-w-6xl px-4 py-20">Your account doesn't have admin access.</p>;
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Dashboard</h1>
        <button onClick={() => void supabase.auth.signOut().then(() => navigate({ to: "/" }))} className="text-sm text-muted-foreground hover:text-foreground">Sign out</button>
      </div>
      <div className="mt-6 flex gap-2 overflow-x-auto">
        {(["prices", "products", "vendors", "claims", "orders", "posts", "clicks", "coas", "crawler", "alerts"] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium capitalize ${tab === t ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{t === "coas" ? "COAs" : t}</button>
        ))}
      </div>
      <div className="mt-6">
        {tab === "prices" && <Prices />}
        {tab === "products" && <Simple table="products" fields={["slug", "name", "category", "description"]} />}
        {tab === "vendors" && <AdminVendors />}
        {tab === "claims" && <AdminApplications />}
        {tab === "orders" && <AdminOrders />}
        {tab === "posts" && <Simple table="blog_posts" fields={["slug", "title", "excerpt", "body"]} />}
        {tab === "clicks" && <Clicks />}
        {tab === "coas" && <AdminCoas />}
        {tab === "crawler" && <AdminCrawler />}
        {tab === "alerts" && <AdminAlerts />}
      </div>
    </div>
  );
}

function useRows<T>(load: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const [rows, setRows] = useState<T[]>([]);
  const reload = useCallback(() => {
    void load().then(({ data, error }) => (error ? toast.error(error.message) : setRows(data ?? [])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(reload, [reload]);
  return [rows, reload] as const;
}

function Simple({ table, fields }: { table: "products" | "vendors" | "blog_posts"; fields: string[] }) {
  const [rows, reload] = useRows<Record<string, unknown>>(() => supabase.from(table).select("*").order("slug"));
  const [form, setForm] = useState<Record<string, string>>({});
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const row = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ""));
    const { error } = await supabase.from(table).insert(row as never);
    if (error) return void toast.error(error.message);
    toast.success("Added"); setForm({}); reload();
  }
  async function del(id: string) {
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) toast.error(error.message); else reload();
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <form onSubmit={add} className="space-y-2 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Add new</h2>
        {fields.map((f) => f === "body" || f === "description"
          ? <textarea key={f} placeholder={f} aria-label={f} value={form[f] ?? ""} onChange={(e) => setForm({ ...form, [f]: e.target.value })} className={field} rows={4} />
          : <input key={f} placeholder={f} aria-label={f} required={f === "slug" || f === "name" || f === "title"} value={form[f] ?? ""} onChange={(e) => setForm({ ...form, [f]: e.target.value })} className={field} />)}
        <button className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground">Save</button>
      </form>
      <div className="divide-y rounded-2xl border bg-card">
        {rows.map((r) => (
          <div key={String(r["id"])} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 text-sm">
            <span className="truncate"><b>{String(r["name"] ?? r["title"])}</b> <span className="text-muted-foreground">/{String(r["slug"])}</span></span>
            <button onClick={() => void del(String(r["id"]))} className="text-destructive">Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}

type PriceRow = { id: string; size: string; price: number; in_stock: boolean; products: { name: string } | null; vendors: { name: string } | null };

function Prices() {
  const [rows, reload] = useRows<PriceRow>(() => supabase.from("prices").select("id, size, price, in_stock, products(name), vendors(name)").order("updated_at", { ascending: false }));
  const [opts, setOpts] = useState<{ p: { id: string; name: string }[]; v: { id: string; name: string }[] }>({ p: [], v: [] });
  const [form, setForm] = useState({ product_id: "", vendor_id: "", size: "", price: "", affiliate_url: "" });
  useEffect(() => {
    void Promise.all([supabase.from("products").select("id, name").order("name"), supabase.from("vendors").select("id, name").order("name")])
      .then(([p, v]) => setOpts({ p: p.data ?? [], v: v.data ?? [] }));
  }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("prices").insert({ ...form, price: Number(form.price) });
    if (error) return void toast.error(error.message);
    toast.success("Price added"); reload();
  }
  async function update(id: string, patch: { price?: number; in_stock?: boolean }) {
    const { error } = await supabase.from("prices").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error(error.message); else reload();
  }
  async function del(id: string) {
    const { error } = await supabase.from("prices").delete().eq("id", id);
    if (error) toast.error(error.message); else reload();
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <form onSubmit={add} className="space-y-2 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Add price</h2>
        <select required aria-label="Product" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className={field}>
          <option value="">Product…</option>{opts.p.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <select required aria-label="Vendor" value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value })} className={field}>
          <option value="">Vendor…</option>{opts.v.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <input placeholder="Size (e.g. 5mg)" aria-label="Size" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className={field} />
        <input required type="number" step="0.01" placeholder="Price in COP" aria-label="Price in COP" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={field} />
        <input required type="url" placeholder="Affiliate URL" aria-label="Affiliate URL" value={form.affiliate_url} onChange={(e) => setForm({ ...form, affiliate_url: e.target.value })} className={field} />
        <button className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground">Save</button>
      </form>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-secondary text-left"><tr><th className="p-3">Product</th><th className="p-3">Vendor</th><th className="p-3">Size</th><th className="p-3">Price in COP</th><th className="p-3">Stock</th><th className="p-3" /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3">{r.products?.name}</td><td className="p-3">{r.vendors?.name}</td><td className="p-3">{r.size}</td>
                <td className="p-3"><input type="number" step="0.01" defaultValue={r.price} aria-label="Edit price in COP" onBlur={(e) => Number(e.target.value) !== Number(r.price) && void update(r.id, { price: Number(e.target.value) })} className="w-32 rounded border bg-background px-2 py-1" /></td>
                <td className="p-3"><input type="checkbox" checked={r.in_stock} aria-label="In stock" onChange={(e) => void update(r.id, { in_stock: e.target.checked })} /></td>
                <td className="p-3 text-right"><button onClick={() => void del(r.id)} className="text-destructive">Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type ClickRow = { created_at: string; prices: { price: number; products: { name: string } | null; vendors: { name: string } | null } | null };

function Clicks() {
  const [rows] = useRows<ClickRow>(() => supabase.from("clicks").select("created_at, prices(price, products(name), vendors(name))").order("created_at", { ascending: false }).limit(1000));
  const byVendor = new Map<string, number>();
  rows.forEach((r) => { const k = r.prices?.vendors?.name ?? "Unknown"; byVendor.set(k, (byVendor.get(k) ?? 0) + 1); });
  const week = rows.filter((r) => Date.now() - new Date(r.created_at).getTime() < 7 * 864e5).length;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total clicks (latest 1000)" value={rows.length} />
        <Stat label="Last 7 days" value={week} />
        <Stat label="Vendors clicked" value={byVendor.size} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">Clicks by vendor</h2>
          {[...byVendor].sort((a, b) => b[1] - a[1]).map(([k, n]) => <div key={k} className="mt-2 flex justify-between text-sm"><span>{k}</span><b>{n}</b></div>)}
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">Recent clicks</h2>
          {rows.slice(0, 15).map((r, i) => <div key={i} className="mt-2 flex justify-between gap-2 text-sm"><span className="truncate">{r.prices?.products?.name} · {r.prices?.vendors?.name} {r.prices && money(r.prices.price)}</span><span className="shrink-0 text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span></div>)}
          {rows.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No clicks yet.</p>}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-bold">{value}</p></div>;
}
