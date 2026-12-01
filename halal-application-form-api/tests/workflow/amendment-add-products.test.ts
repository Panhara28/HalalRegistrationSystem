import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import { amendmentAnnexFromRequest } from "../../src/documents/halal-certificate.from-request";
import FileModel from "../../src/models/file.model";
import RequestModel from "../../src/models/request.model";
import { APP_STATUS, CERT_APPROVAL_STATUS, ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import {
  bearer,
  createApplicant,
  createDepartment,
  createRequest,
  createUser,
  seedDefaultRoles,
} from "../helpers/factories";

useDatabase();

// A section 6 (Type of Business) amendment lists only the NEW products to add;
// approving adds them to the certificate's own list.
const dairy = { code: "01", name_en: "Dairy products", name_kh: "ទឹកដោះគោ" };
const amendmentDocs = JSON.stringify({
  checked: [6, 7, 9, 10, 11],
  filesByItem: Object.fromEntries(
    [6, 7, 9, 10, 11].map((no) => [String(no), [{ _id: "f", name: "doc.pdf" }]]),
  ),
});
const certificateReference = {
  applicant_type: "LEGAL_ENTITY",
  tb_business_type: "Foods",
  tb_business_data: JSON.stringify([
    { type: "Foods", products: [{ name: "Milk", brand: "Test Brand", name_en: "Milk", food_category: dairy }] },
  ]),
};

describe("section 6 amendment: add new products only", () => {
  let applicant: Awaited<ReturnType<typeof createApplicant>>;
  let admin: Awaited<ReturnType<typeof createUser>>;
  let expert: Awaited<ReturnType<typeof createUser>>;
  let certificate: Awaited<ReturnType<typeof createRequest>>;

  beforeEach(async () => {
    await seedDefaultRoles();
    applicant = await createApplicant();
    admin = await createUser(ROLES.ADMIN, (await createDepartment())._id);
    expert = await createUser(ROLES.HALAL_EXPERT);
    certificate = await createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.APPROVED,
      reference: certificateReference,
      company_size: "SMALL_BUSINESS",
      // A Re-Audit overwrote the record's payment with its own fee (250,000).
      payment_amount: 250000,
      certificate_approval: { status: CERT_APPROVAL_STATUS.APPROVED, submitted_at: new Date() },
    });
  });

  const startAmendment = (newProducts: unknown[]) =>
    request(app)
      .post("/v1/requests/draft")
      .set(bearer(applicant.token))
      .send({
        request_type: "AMEND_APPLICATION",
        name_en: "Co",
        name_kh: "Co",
        reference: {
          certificate_no: certificate.single_id,
          amend_section: "F",
          applicant_type: "LEGAL_ENTITY",
          tb_business_type: "Foods",
          tb_business_data: JSON.stringify([{ type: "Foods", products: newProducts }]),
          doc_checklist_data: amendmentDocs,
          decl_accepted: "true",
        },
      });
  const submit = () =>
    request(app).post(`/v1/requests/${certificate._id}/submit`).set(bearer(applicant.token));
  const act = (token: string, action: string, body: Record<string, unknown>) =>
    request(app)
      .post(`/v1/admin/request-tracking/${action}`)
      .set(bearer(token))
      .send({ ref_id: certificate._id, ...body });
  const reload = async () => (await RequestModel.findById(certificate._id).lean())!;

  it("refuses an amendment with no new product", async () => {
    expect((await startAmendment([])).body.status).toBe(1);
    expect((await submit()).body.status).toBe(-1);
  });

  it("refuses a product that is already on the certificate", async () => {
    expect((await startAmendment([{ name: "Milk", brand: "Test Brand", name_en: "Milk" }])).body.status).toBe(1);
    expect((await submit()).body.status).toBe(-1);
  });

  it("prices the amendment from the saved certification fee, not the last payment", async () => {
    // The new application cost 600,000; a Re-Audit later overwrote payment_amount.
    await RequestModel.updateOne(
      { _id: certificate._id },
      { $set: { certification_fee_khr: 600000, payment_amount: 250000 } },
    );
    expect(
      (await startAmendment([{ name: "Yogurt", brand: "Test Brand", name_en: "Yogurt", food_category: dairy }])).body
        .status,
    ).toBe(1);
    expect((await submit()).body.status).toBe(1);
    expect((await reload()).payment_amount).toBe(300000);
  });

  it("adds the new product to the certificate's list and lists it in Annex 2", async () => {
    const created = await startAmendment([
      {
        name: "Yogurt",
        name_en: "Yogurt",
        name_kh: "យ៉ូហ្គឺត",
        brand: "Happy Cow",
        food_category: dairy,
      },
    ]);
    expect(created.body.status).toBe(1);
    expect((await submit()).body.status).toBe(1);
    const waiting = await reload();
    expect(waiting.status).toBe(APP_STATUS.AWAITING_PAYMENT);
    // Half of the small-business new-application fee (1,000,000), whatever the
    // record's last payment was.
    expect(waiting.payment_amount).toBe(500000);

    const paid = await request(app)
      .post(`/v1/requests/${certificate._id}/confirm-payment`)
      .set(bearer(applicant.token));
    expect(paid.body.status).toBe(1);
    expect((await act(admin.token, "APPROVE", {})).body.status).toBe(1);

    const file = await FileModel.create({
      filename: "audit.pdf",
      original_name: "audit.pdf",
      uploaded_by: expert.user._id,
      uploaded_by_kind: "user",
    });
    const decided = await act(expert.token, "EXPERT_APPROVE", {
      description: "Audited.",
      attachments: [String(file._id)],
    });
    expect(decided.body.status).toBe(1);

    // 100,000 for the certificate and 50,000 for the one added product.
    expect((await reload()).payment_amount).toBe(150000);
    const feePaid = await request(app)
      .post(`/v1/requests/${certificate._id}/confirm-payment`)
      .set(bearer(applicant.token));
    expect(feePaid.body.status).toBe(1);

    const approved = await reload();
    expect(approved.status).toBe(APP_STATUS.APPROVED);
    const names = JSON.parse(
      String((approved.reference as Record<string, unknown>).tb_business_data),
    )
      .flatMap((e: { products: { name: string }[] }) => e.products)
      .map((p: { name: string }) => p.name);
    // The certificate keeps the list it had; Yogurt is only in Annex 2 and in
    // the amendment's history entry.
    expect(names).toEqual(["Milk"]);
    const entry = approved.change_history!.at(-1)!;
    // Annex 2 keeps the brand and both names of what was added.
    expect(entry.annex_products).toEqual([
      {
        category: "Foods",
        name: "Yogurt",
        brand: "Happy Cow",
        name_kh: "យ៉ូហ្គឺត",
        name_en: "Yogurt",
      },
    ]);
    const annex = amendmentAnnexFromRequest(approved, entry.annex_products!, null, entry.reference);
    expect(annex.products).toMatchObject([
      { brand: "Happy Cow", nameKhmer: "យ៉ូហ្គឺត", nameEn: "Yogurt" },
    ]);

    // Staff can preview Annex 2 before the Oknha Expert and Cabinet sign; the
    // applicant only gets it once the certificate is fully approved.
    expect(approved.certificate_approval?.status).toBe(CERT_APPROVAL_STATUS.PENDING_OKNHA);
    const preview = await request(app)
      .get(`/v1/admin/requests/${certificate._id}/amendment-annex`)
      .set(bearer(admin.token))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      });
    expect(preview.status).toBe(200);
    expect((preview.body as Buffer).subarray(0, 4).toString()).toBe("%PDF");
    const applicantTry = await request(app)
      .get(`/v1/requests/${certificate._id}/amendment-annex`)
      .set(bearer(applicant.token));
    expect(applicantTry.body.status).toBe(-1);

    // The certificates list says which certificates have an annex.
    const list = await request(app).get("/v1/admin/certificates").set(bearer(admin.token));
    const row = list.body.data.certificates.find(
      (c: { _id: string }) => String(c._id) === String(certificate._id),
    );
    expect(row.has_annex).toBe(true);
    expect(row.annex_only).toBe(true);
    expect(row.change_history).toBeUndefined();
  });
});
