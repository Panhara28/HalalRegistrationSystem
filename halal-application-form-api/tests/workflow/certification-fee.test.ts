import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import RequestModel from "../../src/models/request.model";
import { useDatabase } from "../helpers/db";
import { bearer, createApplicant, seedDefaultRoles } from "../helpers/factories";

useDatabase();

// The new application's fee is saved on its own field when it is paid, so later
// payments on the record (Re-Audit, amendment) can't change what renewals and
// amendments are priced from.
const address = JSON.stringify({
  province: { code: "01" },
  district: { code: "0102" },
  commune: { code: "010201" },
  village: { code: "01020101" },
  street: "A",
  house_no: "1",
});

describe("certification fee", () => {
  let applicant: Awaited<ReturnType<typeof createApplicant>>;

  beforeEach(async () => {
    await seedDefaultRoles();
    applicant = await createApplicant();
  });

  it("saves the fee when a new application is submitted, and holds it until paid", async () => {
    const draft = await request(app)
      .post("/v1/requests/draft")
      .set(bearer(applicant.token))
      .send({
        request_type: "NEW_HALAL_CERT",
        name_en: "Co",
        name_kh: "Co",
        reference: {
          applicant_type: "LEGAL_ENTITY",
          ci_company_name_latin: "Co",
          ad_address: address,
          ci_address: address,
          proInfo_address: address,
          packInfo_address: address,
          si_address: address,
          tb_business_data: JSON.stringify([
            { type: "Foods", products: [{ name: "Milk", brand: "Test Brand", name_en: "Milk" }] },
          ]),
          doc_checklist_data: JSON.stringify({ checked: [1], filesByItem: {} }),
          decl_accepted: "true",
        },
      });
    expect(draft.body.status).toBe(1);
    expect(draft.body.data.company_size ?? null).toBeNull();
    const resaved = await request(app)
      .post("/v1/requests/draft")
      .set(bearer(applicant.token))
      .send({ _id: draft.body.data._id, company_size: "MEDIUM_BUSINESS" });
    expect(resaved.body.data.company_size).toBe("MEDIUM_BUSINESS");
    const id = draft.body.data._id;

    const submitted = await request(app)
      .post(`/v1/requests/${id}/submit`)
      .set(bearer(applicant.token))
      .send({ company_size: "MEDIUM_BUSINESS" });
    expect(submitted.body.status).toBe(1);

    const saved = (await RequestModel.findById(id).lean())!;
    // Even with no bank set up, submitting never counts as paying.
    expect(saved.status).toBe("AWAITING_PAYMENT");
    expect(saved.payment_status).toBe("UNPAID");
    // The size fee plus the 60,000 request service fee, which isn't saved
    // as part of the certificate's fee.
    expect(saved.payment_amount).toBe(1560000);
    expect(saved.certification_fee_khr).toBe(1500000);
  });

  it("no longer offers Micro Enterprise to a new application", async () => {
    const draft = await request(app)
      .post("/v1/requests/draft")
      .set(bearer(applicant.token))
      .send({ request_type: "NEW_HALAL_CERT", name_en: "Co", name_kh: "Co", reference: {} });
    const id = draft.body.data._id;

    const submitted = await request(app)
      .post(`/v1/requests/${id}/submit`)
      .set(bearer(applicant.token))
      .send({ company_size: "MICRO_BUSINESS" });

    expect(submitted.body.status).toBe(-1);
    expect((await RequestModel.findById(id).lean())!.status).toBe("DRAFT");
  });
});
