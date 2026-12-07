export const COA_STATUSES = ["pending", "verified", "rejected"] as const;

export type CoaStatus = (typeof COA_STATUSES)[number];

export type CoaUploadInput = {
  productId: string;
  vendorId: string;
  labName: string;
  batchNumber: string;
  testDate: string;
  purity: string;
  pdfUrl: string;
};

export type CoaUpload = {
  product_id: string;
  vendor_id: string;
  lab_name: string;
  batch_number: string;
  test_date: string;
  purity: number;
  pdf_url: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function coaDownloadPath(id: string): string {
  return `/api/public/coa/${id}`;
}

export function parseCoaUpload(input: CoaUploadInput, today = todayIso()): { ok: true; value: CoaUpload } | { ok: false; error: string } {
  if (!UUID_PATTERN.test(input.productId)) return { ok: false, error: "Choose a product." };
  if (!UUID_PATTERN.test(input.vendorId)) return { ok: false, error: "Choose a vendor." };

  const labName = input.labName.trim();
  if (!labName || labName.length > 120) return { ok: false, error: "Enter a lab name up to 120 characters." };

  const batchNumber = input.batchNumber.trim();
  if (!batchNumber || batchNumber.length > 80) return { ok: false, error: "Enter a batch number up to 80 characters." };

  if (!DATE_PATTERN.test(input.testDate) || !isRealDate(input.testDate)) {
    return { ok: false, error: "Enter a valid test date." };
  }
  if (input.testDate > today) return { ok: false, error: "Test date cannot be in the future." };

  if (!/^\d+(\.\d{1,2})?$/.test(input.purity.trim())) {
    return { ok: false, error: "Enter purity from 0 to 100, with up to two decimal places." };
  }
  const purity = Math.round(Number(input.purity) * 100) / 100;
  if (purity < 0 || purity > 100) return { ok: false, error: "Enter purity from 0 to 100, with up to two decimal places." };

  const pdfUrl = input.pdfUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(pdfUrl);
  } catch {
    return { ok: false, error: "Enter an https link to the PDF." };
  }
  if (parsed.protocol !== "https:" || pdfUrl.length > 2000) {
    return { ok: false, error: "Enter an https link to the PDF." };
  }

  return {
    ok: true,
    value: {
      product_id: input.productId,
      vendor_id: input.vendorId,
      lab_name: labName,
      batch_number: batchNumber,
      test_date: input.testDate,
      purity,
      pdf_url: pdfUrl,
    },
  };
}

export function formatPurity(value: number | string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return `${amount.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1")}%`;
}

export function formatTestDate(iso: string): string {
  const match = DATE_PATTERN.exec(iso);
  if (!match) return iso;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return iso;
  return `${month} ${Number(match[3])}, ${match[1]}`;
}

export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function coaReadyToVerify(row: { productId: string; labName: string; batchNumber: string; testDate: string; purity: string | number; pdfUrl: string }): boolean {
  if (!row.productId || !row.labName.trim() || !row.batchNumber.trim() || !row.testDate || !row.pdfUrl.startsWith("https://")) return false;
  if (typeof row.purity === "string" && !row.purity.trim()) return false;
  const purity = typeof row.purity === "number" ? row.purity : Number(row.purity);
  return Number.isFinite(purity) && purity >= 0 && purity <= 100;
}

function isRealDate(iso: string): boolean {
  const match = DATE_PATTERN.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}
