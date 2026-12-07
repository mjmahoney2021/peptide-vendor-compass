import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatPurity, formatTestDate, coaReadyToVerify, parseCoaUpload, type CoaStatus } from "@/lib/coa";
import { extractCoaFromPdf, type CoaExtraction } from "@/lib/coa-extract";
import { CoaUnavailable, completeCoa, deleteCoa, insertCoa, listAdminCoas, reviewCoa, type AdminCoa } from "@/lib/coa-read";

const field = "mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm";
const filters = ["pending", "verified", "rejected", "all"] as const;
type Filter = (typeof filters)[number];

const emptyForm = {
  productId: "",
  vendorId: "",
  labName: "",
  batchNumber: "",
  testDate: "",
  purity: "",
  pdfUrl: "",
};

export function AdminCoas() {
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [vendors, setVendors] = useState<{ id: string; name: string }[]>([]);
  const [rows, setRows] = useState<AdminCoa[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState<Filter>("pending");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<CoaExtraction | null>(null);

  function reload() {
    void listAdminCoas()
      .then((next) => {
        setUnavailable(false);
        setRows(next);
      })
      .catch((error: unknown) => {
        if (error instanceof CoaUnavailable) {
          setUnavailable(true);
          setRows([]);
          return;
        }
        toast.error(error instanceof Error ? error.message : "Couldn't load certificates of analysis.");
      });
  }

  useEffect(() => {
    reload();
    void Promise.all([supabase.from("products").select("id, name").order("name"), supabase.from("vendors").select("id, name").order("name")])
      .then(([productResult, vendorResult]) => {
        setProducts(productResult.data ?? []);
        setVendors(vendorResult.data ?? []);
      });
  }, []);

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseCoaUpload(form);
    if (!parsed.ok) return void toast.error(parsed.error);
    setBusy("upload");
    try {
      await insertCoa(parsed.value, extraction?.confidence ?? null);
      toast.success("Certificate uploaded. It stays pending until you verify it.");
      setForm(emptyForm);
      setExtraction(null);
      setFilter("pending");
      reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the certificate.");
    } finally {
      setBusy(null);
    }
  }

  async function decide(id: string, status: CoaStatus, rejectionNote?: string) {
    setBusy(id);
    try {
      if (status === "rejected") await reviewCoa(id, status, rejectionNote);
      else await reviewCoa(id, status);
      toast.success(status === "verified" ? "Certificate verified." : status === "rejected" ? "Certificate rejected." : "Certificate returned to pending.");
      setRejecting(null);
      setNote("");
      reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the certificate.");
    } finally {
      setBusy(null);
    }
  }

  async function searchSites() {
    setBusy("discover");
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return void toast.error("Sign in again to search vendor sites.");
      const response = await fetch("/api/admin/coa-discovery", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json().catch(() => null) as { message?: string } | null;
      if (!response.ok) return void toast.error(payload?.message ?? "The COA search could not be completed.");
      toast.success(payload?.message ?? "Search finished.");
      setFilter("pending");
      reload();
    } finally {
      setBusy(null);
    }
  }

  async function readPdf(file: File) {
    const looksLikePdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!looksLikePdf) return void toast.error("Choose a PDF file.");
    if (file.size > 8 * 1024 * 1024) return void toast.error("PDF must be 8 MB or smaller.");
    setBusy("extract");
    try {
      const result = await extractCoaFromPdf(new Uint8Array(await file.arrayBuffer()), products);
      setExtraction(result);
      setForm((current) => ({
        ...current,
        productId: result.productId ?? current.productId,
        labName: result.labName ?? current.labName,
        batchNumber: result.batchNumber ?? current.batchNumber,
        testDate: result.testDate ?? current.testDate,
        purity: result.purity ?? current.purity,
      }));
      if (result.confidence === 0) toast.error(result.note ?? "Couldn't read text from this PDF.");
      else if (result.lowConfidence) toast.warning(`Extraction confidence ${result.confidence}%. ${result.note ?? "Check the filled fields."}`);
      else toast.success(`Fields filled from the PDF. Confidence ${result.confidence}%.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't read this PDF.");
    } finally {
      setBusy(null);
    }
  }

  const visible = rows.filter((row) => filter === "all" || row.status === filter);

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <form onSubmit={(event) => void upload(event)} className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Upload certificate</h2>
        <p className="text-sm text-muted-foreground">Choose a PDF to fill the fields. New certificates stay pending until you verify them.</p>
        <label className="block text-xs font-medium text-muted-foreground">
          COA PDF
          <input
            type="file"
            accept="application/pdf,.pdf"
            aria-label="COA PDF"
            disabled={busy === "extract"}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void readPdf(file);
            }}
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium"
          />
        </label>
        {busy === "extract" && <p className="text-sm text-muted-foreground">Reading PDF…</p>}
        {extraction && <ExtractionFlag extraction={extraction} />}
        <label className="block text-xs font-medium text-muted-foreground">
          Product
          <select required aria-label="Product" value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })} className={field}>
            <option value="">Choose a product</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
          </select>
          <FieldScore score={extraction?.fields.product} />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Vendor
          <select required aria-label="Vendor" value={form.vendorId} onChange={(event) => setForm({ ...form, vendorId: event.target.value })} className={field}>
            <option value="">Choose a vendor</option>
            {vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
          </select>
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Lab name
          <input required aria-label="Lab name" value={form.labName} onChange={(event) => setForm({ ...form, labName: event.target.value })} className={field} />
          <FieldScore score={extraction?.fields.labName} />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Batch number
          <input required aria-label="Batch number" value={form.batchNumber} onChange={(event) => setForm({ ...form, batchNumber: event.target.value })} className={field} />
          <FieldScore score={extraction?.fields.batchNumber} />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Test date
          <input required type="date" aria-label="Test date" value={form.testDate} onChange={(event) => setForm({ ...form, testDate: event.target.value })} className={field} />
          <FieldScore score={extraction?.fields.testDate} />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          Purity %
          <input required inputMode="decimal" aria-label="Purity" value={form.purity} onChange={(event) => setForm({ ...form, purity: event.target.value })} className={field} />
          <FieldScore score={extraction?.fields.purity} />
        </label>
        <label className="block text-xs font-medium text-muted-foreground">
          PDF URL
          <input required type="url" aria-label="PDF URL" placeholder="https://" value={form.pdfUrl} onChange={(event) => setForm({ ...form, pdfUrl: event.target.value })} className={field} />
        </label>
        <button disabled={busy === "upload" || unavailable} className="w-full rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          Upload
        </button>
      </form>

      <div>
        {unavailable ? (
          <p className="text-sm text-muted-foreground">Certificates of analysis aren't available yet. Apply the COA migration, then refresh this page.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Verification status">
                {filters.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={filter === item}
                    onClick={() => setFilter(item)}
                    className={`min-h-9 rounded-full px-3 text-sm font-medium capitalize ${filter === item ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
                  >
                    {item} ({rows.filter((row) => item === "all" || row.status === item).length})
                  </button>
                ))}
              </div>
              <button type="button" disabled={busy === "discover"} onClick={() => void searchSites()} className="min-h-9 rounded-lg bg-secondary px-3 text-sm font-medium disabled:opacity-60">
                {busy === "discover" ? "Searching…" : "Search vendor sites"}
              </button>
            </div>
            {filter === "pending" && <p className="mt-3 text-sm text-muted-foreground">The pending list is the review queue. Discovered PDFs stay here until you fill any missing fields and verify them.</p>}
            <div className="mt-4 space-y-3">
              {visible.length === 0 && <p className="text-sm text-muted-foreground">No certificates in this view.</p>}
              {visible.map((row) => (
                <article key={row.id} className="rounded-2xl border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{row.productName || "Unmatched product"} · {row.vendorName || "Vendor"}</p>
                      <p className="text-sm text-muted-foreground">{row.labName || "Lab not found"}</p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <ConfidenceFlag score={row.extractionConfidence} />
                      {row.discoveredAt && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold">Discovered</span>}
                      <StatusBadge status={row.status} />
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-xs text-muted-foreground">Batch</dt>
                      <dd className="mt-0.5 font-medium break-words">{row.batchNumber || "Not found"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Tested</dt>
                      <dd className="mt-0.5 font-medium">{row.testDate ? formatTestDate(row.testDate) : "Not found"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Purity</dt>
                      <dd className="mt-0.5 font-medium">{row.purity === "" ? "Not found" : formatPurity(row.purity)}</dd>
                    </div>
                  </dl>
                  {row.rejectionNote && <p className="mt-3 text-sm text-destructive">Rejected: {row.rejectionNote}</p>}
                  {row.pdfUrl.startsWith("https://") && (
                    <a href={row.pdfUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">
                      Open PDF
                    </a>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {row.status !== "verified" && (
                      <button type="button" disabled={busy === row.id || !coaReadyToVerify(row)} onClick={() => void decide(row.id, "verified")} className="min-h-9 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                        Verify
                      </button>
                    )}
                    {row.status !== "rejected" && (
                      <button type="button" disabled={busy === row.id} onClick={() => { setRejecting(row.id); setNote(""); }} className="min-h-9 rounded-lg border px-3 text-sm font-medium disabled:opacity-60">
                        Reject
                      </button>
                    )}
                    {row.status !== "pending" && (
                      <button type="button" disabled={busy === row.id} onClick={() => void decide(row.id, "pending")} className="min-h-9 rounded-lg border px-3 text-sm font-medium disabled:opacity-60">
                        Return to pending
                      </button>
                    )}
                    <button type="button" disabled={busy === row.id} onClick={() => void deleteCoa(row.id).then(reload).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't save the certificate."))} className="min-h-9 rounded-lg px-3 text-sm font-medium text-destructive disabled:opacity-60">
                      Delete
                    </button>
                  </div>
                  {row.status === "pending" && !coaReadyToVerify(row) && (
                    <CompleteFields row={row} products={products} vendors={vendors} busy={busy === row.id} onSaved={reload} />
                  )}
                  {rejecting === row.id && (
                    <form
                      className="mt-3 space-y-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void decide(row.id, "rejected", note);
                      }}
                    >
                      <label className="block text-xs font-medium text-muted-foreground">
                        Rejection note
                        <textarea required aria-label="Rejection note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} className={field} />
                      </label>
                      <button disabled={busy === row.id} className="min-h-9 rounded-lg bg-destructive px-3 text-sm font-semibold text-destructive-foreground disabled:opacity-60">
                        Confirm rejection
                      </button>
                    </form>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function CompleteFields({ row, products, vendors, busy, onSaved }: { row: AdminCoa; products: { id: string; name: string }[]; vendors: { id: string; name: string }[]; busy: boolean; onSaved: () => void }) {
  const [form, setForm] = useState({
    productId: row.productId,
    vendorId: row.vendorId,
    labName: row.labName,
    batchNumber: row.batchNumber,
    testDate: row.testDate,
    purity: row.purity === "" ? "" : String(row.purity),
    pdfUrl: row.pdfUrl,
  });
  useEffect(() => {
    setForm({
      productId: row.productId,
      vendorId: row.vendorId,
      labName: row.labName,
      batchNumber: row.batchNumber,
      testDate: row.testDate,
      purity: row.purity === "" ? "" : String(row.purity),
      pdfUrl: row.pdfUrl,
    });
  }, [row]);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseCoaUpload(form);
    if (!parsed.ok) return void toast.error(parsed.error);
    try {
      await completeCoa(row.id, parsed.value);
      toast.success("Certificate updated. It stays pending until you verify it.");
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the certificate.");
    }
  }
  return (
    <form onSubmit={(event) => void save(event)} className="mt-4 grid gap-2 border-t pt-3 sm:grid-cols-2">
      <p className="sm:col-span-2 text-sm text-muted-foreground">This discovered PDF needs the missing fields before it can be verified.</p>
      <select required aria-label="Review product" value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })} className={field}>
        <option value="">Product</option>
        {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
      </select>
      <select required aria-label="Review vendor" value={form.vendorId} onChange={(event) => setForm({ ...form, vendorId: event.target.value })} className={field}>
        <option value="">Vendor</option>
        {vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
      </select>
      <input required aria-label="Review lab name" placeholder="Lab name" value={form.labName} onChange={(event) => setForm({ ...form, labName: event.target.value })} className={field} />
      <input required aria-label="Review batch number" placeholder="Batch number" value={form.batchNumber} onChange={(event) => setForm({ ...form, batchNumber: event.target.value })} className={field} />
      <input required type="date" aria-label="Review test date" value={form.testDate} onChange={(event) => setForm({ ...form, testDate: event.target.value })} className={field} />
      <input required inputMode="decimal" aria-label="Review purity" placeholder="Purity %" value={form.purity} onChange={(event) => setForm({ ...form, purity: event.target.value })} className={field} />
      <button disabled={busy} className="min-h-9 rounded-lg bg-secondary px-3 text-sm font-medium sm:col-span-2 disabled:opacity-60">Save fields</button>
    </form>
  );
}

function ExtractionFlag({ extraction }: { extraction: CoaExtraction }) {
  const tone = extraction.lowConfidence ? "border-warning/40 bg-warning/15" : "border-success/30 bg-success/10";
  return (
    <div className={`rounded-xl border p-3 text-sm ${tone}`} role="status">
      <p className="font-semibold">{extraction.lowConfidence ? "Low confidence" : "Extraction confidence"} {extraction.confidence}%</p>
      {extraction.note && <p className="mt-1 text-muted-foreground">{extraction.note}</p>}
    </div>
  );
}

function FieldScore({ score }: { score: number | undefined }) {
  if (score == null) return null;
  const percent = Math.round(score * 100);
  if (percent === 0) return <span className="mt-1 block text-xs font-medium text-warning">Not found in the PDF</span>;
  if (percent < 80) return <span className="mt-1 block text-xs font-medium text-warning">Low confidence {percent}%</span>;
  return <span className="mt-1 block text-xs text-muted-foreground">Extracted {percent}%</span>;
}

function ConfidenceFlag({ score }: { score: number | null }) {
  if (score == null) return null;
  const low = score < 80;
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${low ? "bg-warning/20 text-foreground" : "bg-secondary text-secondary-foreground"}`}>
      {low ? `Low confidence ${score}%` : `Extraction ${score}%`}
    </span>
  );
}

function StatusBadge({ status }: { status: CoaStatus }) {
  const tone = status === "verified" ? "bg-success/15 text-success" : status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-warning/20 text-foreground";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${tone}`}>{status}</span>;
}
