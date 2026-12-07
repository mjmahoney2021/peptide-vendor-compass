import { supabase } from "@/integrations/supabase/client";
import type { CoaStatus, CoaUpload } from "@/lib/coa";

export class CoaUnavailable extends Error {
  constructor() {
    super("Certificates of analysis aren't available yet.");
    this.name = "CoaUnavailable";
  }
}

export type PublicCoa = {
  id: string;
  labName: string;
  batchNumber: string;
  testDate: string;
  purity: number | string;
  productName: string | null;
  productSlug: string | null;
  vendorName: string | null;
  vendorSlug: string | null;
};

export type AdminCoa = PublicCoa & {
  productId: string;
  vendorId: string;
  pdfUrl: string;
  status: CoaStatus;
  rejectionNote: string | null;
  extractionConfidence: number | null;
  discoveredAt: string | null;
  sourcePage: string | null;
};

type QueryError = { message: string; code?: string };

type CoaQuery = PromiseLike<{ data: unknown[] | null; error: QueryError | null }> & {
  eq: (column: string, value: string) => CoaQuery;
  order: (column: string, options?: { ascending: boolean }) => CoaQuery;
  maybeSingle: () => PromiseLike<{ data: unknown | null; error: QueryError | null }>;
};

type CoaWrite = PromiseLike<{ error: QueryError | null }>;

type CoaClient = {
  from: (table: "coa_documents") => {
    select: (columns: string) => CoaQuery;
    insert: (row: Record<string, unknown>) => CoaWrite;
    update: (row: Record<string, unknown>) => { eq: (column: string, value: string) => CoaWrite };
    delete: () => { eq: (column: string, value: string) => CoaWrite };
  };
};

const PUBLIC_COLUMNS =
  "id, lab_name, batch_number, test_date, purity, products(name, slug), vendors(name, slug)";

const ADMIN_COLUMNS =
  "id, product_id, vendor_id, lab_name, batch_number, test_date, purity, pdf_url, verification_status, rejection_note, created_at, products(name, slug), vendors(name, slug)";

const ADMIN_COLUMNS_SCORED =
  "id, product_id, vendor_id, lab_name, batch_number, test_date, purity, pdf_url, verification_status, rejection_note, extraction_confidence, created_at, products(name, slug), vendors(name, slug)";

const ADMIN_COLUMNS_DISCOVERED =
  "id, product_id, vendor_id, lab_name, batch_number, test_date, purity, pdf_url, verification_status, rejection_note, extraction_confidence, discovered_at, source_page, created_at, products(name, slug), vendors(name, slug)";

const coa = supabase as unknown as CoaClient;

export async function listVerifiedCoas(scope: { productId: string } | { vendorId: string }): Promise<PublicCoa[]> {
  let query = coa.from("coa_documents").select(PUBLIC_COLUMNS).eq("verification_status", "verified").order("test_date", { ascending: false });
  query = "productId" in scope ? query.eq("product_id", scope.productId) : query.eq("vendor_id", scope.vendorId);
  const { data, error } = await query;
  if (error) throw errorFor(error, "load");
  return (data ?? []).map(toPublicCoa);
}

export async function verifiedPdfUrl(id: string): Promise<string | null> {
  const { data, error } = await coa
    .from("coa_documents")
    .select("pdf_url, verification_status")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    if (isUnavailable(error)) return null;
    throw new Error("Couldn't open this certificate.");
  }
  if (!data || typeof data !== "object") return null;
  const row = data as { pdf_url?: unknown; verification_status?: unknown };
  if (row.verification_status !== "verified" || typeof row.pdf_url !== "string" || !row.pdf_url.startsWith("https://")) {
    return null;
  }
  return row.pdf_url;
}

export async function listAdminCoas(): Promise<AdminCoa[]> {
  const columns = [ADMIN_COLUMNS_DISCOVERED, ADMIN_COLUMNS_SCORED, ADMIN_COLUMNS];
  let lastError: QueryError | null = null;
  for (const column of columns) {
    const result = await coa.from("coa_documents").select(column).order("created_at", { ascending: false });
    if (!result.error) return (result.data ?? []).map(toAdminCoa);
    lastError = result.error;
    if (result.error.code !== "PGRST204") break;
  }
  if (lastError) throw errorFor(lastError, "load");
  return [];
}

