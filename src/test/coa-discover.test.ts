import { describe, expect, it } from "vitest";
import { coaReadyToVerify } from "../lib/coa.ts";
import { discoverCoaTargets, isPublicHttpsUrl, mentionsCoa, productCertificateLink } from "../lib/coa-discover.ts";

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

describe("product certificate links", () => {
  it("uses the lab check on the product page instead of the how-to article", () => {
    const page = `
      <h1>BPC 157 en Colombia</h1>
      <a href="/coa">COA</a>
      <a href="/articulos/certificado-de-analisis-como-se-lee">Cómo leer un certificado de análisis</a>
      <a href="https://verify.janoshik.com/tests/216614_F9NSFTCYIEPX">Verificar en el laboratorio</a>
    `;
    expect(productCertificateLink(page, "https://peptidoscolombia.com/producto/bpc-157", "peptidoscolombia.com", "BPC-157 10mg")).toBe(
      "https://verify.janoshik.com/tests/216614_F9NSFTCYIEPX",
    );
  });

  it("picks the Janoshik report that names this product when the page lists several", () => {
    const page = `
      <a href="https://verify.janoshik.com/tests/196444-retatrutide">Retatrutida 10 mg Informe</a>
      <a href="https://verify.janoshik.com/tests/168855-bpc">BPC-157 10mg Informe</a>
    `;
    expect(productCertificateLink(page, "https://novapepcolombia.com/", "novapepcolombia.com", "Retatrutide 10mg")).toBe(
      "https://verify.janoshik.com/tests/196444-retatrutide",
    );
  });

  it("does not treat a product photo as a certificate", () => {
    const page = `<a href="/assets/np-ret-1.webp">Retatrutida</a><a href="https://verify.janoshik.com/tests/196444">Retatrutida 10 mg Informe</a>`;
    expect(productCertificateLink(page, "https://novapepcolombia.com/peptidos/retatrutida", "novapepcolombia.com", "Retatrutide 20mg")).toBeNull();
  });

  it("does not attach a 10 mg report to the 20 mg vial on the same page", () => {
    const page = `<a href="https://verify.janoshik.com/tests/196444-retatrutide">Retatrutida 10 mg Informe</a>`;
    expect(productCertificateLink(page, "https://novapepcolombia.com/peptidos/retatrutida", "novapepcolombia.com", "Retatrutide 20mg")).toBeNull();
  });

  it("keeps a shop certificate index when that is the only certificate link", () => {
    const page = `<h1>Tesamorelin 10 mg</h1><a href="/coa/">COA</a><a href="/coa/">Consultar COA</a>`;
    expect(productCertificateLink(page, "https://biopeptideslab.co/catalogo/tesamorelin-10-mg/", "biopeptideslab.co", "Tesamorelin 10mg")).toBe(
      "https://biopeptideslab.co/coa",
    );
  });

  it("ignores a lab-supply category and a how-to guide", () => {
    const page = `
      <a href="https://bellabio.co/product-category/suministros-de-laboratorio/">Suministros de laboratorio</a>
      <a href="/research-library/how-to-read-a-coa">How to Read a Certificate of Analysis</a>
    `;
    expect(productCertificateLink(page, "https://bellabio.co/producto/bpc", "bellabio.co", "BPC-157")).toBeNull();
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
