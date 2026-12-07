import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { extractCoaFields, extractCoaFromPdf } from "@/lib/coa-extract";
import { extractPdfText } from "@/lib/pdf-text";

const products = [
  { id: "20000000-0000-0000-0000-000000000001", name: "BPC-157" },
  { id: "20000000-0000-0000-0000-000000000006", name: "GHK-Cu" },
];

describe("extractCoaFields", () => {
  it("fills labeled certificate fields and scores a clear PDF highly", () => {
    const result = extractCoaFields(
      ["Laboratory: Janoshik Analytical", "Product: BPC-157", "Batch number: JP-24091", "Purity: 99.36%", "Test date: 2026-11-02"].join("\n"),
      products,
      "2026-12-07",
    );

    expect(result.productId).toBe(products[0]?.id);
    expect(result.purity).toBe("99.36");
    expect(result.batchNumber).toBe("JP-24091");
    expect(result.labName).toBe("Janoshik Analytical");
    expect(result.testDate).toBe("2026-11-02");
    expect(result.confidence).toBeGreaterThanOrEqual(90);
    expect(result.lowConfidence).toBe(false);
  });

  it("flags a partial read", () => {
    const result = extractCoaFields("Purity: 98%", products, "2026-12-07");

    expect(result.purity).toBe("98");
    expect(result.batchNumber).toBeNull();
    expect(result.lowConfidence).toBe(true);
    expect(result.confidence).toBeLessThan(80);
  });
});

describe("extractPdfText", () => {
  it("reads text operators from an uncompressed PDF", async () => {
    const text = await extractPdfText(pdfBytes("BT (Product: BPC-157) Tj (Purity: 99.10%) Tj ET"));
    expect(text).toContain("Product: BPC-157");
    expect(text).toContain("Purity: 99.10%");
  });

  it("reads a FlateDecode stream and fills the form fields", async () => {
    const source = "BT (Laboratory: Janoshik) Tj (Product: GHK-Cu) Tj (Lot: CU-77) Tj (Assay: 99.8%) Tj (Date: 2026-10-01) Tj ET";
    const compressed = deflateSync(Buffer.from(source));
    const result = await extractCoaFromPdf(pdfBytes(compressed, true), products, async (data) => deflateInflate(data));

    expect(result.productId).toBe(products[1]?.id);
    expect(result.purity).toBe("99.8");
    expect(result.batchNumber).toBe("CU-77");
    expect(result.labName).toBe("Janoshik");
    expect(result.testDate).toBe("2026-10-01");
  });
});

function pdfBytes(content: Uint8Array | string, flate = false): Uint8Array {
  const payload = typeof content === "string" ? Buffer.from(content) : Buffer.from(content);
  const filter = flate ? " /Filter /FlateDecode" : "";
  const object = `1 0 obj\n<< /Length ${payload.length}${filter} >>\nstream\n`;
  const header = Buffer.from(`%PDF-1.4\n${object}`);
  const footer = Buffer.from("\nendstream\nendobj\n%%EOF\n");
  return Uint8Array.from(Buffer.concat([header, payload, footer]));
}

async function deflateInflate(data: Uint8Array): Promise<Uint8Array> {
  const { inflateSync } = await import("node:zlib");
  return inflateSync(data);
}