export async function insertCoa(row: CoaUpload, extractionConfidence: number | null = null): Promise<void> {
  const payload: Record<string, unknown> = { ...row };
  if (typeof extractionConfidence === "number") payload.extraction_confidence = Math.max(0, Math.min(100, Math.round(extractionConfidence)));
  const { error } = await coa.from("coa_documents").insert(payload);
  if (error?.code === "PGRST204" && "extraction_confidence" in payload) {
    const retry = await coa.from("coa_documents").insert(row);
    if (retry.error) throw errorFor(retry.error, "save");
    return;
  }
  if (error) throw errorFor(error, "save");
}

export async function completeCoa(id: string, value: CoaUpload): Promise<void> {
  const { error } = await coa.from("coa_documents").update({
    product_id: value.product_id,
    vendor_id: value.vendor_id,
    lab_name: value.lab_name,
    batch_number: value.batch_number,
    test_date: value.test_date,
    purity: value.purity,
    pdf_url: value.pdf_url,
  }).eq("id", id);
  if (error) throw errorFor(error, "save");
}

export async function reviewCoa(id: string, status: CoaStatus, note?: string): Promise<void> {
  const rejection = note?.trim() ?? "";
  if (status === "rejected" && !rejection) throw new Error("Add a note explaining the rejection.");
  if (rejection.length > 500) throw new Error("Keep the rejection note under 500 characters.");
  const patch: Record<string, unknown> = { verification_status: status };
  if (status === "rejected") patch.rejection_note = rejection;
  const { error } = await coa.from("coa_documents").update(patch).eq("id", id);
  if (error) throw errorFor(error, "save");
}

export async function deleteCoa(id: string): Promise<void> {
  const { error } = await coa.from("coa_documents").delete().eq("id", id);
  if (error) throw errorFor(error, "save");
}

function errorFor(error: QueryError, action: "load" | "save"): Error {
  if (error.code === "23505") return new Error("A certificate for this product, vendor, batch, and test date already exists.");
  if (error.message.toLowerCase().includes("before verifying")) return new Error("Fill in the product, lab, batch, test date, and purity before verifying.");
  if (error.code === "23514") return new Error("Check the purity, PDF link, test date, and rejection note.");
  if (isUnavailable(error)) return new CoaUnavailable();
  return new Error(action === "save" ? "Couldn't save the certificate." : "Couldn't load certificates of analysis.");
}

function isUnavailable(error: QueryError): boolean {
  const message = error.message.toLowerCase();
  return error.code === "PGRST205" || error.code === "PGRST204" || error.code === "42P01" || message.includes("coa_documents");
}

function toPublicCoa(value: unknown): PublicCoa {
  const row = record(value);
  const product = related(row.products);
  const vendor = related(row.vendors);
  return {
    id: text(row.id),
    labName: text(row.lab_name),
    batchNumber: text(row.batch_number),
    testDate: text(row.test_date),
    purity: typeof row.purity === "number" || typeof row.purity === "string" ? row.purity : "",
    productName: product?.name ?? null,
    productSlug: product?.slug ?? null,
    vendorName: vendor?.name ?? null,
    vendorSlug: vendor?.slug ?? null,
  };
}

function toAdminCoa(value: unknown): AdminCoa {
  const row = record(value);
  const status = text(row.verification_status);
  return {
    ...toPublicCoa(value),
    pdfUrl: text(row.pdf_url),
    status: status === "verified" || status === "rejected" ? status : "pending",
    rejectionNote: typeof row.rejection_note === "string" && row.rejection_note.trim() ? row.rejection_note : null,
    extractionConfidence: score(row.extraction_confidence),
    productId: text(row.product_id),
    vendorId: text(row.vendor_id),
    discoveredAt: typeof row.discovered_at === "string" ? row.discovered_at : null,
    sourcePage: typeof row.source_page === "string" ? row.source_page : null,
  };
}

function score(value: unknown): number | null {
  const amount = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isFinite(amount)) return null;
  return Math.max(0, Math.min(100, Math.round(amount)));
}

function related(value: unknown): { name: string; slug: string } | null {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object") return null;
  const recordRow = row as { name?: unknown; slug?: unknown };
  if (typeof recordRow.name !== "string" || typeof recordRow.slug !== "string") return null;
  return { name: recordRow.name, slug: recordRow.slug };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
