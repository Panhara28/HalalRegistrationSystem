import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import FileModel from "../../src/models/file.model";
import RequestModel from "../../src/models/request.model";
import { APP_STATUS, CERT_APPROVAL_STATUS, PAYMENT_STATUS, ROLES } from "../../src/utils/constants";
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

// A renewal is paid first, like a new application, at the fee that was paid
// for the original; then admin -> Halal Expert -> Oknha Expert -> Cabinet. It
// also keeps the Codex categories already on the old certificate.
const address = (street: string) =>
  JSON.stringify({
    province: { code: "01" },
    district: { code: "0102" },
    commune: { code: "010201" },
    village: { code: "01020101" },
    street,
    house_no: "12",
  });
const renewalDocs = JSON.stringify({
  checked: [5, 6, 8, 9, 11, 12, 13],
  filesByItem: Object.fromEntries(
    [5, 6, 8, 9, 11, 12, 13].map((no) => [String(no), [{ _id: "f", name: "doc.pdf" }]]),
  ),
});
const dairy = { code: "01", name_en: "Dairy products", name_kh: "ទឹកដោះគោ" };
const certificateReference = {
  applicant_type: "LEGAL_ENTITY",
  ad_full_name: "Original Applicant",
  ci_company_name: "Original Co",
  ad_address: address("A"),
  ci_address: address("B"),
  proInfo_address: address("C"),
  packInfo_address: address("D"),
  si_address: address("E"),
  tb_business_type: "Foods",
  tb_business_data: JSON.stringify([
    { type: "Foods", products: [{ name: "Milk", brand: "Test Brand", name_en: "Milk", food_category: dairy }] },
  ]),
};

