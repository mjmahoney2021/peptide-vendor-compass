import { todayIso } from "./coa.ts";
import { extractPdfText, type Inflate } from "./pdf-text.ts";

export type CatalogProduct = { id: string; name: string };

export type CoaFieldScores = {
  product: number;
  purity: number;
  batchNumber: number;
  labName: number;
  testDate: number;
};

export type CoaExtraction = {
  productId: string | null;
  productName: string | null;
  purity: string | null;
  batchNumber: string | null;
  labName: string | null;
  testDate: string | null;
  confidence: number;
  lowConfidence: boolean;
  fields: CoaFieldScores;
  note: string | null;
};

const KNOWN_LABS = ["Janoshik", "Chromate", "MZ Biolabs", "Freedom Diagnostics", "Colmaric Analyticals", "Vanguard Laboratory"];

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export async function extractCoaFromPdf(bytes: Uint8Array, products: CatalogProduct[], inflate?: Inflate): Promise<CoaExtraction> {
  const text = inflate ? await extractPdfText(bytes, inflate) : await extractPdfText(bytes);
  return extractCoaFields(text, products);
}

export function extractCoaFields(text: string, products: CatalogProduct[], today = todayIso()): CoaExtraction {
  const lines = text
    .replace(/\u0000/g, "")
    .split(/\n+/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
  const body = lines.join("\n");
  const labeled = labeledValues(lines);

  const product = matchProduct(body, labeled.product ?? null, products);
  const purity = matchPurity(body, labeled.purity ?? null);
  const batchNumber = matchBatch(body, labeled.batch ?? null);
  const labName = matchLab(body, labeled.lab ?? null);
  const testDate = matchDate(body, labeled.date ?? null, today);
  const fields = {
    product: product.score,
    purity: purity.score,
    batchNumber: batchNumber.score,
    labName: labName.score,
    testDate: testDate.score,
  };
  const confidence = Math.round(((fields.product + fields.purity + fields.batchNumber + fields.labName + fields.testDate) / 5) * 100);
  const lowConfidence = confidence < 80 || Object.values(fields).some((score) => score < 0.5);
  let note: string | null = null;
  if (body.length < 8) note = "Couldn't read text from this PDF. It may be a scanned image.";
  else if (product.name && !product.id) note = `PDF names "${product.name}". Choose the matching product.`;
  else if (lowConfidence) note = "Check the filled fields before saving.";

  return {
    productId: product.id,
    productName: product.name,
    purity: purity.value,
    batchNumber: batchNumber.value,
    labName: labName.value,
    testDate: testDate.value,
    confidence,
    lowConfidence,
    fields,
    note,
  };
}

function labeledValues(lines: string[]): Partial<Record<"product" | "purity" | "batch" | "lab" | "date", string>> {
  const values: Partial<Record<"product" | "purity" | "batch" | "lab" | "date", string>> = {};
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const inline = /^(product|compound|substance|sample|peptide|analyte|identity|purity|assay|batch(?:\s*(?:no|number))?|lot(?:\s*(?:no|number))?|laboratory|testing lab|lab|test(?:ed)? date|analysis date|date of analysis|report date|date)\s*[:\-]\s*(.+)$/i.exec(line);
    if (inline?.[1] && inline[2]) {
      const key = labelKey(inline[1]);
      if (key && values[key] == null) values[key] = inline[2].trim();
      continue;
    }
    const labelOnly = /^(product|compound|substance|sample|peptide|analyte|identity|purity|assay|batch(?:\s*(?:no|number))?|lot(?:\s*(?:no|number))?|laboratory|testing lab|lab|test(?:ed)? date|analysis date|date of analysis|report date|date)\s*:?\s*$/i.exec(line);
    const next = lines[index + 1];
    if (labelOnly?.[1] && next) {
      const key = labelKey(labelOnly[1]);
      if (key && values[key] == null) values[key] = next.trim();
    }
  }
  return values;
}

function labelKey(label: string): "product" | "purity" | "batch" | "lab" | "date" | null {
  const value = label.toLowerCase();
  if (/product|compound|substance|sample|peptide|analyte|identity/.test(value)) return "product";
  if (/purity|assay/.test(value)) return "purity";
  if (/batch|lot/.test(value)) return "batch";
  if (/lab/.test(value)) return "lab";
  if (/date/.test(value)) return "date";
  return null;
}

function matchProduct(body: string, labeled: string | null, products: CatalogProduct[]): { id: string | null; name: string | null; score: number } {
  const fromLabel = labeled ? clean(labeled, 80) : null;
  const labeledMatch = fromLabel ? findProduct(fromLabel, products) : null;
  if (labeledMatch) return { id: labeledMatch.id, name: labeledMatch.name, score: 0.96 };
  const inText = findProduct(body, products);
  if (inText) return { id: inText.id, name: inText.name, score: fromLabel ? 0.7 : 0.74 };
  if (fromLabel) return { id: null, name: fromLabel, score: 0.4 };
  return { id: null, name: null, score: 0 };
}

function findProduct(haystack: string, products: CatalogProduct[]): CatalogProduct | null {
  const compact = normalize(haystack);
  const ranked = products
    .map((product) => ({ product, key: normalize(product.name) }))
    .filter((item) => item.key.length >= 3 && compact.includes(item.key))
    .sort((a, b) => b.key.length - a.key.length);
  return ranked[0]?.product ?? null;
}

