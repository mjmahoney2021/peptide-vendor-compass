import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { setVendorFeatured } from "@/lib/featured-read";

const field = "w-full rounded-lg border bg-background px-3 py-2 text-sm";

type Application = {
  id: string;
  shop_name: string;
  website: string;
  whatsapp: string;
  coupon_code: string | null;
  certificate_url: string | null;
  note: string;
  status: string;
  created_at: string;
};

type VendorChoice = { id: string; name: string };

type Loose = {
  from: (table: string) => {
    select: (columns: string) => {
      order: (column: string, options?: { ascending: boolean }) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
      eq: (column: string, value: string) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
    };
    update: (values: Record<string, unknown>) => {
      eq: (column: string, value: string) => PromiseLike<{ error: { message: string } | null }>;
    };
    upsert: (values: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }>;
  };
};

const db = supabase as unknown as Loose;

export function AdminApplications() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [vendors, setVendors] = useState<VendorChoice[]>([]);
  const [vendorId, setVendorId] = useState("");
  const [paymentUrl, setPaymentUrl] = useState("");
  const [sponsoredUntil, setSponsoredUntil] = useState("");
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState("");

  function reload() {
    void db.from("vendor_applications").select("id, shop_name, website, whatsapp, coupon_code, certificate_url, note, status, created_at").order("created_at", { ascending: false }).then(({ data, error }) => {
      if (error) {
        setNotice(error.message.includes("vendor_applications") ? "Run the vendor claim SQL before claims can be stored." : error.message);
        return;
      }
      setNotice("");
      setApplications(asApplications(data));
    });
    void supabase.from("vendors").select("id, name").order("name").then(({ data }) => {
      setVendors((data ?? []).flatMap((row) => (row.id && row.name ? [{ id: row.id, name: row.name }] : [])));
    });
  }

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    if (!vendorId) return;
    void db.from("vendor_sponsorships").select("vendor_id, payment_url, sponsored_until, dashboard_token").eq("vendor_id", vendorId).then(({ data, error }) => {
      if (error) return;
      const row = asRows(data)[0];
      setPaymentUrl(text(row?.payment_url));
      setSponsoredUntil(text(row?.sponsored_until));
      setToken(text(row?.dashboard_token));
    });
  }, [vendorId]);

  async function setStatus(id: string, status: "accepted" | "rejected") {
    const { error } = await db.from("vendor_applications").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else reload();
  }

  async function saveSponsorship(event: FormEvent) {
    event.preventDefault();
    if (!vendorId) return;
    const url = paymentUrl.trim();
    if (url && !url.startsWith("https://")) {
      toast.error("The payment link has to start with https://");
      return;
    }
    const nextToken = token || randomToken();
    const { error } = await db.from("vendor_sponsorships").upsert({
      vendor_id: vendorId,
      payment_url: url || null,
      sponsored_until: sponsoredUntil || null,
      dashboard_token: nextToken,
    });
    if (error) {
      toast.error(error.message.includes("vendor_sponsorships") ? "Run the vendor claim SQL before saving a payment link." : error.message);
      return;
    }
    setToken(nextToken);
    toast.success("Payment link and shop page saved");
  }

  async function applyCode(code: string | null) {
    if (!vendorId || !code) return;
    const { error } = await supabase.from("vendors").update({ coupon_code: code }).eq("id", vendorId);
    if (error) toast.error(error.message);
    else toast.success("Code saved on the shop");
  }

  const link = token && typeof window !== "undefined" ? `${window.location.origin}/vendors/board/${token}` : "";

  return (
    <div className="space-y-6">
      {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
      <form onSubmit={(event) => void saveSponsorship(event)} className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Payment link and shop page</h2>
        <p className="text-sm text-muted-foreground">Paste the payment link, set the paid-through date, then turn on Featured on the Vendors tab. The shop page shows visits, the code, and orders for that code. It does not show the payment link. Import orders on the Orders tab.</p>
        <select aria-label="Shop" value={vendorId} onChange={(event) => setVendorId(event.target.value)} className={field}>
          <option value="">Choose a shop</option>
          {vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
        </select>
        <input aria-label="Payment link" value={paymentUrl} onChange={(event) => setPaymentUrl(event.target.value)} placeholder="https:// Wompi payment link" className={field} />
        <input aria-label="Sponsored through" type="date" value={sponsoredUntil} onChange={(event) => setSponsoredUntil(event.target.value)} className={field} />
        <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Save</button>
        {link && <p className="break-all text-sm">Shop page: {link}</p>}
        {vendorId && <button type="button" onClick={() => void setVendorFeatured(vendorId, true).then((message) => message ? toast.error(message) : toast.success("Sponsored placement is on"))} className="text-sm font-medium text-primary">Turn on Sponsored</button>}
      </form>
      <div className="divide-y rounded-2xl border bg-card">
        {applications.map((application) => (
          <article key={application.id} className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{application.shop_name}</h3>
              <span className="text-muted-foreground">{application.status}</span>
            </div>
            <p><a href={application.website} className="text-primary" target="_blank" rel="noreferrer">{application.website}</a></p>
            <p>WhatsApp {application.whatsapp}</p>
            {application.coupon_code && <p>Code {application.coupon_code}</p>}
            {application.certificate_url && <p><a href={application.certificate_url} className="text-primary" target="_blank" rel="noreferrer">Certificate PDF</a></p>}
            {application.note && <p className="text-muted-foreground">{application.note}</p>}
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => void setStatus(application.id, "accepted")} className="font-medium text-primary">Accept</button>
              <button type="button" onClick={() => void setStatus(application.id, "rejected")} className="text-muted-foreground">Reject</button>
              {application.coupon_code && <button type="button" onClick={() => void applyCode(application.coupon_code)} className="font-medium text-primary">Save code on the chosen shop</button>}
            </div>
          </article>
        ))}
        {applications.length === 0 && !notice && <p className="p-4 text-sm text-muted-foreground">No claims yet.</p>}
      </div>
    </div>
  );
}

function asApplications(value: unknown): Application[] {
  return asRows(value).flatMap((row) => {
    const id = text(row.id);
    const shop_name = text(row.shop_name);
    if (!id || !shop_name) return [];
    return [{
      id,
      shop_name,
      website: text(row.website),
      whatsapp: text(row.whatsapp),
      coupon_code: text(row.coupon_code) || null,
      certificate_url: text(row.certificate_url) || null,
      note: text(row.note),
      status: text(row.status) || "pending",
      created_at: text(row.created_at),
    }];
  });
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
