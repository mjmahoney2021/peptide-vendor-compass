import { describe, expect, it } from "vitest";
import { parseVendorApplication } from "../lib/vendor-application.ts";

describe("vendor applications", () => {
  it("keeps an https shop, a WhatsApp number, and an optional code", () => {
    const parsed = parseVendorApplication({
      shopName: "NovaPep",
      website: "https://novapepcolombia.com/peptidos/bpc-157-10mg",
      whatsapp: "+57 300 111 2233",
      couponCode: "COMPARA10",
      certificateUrl: "https://novapepcolombia.com/coa.pdf",
      note: "BPC-157 10 mg",
    });
    expect(parsed).toMatchObject({
      shopName: "NovaPep",
      whatsapp: "+573001112233",
      couponCode: "COMPARA10",
      certificateUrl: "https://novapepcolombia.com/coa.pdf",
    });
  });

  it("rejects a website that is not https and a code with spaces", () => {
    expect(parseVendorApplication({ shopName: "NovaPep", website: "http://novapepcolombia.com", whatsapp: "3001112233" })).toBeNull();
    expect(parseVendorApplication({ shopName: "NovaPep", website: "https://novapepcolombia.com", whatsapp: "3001112233", couponCode: "not a code" })).toBeNull();
  });
});