describe("renewal: pay first", () => {
  let applicant: Awaited<ReturnType<typeof createApplicant>>;
  let admin: Awaited<ReturnType<typeof createUser>>;
  let expert: Awaited<ReturnType<typeof createUser>>;
  let oknha: Awaited<ReturnType<typeof createUser>>;
  let cabinet: Awaited<ReturnType<typeof createUser>>;
  let certificate: Awaited<ReturnType<typeof createRequest>>;

  beforeEach(async () => {
    await seedDefaultRoles();
    applicant = await createApplicant();
    admin = await createUser(ROLES.ADMIN, (await createDepartment())._id);
    expert = await createUser(ROLES.HALAL_EXPERT);
    oknha = await createUser(ROLES.OKNHA_EXPERT);
    cabinet = await createUser(ROLES.CABINET);
    certificate = await createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.APPROVED,
      reference: certificateReference,
      company_size: "MEDIUM_BUSINESS",
      payment_amount: 1000000,
      payment_status: PAYMENT_STATUS.PAID,
      certificate_approval: {
        status: CERT_APPROVAL_STATUS.APPROVED,
        submitted_at: new Date(),
        oknha_by: oknha.user._id,
        oknha_at: new Date("2026-01-10"),
        cabinet_user: cabinet.user._id,
        cabinet_at: new Date("2026-01-15"),
      },
    });
  });

  const act = (token: string, action: string, body: Record<string, unknown>) =>
    request(app)
      .post(`/v1/admin/request-tracking/${action}`)
      .set(bearer(token))
      .send({ ref_id: certificate._id, ...body });
  const reload = async () => (await RequestModel.findById(certificate._id).lean())!;

  it("charges the current size fee and request fee up front, keeps the old categories, then goes admin -> expert -> Oknha", async () => {
    // The renewal re-enters the product without its category.
    const draft = await request(app)
      .post("/v1/requests/draft")
      .set(bearer(applicant.token))
      .send({
        request_type: "RENEW_HALAL_CERT",
        name_en: "Original Co",
        name_kh: "Original Co",
        reference: {
          ...certificateReference,
          certificate_no: certificate.single_id,
          tb_business_data: JSON.stringify([
            { type: "Foods", products: [{ name: "Milk", brand: "Test Brand", name_en: "Milk" }] },
          ]),
          doc_checklist_data: renewalDocs,
          decl_accepted: "true",
        },
      });
    expect(draft.body.status).toBe(1);

    const submitted = await request(app)
      .post(`/v1/requests/${certificate._id}/submit`)
      .set(bearer(applicant.token));
    expect(submitted.body.status).toBe(1);
    const waiting = await reload();
    expect(waiting.status).toBe(APP_STATUS.AWAITING_PAYMENT);
    // Today's medium fee (1,500,000) plus the 60,000 request service fee,
    // although this certificate first paid 1,000,000.
    expect(waiting.payment_amount).toBe(1560000);

    // Not reviewable until paid.
    expect((await act(admin.token, "APPROVE", {})).body.status).toBe(-1);

    const paid = await request(app)
      .post(`/v1/requests/${certificate._id}/confirm-payment`)
      .set(bearer(applicant.token));
    expect(paid.body.status).toBe(1);
    const queued = await reload();
    expect(queued.status).toBe(APP_STATUS.REQUEST);
    expect(queued.payment_status).toBe(PAYMENT_STATUS.PAID);

    // The old Codex category came back onto the product.
    const entries = JSON.parse(
      String((queued.reference as Record<string, unknown>).tb_business_data),
    );
    expect(entries[0].products[0].food_category.code).toBe("01");

    // Admin's Approve asks for no company size and sends it to the Halal Expert.
    expect((await act(admin.token, "APPROVE", {})).body.status).toBe(1);
    const reviewed = await reload();
    expect(reviewed.status).toBe(APP_STATUS.EXPERT_REVIEW);
    expect(String(reviewed.user)).toBe(String(expert.user._id));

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

    // The certificate fee: every product of the renewal, before sign-off.
    const feeDue = await reload();
    expect(feeDue.status).toBe(APP_STATUS.AWAITING_PAYMENT);
    expect(feeDue.payment_amount).toBe(
      100000 + 50000 * feeDue.certificate_fee!.product_count,
    );
    expect(feeDue.certificate_approval ?? null).toBeNull();
    const feePaid = await request(app)
      .post(`/v1/requests/${certificate._id}/confirm-payment`)
      .set(bearer(applicant.token));
    expect(feePaid.body.status).toBe(1);

    // Then the Oknha Expert signs it again before the Cabinet.
    const approved = await reload();
    expect(approved.status).toBe(APP_STATUS.APPROVED);
    expect(approved.certificate_approval?.status).toBe(CERT_APPROVAL_STATUS.PENDING_OKNHA);

    // The history keeps the old data (before the renewal) next to the new.
    const [entry] = approved.change_history ?? [];
    expect(entry.outcome).toBe("APPROVED");
    expect((entry.previous_reference as Record<string, unknown>).ad_full_name).toBe(
      "Original Applicant",
    );
    expect(String((entry.previous_reference as Record<string, unknown>).tb_business_data)).toBe(
      certificateReference.tb_business_data,
    );
    // ...and the old certificate, issued when the Cabinet signed it.
    expect(entry.previous_issued_at).toEqual(new Date("2026-01-15"));
    // ...with who signed it, so it keeps their signatures and seals.
    expect(String(entry.previous_certificate_approval?.oknha_by)).toBe(String(oknha.user._id));
    expect(String(entry.previous_certificate_approval?.cabinet_user)).toBe(
      String(cabinet.user._id),
    );
    expect(entry.previous_certificate_approval?.oknha_at).toEqual(new Date("2026-01-10"));
    const oldCertificate = await request(app)
      .get(`/v1/requests/${certificate._id}/certificate/previous/0`)
      .set(bearer(applicant.token))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      });
    expect(oldCertificate.status).toBe(200);
    expect((oldCertificate.body as Buffer).subarray(0, 4).toString()).toBe("%PDF");
  });

  it("accepts item 13 when its files are in its sub-items", async () => {
    const files = [{ _id: "f", name: "doc.pdf" }];
    const submitWith = async (thirteen: Record<string, unknown>) => {
      const docs = JSON.parse(renewalDocs) as { filesByItem: Record<string, unknown> };
      delete docs.filesByItem["13"];
      Object.assign(docs.filesByItem, thirteen);
      await request(app)
        .post("/v1/requests/draft")
        .set(bearer(applicant.token))
        .send({
          request_type: "RENEW_HALAL_CERT",
          name_en: "Original Co",
          name_kh: "Original Co",
          reference: {
            ...certificateReference,
            certificate_no: certificate.single_id,
            doc_checklist_data: JSON.stringify(docs),
            decl_accepted: "true",
          },
        });
      return request(app)
        .post(`/v1/requests/${certificate._id}/submit`)
        .set(bearer(applicant.token));
    };

    const none = await submitWith({});
    expect(none.body.message).toMatch(/missing: #13/);

    const inSubItems = await submitWith({ "13.1": files, "13.2": files, "13.3": files });
    expect(inSubItems.body.status).toBe(1);
  });

  it("lets the applicant cancel the payment: back to a draft, nothing waiting", async () => {
    const draft = await request(app)
      .post("/v1/requests/draft")
      .set(bearer(applicant.token))
      .send({
        request_type: "RENEW_HALAL_CERT",
        name_en: "Original Co",
        name_kh: "Original Co",
        reference: {
          ...certificateReference,
          certificate_no: certificate.single_id,
          doc_checklist_data: renewalDocs,
          decl_accepted: "true",
        },
      });
    expect(draft.body.status).toBe(1);
    const submit = () =>
      request(app).post(`/v1/requests/${certificate._id}/submit`).set(bearer(applicant.token));
    expect((await submit()).body.status).toBe(1);
    expect((await reload()).status).toBe(APP_STATUS.AWAITING_PAYMENT);

    const cancelled = await request(app)
      .post(`/v1/requests/${certificate._id}/cancel-payment`)
      .set(bearer(applicant.token));
    expect(cancelled.body.status).toBe(1);
    const back = await reload();
    expect(back.status).toBe(APP_STATUS.DRAFT);
    expect(back.payment_amount ?? null).toBeNull();
    expect(back.awaiting_payment_at ?? null).toBeNull();
    // Nothing left to cancel the second time, and it can be submitted again.
    const again = await request(app)
      .post(`/v1/requests/${certificate._id}/cancel-payment`)
      .set(bearer(applicant.token));
    expect(again.body.status).toBe(0);
    expect((await submit()).body.status).toBe(1);
    expect((await reload()).status).toBe(APP_STATUS.AWAITING_PAYMENT);
  });
});
