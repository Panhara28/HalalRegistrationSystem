import { beforeEach, describe, expect, it } from "vitest";
import { APP_STATUS } from "../../src/utils/constants";
import { buildHalalCertificatePdf } from "../../src/documents/halal-certificate.document";
import { amendmentAnnexFromRequest } from "../../src/documents/halal-certificate.from-request";
import {
  annexAmendments,
  combinedBusinessData,
  latestAnnexAmendment,
  resolveCertificate,
} from "../../src/utils/halal-cert";
import { useDatabase } from "../helpers/db";
import { createApplicant, createRequest, seedDefaultRoles } from "../helpers/factories";

useDatabase();

const rice = { code: "02", name_en: "Rice", name_kh: "ស្រូវ" };
const data = (...names: string[]) =>
  JSON.stringify([
    {
      type: "Foods",
      products: names.map((name) => ({ name, name_en: name, food_category: rice })),
    },
  ]);
const names = (json: string) =>
  JSON.parse(json).flatMap((e: { products: { name: string }[] }) => e.products.map((p) => p.name));

const amendment = (added: string[]) => ({
  request_type: "AMEND_APPLICATION",
  outcome: "APPROVED",
  reference: { amend_section: "F", tb_business_data: data(...added) },
  annex_products: added.map((name) => ({ category: "Foods", name })),
  at: new Date(),
});
const renewal = {
  request_type: "RENEW_HALAL_CERT",
  outcome: "APPROVED",
  reference: {},
  at: new Date(),
};

describe("renewal: one combined annex", () => {
  beforeEach(async () => {
    await seedDefaultRoles();
  });

  it("puts the products earlier amendments added into the renewal's single list", async () => {
    const applicant = await createApplicant();
    const certificate = await createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.APPROVED,
      reference: { tb_business_data: data("Milk") },
      change_history: [amendment(["Yogurt"]), amendment(["Cheese", "Milk"])],
    });
    const resolved = await resolveCertificate(applicant.applicant._id, certificate.single_id);
    expect(names(String(resolved!.reference.tb_business_data))).toEqual([
      "Milk",
      "Yogurt",
      "Cheese",
    ]);
    // The product list used for amendments stays the certificate's own.
    expect(resolved!.products.map((p) => p.name)).toEqual(["Milk"]);
  });

  it("has no Annex 2 once a renewal came after the amendment", () => {
    expect(latestAnnexAmendment([amendment(["Yogurt"])])).toBeDefined();
    expect(latestAnnexAmendment([amendment(["Yogurt"]), renewal as never])).toBeUndefined();
    expect(latestAnnexAmendment([renewal as never, amendment(["Cheese"])])?.annex_products).toEqual(
      [{ category: "Foods", name: "Cheese" }],
    );
  });

  it("only folds in amendments made since the last renewal", () => {
    const merged = combinedBusinessData({
      reference: { tb_business_data: data("Milk", "Yogurt") },
      change_history: [amendment(["Yogurt"]), renewal, amendment(["Cheese"])],
    });
    expect(names(merged)).toEqual(["Milk", "Yogurt", "Cheese"]);
  });

  it("gives each amendment its own annex, numbered from 2, until a renewal", async () => {
    const history = [amendment(["Yogurt"]), amendment(["Cheese"])];
    const list = annexAmendments(history);
    expect(list.map((h) => h.annex_products?.[0]?.name)).toEqual(["Yogurt", "Cheese"]);
    expect(annexAmendments([...history, renewal as never])).toEqual([]);
    expect(annexAmendments([amendment(["Old"]), renewal as never, amendment(["New"])]).length).toBe(
      1,
    );

    const applicant = await createApplicant();
    const certificate = await createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.APPROVED,
      reference: { tb_business_data: data("Milk") },
      change_history: history,
    });
    const annexes = list.map((h, i) =>
      amendmentAnnexFromRequest(certificate, h.annex_products ?? [], null, h.reference, i + 2),
    );
    expect(annexes.map((a) => a.annexNo)).toEqual([2, 3]);
    expect(annexes.map((a) => a.products.map((p) => p.nameEn))).toEqual([["Yogurt"], ["Cheese"]]);
    // Both annexes render into one PDF.
    const pdf = await buildHalalCertificatePdf(annexes[0]!, undefined, annexes.slice(1));
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    const single = await buildHalalCertificatePdf(annexes[0]!);
    expect(pdf.length).toBeGreaterThan(single.length);
  });
});
