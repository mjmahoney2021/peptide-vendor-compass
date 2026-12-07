import { describe, expect, it } from "vitest";
import { formatPurity, formatTestDate, parseCoaUpload } from "@/lib/coa";

const valid = {
  productId: "20000000-0000-0000-0000-000000000001",
  vendorId: "10000000-0000-0000-0000-000000000001",
  labName: " Northpeak Analytical ",
  batchNumber: "LOT-42",
  testDate: "2026-11-02",
  purity: "99.2",
  pdfUrl: "https://example.com/coa/lot-42.pdf",
};

describe("parseCoaUpload", () => {
  it("accepts a complete certificate and trims the text fields", () => {
    const result = parseCoaUpload(valid, "2026-12-07");
    expect(result).toEqual({
      ok: true,
      value: {
        product_id: valid.productId,
        vendor_id: valid.vendorId,
        lab_name: "Northpeak Analytical",
        batch_number: "LOT-42",
        test_date: "2026-11-02",
        purity: 99.2,
        pdf_url: valid.pdfUrl,
      },
    });
  });

  it("rejects a future date, a non-https file, and purity above 100", () => {
    expect(parseCoaUpload({ ...valid, testDate: "2026-12-08" }, "2026-12-07").ok).toBe(false);
    expect(parseCoaUpload({ ...valid, pdfUrl: "http://example.com/coa.pdf" }, "2026-12-07").ok).toBe(false);
    expect(parseCoaUpload({ ...valid, purity: "100.01" }, "2026-12-07").ok).toBe(false);
  });
});

describe("COA display", () => {
  it("formats purity and the test date without shifting the calendar day", () => {
    expect(formatPurity("99.20")).toBe("99.2%");
    expect(formatPurity(100)).toBe("100%");
    expect(formatTestDate("2026-11-02")).toBe("Nov 2, 2026");
  });
});
