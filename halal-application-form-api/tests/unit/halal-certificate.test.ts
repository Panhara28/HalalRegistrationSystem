import { describe, expect, it } from "vitest";
import {
  buildHalalCertificatePdf,
  buildHalalCertificatePngs,
} from "../../src/documents/halal-certificate.document";
import { certificateFromRequest } from "../../src/documents/halal-certificate.from-request";

const requestWithProducts = (count: number) => ({
  name_kh: "ក្រុមហ៊ុន តេស្ត",
  name_en: "Test Co., Ltd.",
  reference: {
    tb_business_type: "Slaughterhouse",
    tb_business_data: JSON.stringify([
      {
        type: "Meat",
        products: Array.from({ length: count }, (_, i) => ({
          name: `Product ${i + 1}`,
          name_kh: `ផលិតផល ${i + 1}`,
          name_en: `Product ${i + 1}`,
          brand: "Brand",
        })),
      },
    ]),
  },
  product_register_nos: [{ category: "Meat", name: "Product 1", register_no: "CHCS 001" }],
});

describe("certificateFromRequest", () => {
  it("fills the certificate from the request, not sample data", () => {
    const c = certificateFromRequest(requestWithProducts(1));

    expect(c.company.nameKhmer).toBe("ក្រុមហ៊ុន តេស្ត");
    expect(c.company.nameEn).toBe("TEST CO., LTD.");
    expect(c.company.productTypeEn).toBe("Slaughterhouse");
    expect(c.products[0]).toMatchObject({
      no: 1,
      brand: "Brand",
      nameEn: "Product 1",
      registerNo: "CHCS 001",
    });
  });

  it("leaves the dates blank until the Cabinet has approved", () => {
    const c = certificateFromRequest(requestWithProducts(1), null);

    expect(c.issuingDate).toBeUndefined();
    expect(c.expiringDate).toBeUndefined();
  });

  it("dates the certificate from the Cabinet's approval, with the type's validity", () => {
    const c = certificateFromRequest(requestWithProducts(1), new Date("2026-09-02T03:00:00.000Z"));

    expect(c.issuingDate).toEqual({ day: "02", month: "09", year: "2026" });
    expect(c.expiringDate).toEqual({ day: "02", month: "09", year: "2027" });
  });
});

describe("buildHalalCertificatePdf", () => {
  it("renders a PDF on the letterhead", async () => {
    const pdf = await buildHalalCertificatePdf(certificateFromRequest(requestWithProducts(2)));

    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("carries a long product list onto further pages", async () => {
    const short = await buildHalalCertificatePngs(
      certificateFromRequest(requestWithProducts(2)),
      1,
    );
    const long = await buildHalalCertificatePngs(
      certificateFromRequest(requestWithProducts(40)),
      1,
    );

    expect(short).toHaveLength(2);
    expect(long.length).toBeGreaterThan(2);
  });
});
