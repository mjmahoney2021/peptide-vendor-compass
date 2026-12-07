import { describe, expect, it } from "vitest";
import { coaReadyToVerify } from "../lib/coa.ts";
import { discoverCoaTargets, isPublicHttpsUrl, mentionsCoa } from "../lib/coa-discover.ts";

const page = `
<title>Northpeak catalog</title>
<a href="/lab-reports">Lab Reports</a>
<a href="https://labs.example.net/bpc-157.pdf">Certificate of Analysis</a>
<a href="https://cdn.example.net/other.pdf">Download</a>
<p>Purity Report</p>
<a href="https://cdn.example.net/ghk.pdf">View</a>
<a href="https://evil.example/secret.pdf">COA</a>
<a href="http://northpeak.example/coa.pdf">COA</a>
<a href="https://127.0.0.1/coa.pdf">Certificate of Analysis</a>
`;

describe("COA link discovery", () => {
  it("finds the four report names and keeps PDFs that are linked from the vendor page", () => {
    expect(mentionsCoa("Certificate of Analysis")).toBe(true);
    expect(mentionsCoa("Lab Report")).toBe(true);
    expect(mentionsCoa("Purity Reports")).toBe(true);
    expect(mentionsCoa("COA")).toBe(true);
    const found = discoverCoaTargets(page, "https://northpeak.example/products", "northpeak.example");
    expect(found.pages).toEqual(["https://northpeak.example/lab-reports"]);
    expect(found.pdfs).toEqual([
      "https://labs.example.net/bpc-157.pdf",
      "https://cdn.example.net/ghk.pdf",
      "https://evil.example/secret.pdf",
    ]);
  });

  it("downloads every PDF on a page that is itself a certificate page", () => {
    const report = `<title>Purity Report</title><a href="https://cdn.example.net/batch.pdf">Download</a>`;
    const found = discoverCoaTargets(report, "https://northpeak.example/lab-reports", "northpeak.example");
    expect(found.pdfs).toEqual(["https://cdn.example.net/batch.pdf"]);
  });

  it("rejects private and non-https targets", () => {
    expect(isPublicHttpsUrl("https://127.0.0.1/coa.pdf")).toBe(false);
    expect(isPublicHttpsUrl("https://10.0.0.5/coa.pdf")).toBe(false);
    expect(isPublicHttpsUrl("http://labs.example/coa.pdf")).toBe(false);
    expect(isPublicHttpsUrl("https://labs.example/coa.pdf")).toBe(true);
  });
});

describe("review queue", () => {
  it("requires a product, lab, batch, date, and purity before verification", () => {
    const ready = { productId: "20000000-0000-0000-0000-000000000001", labName: "Janoshik", batchNumber: "JP-1", testDate: "2026-11-02", purity: 99.2, pdfUrl: "https://labs.example/coa.pdf" };
    expect(coaReadyToVerify(ready)).toBe(true);
    expect(coaReadyToVerify({ ...ready, productId: "" })).toBe(false);
    expect(coaReadyToVerify({ ...ready, purity: "" })).toBe(false);
    expect(coaReadyToVerify({ ...ready, labName: "  " })).toBe(false);
  });
});
