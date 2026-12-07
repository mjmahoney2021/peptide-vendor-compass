import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SponsoredLabel } from "@/components/vendor-spotlight";
import { supabase } from "@/integrations/supabase/client";
import { featuredColumnMissing, isFeatured } from "@/lib/featured";
import { setVendorFeatured } from "@/lib/featured-read";

const field = "w-full rounded-lg border bg-background px-3 py-2 text-sm";
const fields = ["slug", "name", "website", "ships_from", "coupon_code", "description"] as const;

type VendorRow = {
  id: string;
  slug: string;
  name: string;
  featured: boolean;
};

export function AdminVendors() {
  const [rows, setRows] = useState<VendorRow[]>([]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [featureNew, setFeatureNew] = useState(false);
  const [ready, setReady] = useState(false);

  function reload() {
    void supabase.from("vendors").select("*").order("name").then(({ data, error }) => {
      if (error) return void toast.error(error.message);
      const next = (data ?? []).flatMap((row) => {
        if (!row.id || !row.slug || !row.name) return [];
        return [{ id: row.id, slug: row.slug, name: row.name, featured: isFeatured(row) }];
      });
      setRows(next);
    });
  }

  useEffect(() => {
    void supabase.from("vendors").select("id").limit(1).then(async ({ error }) => {
      if (error) return;
      const probe = await (supabase as unknown as { from: (table: "vendors") => { select: (columns: string) => PromiseLike<{ error: { code?: string; message?: string } | null }> } })
        .from("vendors")
        .select("featured");
      setReady(!probe.error || !featuredColumnMissing(probe.error));
    });
    reload();
  }, []);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const row: Record<string, unknown> = Object.fromEntries(Object.entries(form).filter(([, value]) => value !== ""));
    if (ready && featureNew) row.featured = true;
    const { error } = await supabase.from("vendors").insert(row as never);
    if (error) {
      if (featuredColumnMissing(error)) {
        delete row.featured;
        const retry = await supabase.from("vendors").insert(row as never);
        if (retry.error) return void toast.error(retry.error.message);
        toast.success("Added. The featured flag is not on the vendors table yet.");
      } else {
        return void toast.error(error.message);
      }
    } else {
      toast.success("Added");
    }
    setForm({});
    setFeatureNew(false);
    reload();
  }

  async function toggle(id: string, featured: boolean) {
    const message = await setVendorFeatured(id, featured);
    if (message) {
      toast.error(message);
      setReady(false);
      return;
    }
    toast.success(featured ? "Homepage spotlight updated" : "Removed from the spotlight");
    reload();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <form onSubmit={add} className="space-y-2 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Add vendor</h2>
        {fields.map((name) => name === "description"
          ? <textarea key={name} placeholder={name} aria-label={name} value={form[name] ?? ""} onChange={(event) => setForm({ ...form, [name]: event.target.value })} className={field} rows={4} />
          : <input key={name} placeholder={name} aria-label={name} required={name === "slug" || name === "name"} value={form[name] ?? ""} onChange={(event) => setForm({ ...form, [name]: event.target.value })} className={field} />)}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={featureNew} disabled={!ready} onChange={(event) => setFeatureNew(event.target.checked)} />
          Feature on the homepage
        </label>
        <button className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground">Save</button>
      </form>
      <div className="rounded-2xl border bg-card">
        <div className="border-b p-4">
          <h2 className="font-semibold">Featured placement</h2>
          <p className="mt-1 text-sm text-muted-foreground">Checked vendors appear in the homepage spotlight and at the top of a product size, with a Sponsored label. The lowest price stays the cheapest in-stock vial.</p>
          {!ready && <p className="mt-2 text-sm text-muted-foreground">The featured flag is not on the vendors table yet.</p>}
        </div>
        <div className="divide-y">
          {rows.map((vendor) => (
            <div key={vendor.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 p-3 text-sm">
              <span className="truncate"><b>{vendor.name}</b> <span className="text-muted-foreground">/{vendor.slug}</span></span>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={vendor.featured} disabled={!ready} aria-label={`Feature ${vendor.name}`} onChange={(event) => void toggle(vendor.id, event.target.checked)} />
                {vendor.featured ? <SponsoredLabel /> : <span className="text-muted-foreground">Feature</span>}
              </label>
              <button onClick={() => void remove(vendor.id, reload)} className="text-destructive">Delete</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

async function remove(id: string, reload: () => void) {
  const { error } = await supabase.from("vendors").delete().eq("id", id);
  if (error) toast.error(error.message);
  else reload();
}