function matchPurity(body: string, labeled: string | null): { value: string | null; score: number } {
  const labeledValue = labeled ? purityNumber(labeled) : null;
  if (labeledValue != null) return { value: purityString(labeledValue), score: 0.96 };
  const matches = [...body.matchAll(/(\d{1,3}(?:\.\d{1,2})?)\s*%/g)];
  const nearLabel = matches.find((match) => /purity|assay/i.test(body.slice(Math.max(0, (match.index ?? 0) - 24), (match.index ?? 0) + match[0].length + 16)));
  const candidate = purityNumber(nearLabel?.[1] ?? "") ?? matches.map((match) => purityNumber(match[1] ?? "")).find((value) => value != null && value >= 90);
  if (candidate == null) return { value: null, score: 0 };
  return { value: purityString(candidate), score: nearLabel ? 0.9 : 0.62 };
}

function matchBatch(body: string, labeled: string | null): { value: string | null; score: number } {
  const fromLabel = labeled ? batchToken(labeled) : null;
  if (fromLabel) return { value: fromLabel, score: 0.94 };
  const match = /(?:batch|lot)(?:\s*(?:no\.?|number|id|#))?\s*[:\-#]?\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]{2,40})/i.exec(body);
  const token = match?.[1] ? batchToken(match[1]) : null;
  if (!token) return { value: null, score: 0 };
  return { value: token, score: 0.84 };
}

function matchLab(body: string, labeled: string | null): { value: string | null; score: number } {
  const fromLabel = labeled ? clean(labeled, 120) : null;
  if (fromLabel && !/^(name|report|results?)$/i.test(fromLabel)) return { value: fromLabel, score: 0.93 };
  const known = KNOWN_LABS.find((lab) => body.toLowerCase().includes(lab.toLowerCase()));
  if (known) return { value: known, score: 0.8 };
  return { value: null, score: 0 };
}

function matchDate(body: string, labeled: string | null, today: string): { value: string | null; score: number } {
  const fromLabel = labeled ? parseDate(labeled, today) : null;
  if (fromLabel) return fromLabel;
  const iso = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(body);
  if (iso?.[1] && iso[2] && iso[3]) {
    const value = isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (value && value <= today) return { value, score: 0.7 };
  }
  const monthName = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(20\d{2})\b/.exec(body) ?? /\b(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(20\d{2})\b/.exec(body);
  if (monthName) {
    const parsed = parseDate(monthName[0], today);
    if (parsed) return { value: parsed.value, score: 0.72 };
  }
  return { value: null, score: 0 };
}

function parseDate(value: string, today: string): { value: string; score: number } | null {
  const iso = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(value);
  if (iso?.[1] && iso[2] && iso[3]) {
    const date = isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (date && date <= today) return { value: date, score: 0.96 };
  }
  const monthFirst = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(20\d{2})\b/.exec(value);
  if (monthFirst?.[1] && monthFirst[2] && monthFirst[3]) {
    const month = MONTHS[monthFirst[1].toLowerCase()];
    const date = month ? isoDate(Number(monthFirst[3]), month, Number(monthFirst[2])) : null;
    if (date && date <= today) return { value: date, score: 0.94 };
  }
  const dayFirst = /\b(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(20\d{2})\b/.exec(value);
  if (dayFirst?.[1] && dayFirst[2] && dayFirst[3]) {
    const month = MONTHS[dayFirst[2].toLowerCase()];
    const date = month ? isoDate(Number(dayFirst[3]), month, Number(dayFirst[1])) : null;
    if (date && date <= today) return { value: date, score: 0.94 };
  }
  const numeric = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](20\d{2})\b/.exec(value);
  if (numeric?.[1] && numeric[2] && numeric[3]) {
    const year = Number(numeric[3]);
    const first = Number(numeric[1]);
    const second = Number(numeric[2]);
    const monthDay = isoDate(year, first, second);
    const dayMonth = isoDate(year, second, first);
    const monthDayOk = monthDay != null && monthDay <= today;
    const dayMonthOk = dayMonth != null && dayMonth <= today;
    if (first > 12 && dayMonthOk && dayMonth) return { value: dayMonth, score: 0.9 };
    if (second > 12 && monthDayOk && monthDay) return { value: monthDay, score: 0.9 };
    if (monthDayOk && monthDay && dayMonthOk && dayMonth && monthDay !== dayMonth) return { value: monthDay, score: 0.55 };
    if (monthDayOk && monthDay) return { value: monthDay, score: 0.9 };
    if (dayMonthOk && dayMonth) return { value: dayMonth, score: 0.9 };
  }
  return null;
}

function purityNumber(value: string): number | null {
  const match = /(\d{1,3}(?:\.\d{1,2})?)/.exec(value);
  if (!match?.[1]) return null;
  const amount = Math.round(Number(match[1]) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 50 || amount > 100) return null;
  return amount;
}

function purityString(amount: number): string {
  return amount.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}

function batchToken(value: string): string | null {
  const token = value.trim().split(/\s+/)[0]?.replace(/[.,;:]+$/, "") ?? "";
  if (!/^[A-Za-z0-9][A-Za-z0-9\-\/\.]{2,40}$/.test(token)) return null;
  if (/^(no|number|id|code|n\/a|na|none|batch|lot)$/i.test(token)) return null;
  return token;
}

function clean(value: string, max: number): string {
  return value.replace(/\s+/g, " ").replace(/[|].*$/, "").trim().slice(0, max);
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return null;
  const monthText = String(month).padStart(2, "0");
  const dayText = String(day).padStart(2, "0");
  return `${year}-${monthText}-${dayText}`;
}
