import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import { runAutoRejectUnpaidJob } from "../../src/jobs/auto-reject-unpaid";
import FileModel from "../../src/models/file.model";
import RequestTrackingModel from "../../src/models/request-tracking.model";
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

// A section amendment: the applicant changes one step (A–G) of an approved
// certificate; it goes admin -> (payment, section F only) -> Halal Expert ->
// Oknha / Cabinet.
const address = (street: string) =>
  JSON.stringify({
    province: { code: "01" },
    district: { code: "0102" },
    commune: { code: "010201" },
    village: { code: "01020101" },
    street,
    house_no: "12",
  });
// Every document the amendment catalog requires.
const amendmentDocs = JSON.stringify({
  checked: [6, 7, 9, 10, 11],
  filesByItem: Object.fromEntries(
    [6, 7, 9, 10, 11, 12, 13].map((no) => [String(no), [{ _id: "f", name: "doc.pdf" }]]),
  ),
});
const rice = { code: "02", name_en: "Cereals" };
const certificateReference = {
  applicant_type: "LEGAL_ENTITY",
  ad_full_name: "Original Applicant",
  ci_company_name: "Original Co",
  proInfo_manager_name: "Original Manager",
  proInfo_address: address("Old Street"),
  tb_business_type: "Foods",
  tb_business_data: JSON.stringify([
    { type: "Rice", products: [{ name: "Rice A", brand: "Test Brand", food_category: rice }] },
  ]),
};

describe("section amendment", () => {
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
      certificate_approval: {
        status: CERT_APPROVAL_STATUS.APPROVED,
        submitted_at: new Date(),
      },
    });
  });

  const startAmendment = (changes: Record<string, unknown>) =>
    request(app)
      .post("/v1/requests/draft")
      .set(bearer(applicant.token))
      .send({
        request_type: "AMEND_APPLICATION",
        name_en: "Original Co",
        name_kh: "Original Co",
        reference: {
          certificate_no: certificate.single_id,
          amend_section: "C",
          applicant_type: "LEGAL_ENTITY",
          proInfo_manager_name: "Original Manager",
          proInfo_address: address("Old Street"),
          doc_checklist_data: amendmentDocs,
          decl_accepted: "true",
          ...changes,
        },
      });
  const submit = () =>
    request(app).post(`/v1/requests/${certificate._id}/submit`).set(bearer(applicant.token));
  const act = (token: string, action: string, body: Record<string, unknown>) =>
    request(app)
      .post(`/v1/admin/request-tracking/${action}`)
      .set(bearer(token))
      .send({ ref_id: certificate._id, ...body });
  const decide = async (action: string) => {
    const file = await FileModel.create({
      filename: "audit.pdf",
      original_name: "audit.pdf",
      uploaded_by: expert.user._id,
      uploaded_by_kind: "user",
    });
    return act(expert.token, action, { description: "Audited.", attachments: [String(file._id)] });
  };
  // Section C: free, so admin's Approve settles it with no Halal Expert.
  const toApproved = async () => {
    expect((await startAmendment({ proInfo_manager_name: "New Manager" })).body.status).toBe(1);
    expect((await submit()).body.status).toBe(1);
    expect((await act(admin.token, "APPROVE", {})).body.status).toBe(1);
  };
  // Section F: paid, then reviewed by the Halal Expert.
  const toExpertReview = async () => {
    const products = JSON.stringify([
      { type: "Rice", products: [{ name: "Rice B", brand: "Test Brand", food_category: rice }] },
    ]);
    expect(
      (
        await startAmendment({
          amend_section: "F",
          tb_business_type: "Foods",
          tb_business_data: products,
        })
      ).body.status,
    ).toBe(1);
    expect((await submit()).body.status).toBe(1);
    const paid = await request(app)
      .post(`/v1/requests/${certificate._id}/confirm-payment`)
      .set(bearer(applicant.token));
    expect(paid.body.status).toBe(1);
    expect((await act(admin.token, "APPROVE", {})).body.status).toBe(1);
  };
  // After the expert's approval the applicant pays the per-product fee.
  const payCertificateFee = async () => {
    const waiting = (await RequestModel.findById(certificate._id).lean())!;
    expect(waiting.status).toBe(APP_STATUS.AWAITING_PAYMENT);
    // The certificate fee, plus only the added product (Rice B).
    expect(waiting.payment_amount).toBe(150000);
    const paid = await request(app)
      .post(`/v1/requests/${certificate._id}/confirm-payment`)
      .set(bearer(applicant.token));
    expect(paid.body.status).toBe(1);
  };
  const reload = async () => (await RequestModel.findById(certificate._id).lean())!;

  it("refuses an amendment that changes nothing in its section", async () => {
    expect((await startAmendment({})).body.status).toBe(1);

    const res = await submit();

    expect(res.body.status).toBe(-1);
    expect(res.body.message).toMatch(/change at least one field/i);
  });

  it("ends an amendment of a section other than F at admin approval, with no payment, Halal Expert or Oknha/Cabinet sign-off", async () => {
    await toApproved();

    const record = await reload();
    expect(record.status).toBe(APP_STATUS.APPROVED);
    expect(record.payment_status ?? null).toBeNull();
    expect(record.certificate_snapshot).toBeNull();
    expect((record.reference as Record<string, unknown>).proInfo_manager_name).toBe("New Manager");
    expect(record.certificate_approval?.status).toBe(CERT_APPROVAL_STATUS.APPROVED);
  });

  it("makes the applicant pay half the new-application fee for section F before the reviewer sees it", async () => {
    const products = JSON.stringify([
      { type: "Rice", products: [{ name: "Rice B", brand: "Test Brand", food_category: rice }] },
    ]);
    const started = await startAmendment({
      amend_section: "F",
      tb_business_type: "Foods",
      tb_business_data: products,
    });
    expect(started.body.status).toBe(1);
    expect((await submit()).body.status).toBe(1);

    // Small: the new application costs 1,000,000 KHR, so the amendment costs half.
    const waiting = await reload();
    expect(waiting.status).toBe(APP_STATUS.AWAITING_PAYMENT);
    expect(waiting.payment_amount).toBe(500000);
    // Not reviewable until paid.
    expect((await act(admin.token, "APPROVE", {})).body.status).toBe(-1);

    const paid = await request(app)
      .post(`/v1/requests/${certificate._id}/confirm-payment`)
      .set(bearer(applicant.token));
    expect(paid.body.status).toBe(1);
    expect((await reload()).status).toBe(APP_STATUS.REQUEST);

    // Admin's Approve sends the paid amendment to the Halal Expert.
    expect((await act(admin.token, "APPROVE", {})).body.status).toBe(1);
    const reviewed = await reload();
    expect(reviewed.status).toBe(APP_STATUS.EXPERT_REVIEW);
    expect(String(reviewed.user)).toBe(String(expert.user._id));
    expect((await decide("EXPERT_APPROVE")).body.status).toBe(1);
    await payCertificateFee();
    // The certificate keeps the product list it had; Rice B is only in Annex 2.
    const after = JSON.parse(
      String(((await reload()).reference as Record<string, unknown>).tb_business_data),
    ) as { products: { name: string }[] }[];
    expect(after.flatMap((e) => e.products.map((p) => p.name))).toEqual(["Rice A"]);
  });

  it("gives the Halal Expert only Approve or On-site Audit at first", async () => {
    await toExpertReview();

    for (const action of ["RE_AUDIT", "AMENDMENT_PASS_ONSITE_AUDIT"]) {
      expect((await decide(action)).body.status).toBe(-1);
    }
    expect((await decide("AMENDMENT_ONSITE_AUDIT")).body.status).toBe(1);

    const record = await reload();
    expect(record.status).toBe(APP_STATUS.EXPERT_REVIEW);
    expect(record.amendment_status).toBe("AMENDMENT_ONSITE_AUDIT");
    // Once the audit is open, only its own results are allowed.
    expect((await decide("EXPERT_APPROVE")).body.status).toBe(-1);
    expect((await decide("AMENDMENT_ONSITE_AUDIT")).body.status).toBe(-1);
  });

  it("needs a remark and an approval justification attachment to Approve a section F amendment", async () => {
    await toExpertReview();

    const noRemark = await act(expert.token, "EXPERT_APPROVE", { description: " " });
    expect(noRemark.body.status).toBe(-1);

    const noJustification = await act(expert.token, "EXPERT_APPROVE", {
      description: "Looks good.",
    });
    expect(noJustification.body.status).toBe(-1);
    expect(noJustification.body.message).toMatch(/approval justification/i);
    expect((await reload()).status).toBe(APP_STATUS.EXPERT_REVIEW);

    expect((await decide("EXPERT_APPROVE")).body.status).toBe(1);
    await payCertificateFee();
    expect((await reload()).status).toBe(APP_STATUS.APPROVED);
  });

  it("lets the expert send for on-site audit with just a remark, but the decision needs an attachment", async () => {
    await toExpertReview();

    const res = await act(expert.token, "AMENDMENT_ONSITE_AUDIT", { description: "Audit." });
    expect(res.body.status).toBe(1);

    for (const action of ["AMENDMENT_PASS_ONSITE_AUDIT"]) {
      const refused = await act(expert.token, action, { description: "Result." });
      expect(refused.body.status).toBe(-1);
      expect(refused.body.message).toMatch(/attach/i);
    }
  });

  it("Submit Decision after an on-site audit goes to Oknha and Cabinet", async () => {
    await toExpertReview();
    expect((await decide("AMENDMENT_ONSITE_AUDIT")).body.status).toBe(1);
    expect((await decide("AMENDMENT_FAIL_ONSITE_AUDIT")).body.status).toBe(-1);

    expect((await decide("AMENDMENT_PASS_ONSITE_AUDIT")).body.status).toBe(1);
    await payCertificateFee();
    const record = await reload();
    expect(record.status).toBe(APP_STATUS.APPROVED);
    expect(record.amendment_status).toBe("AMENDMENT_PASS_ONSITE_AUDIT");
    expect(record.certificate_approval?.status).toBe(CERT_APPROVAL_STATUS.PENDING_OKNHA);
    expect(record.change_history?.at(-1)?.annex_products).toEqual([
      { category: "Rice", name: "Rice B", brand: "Test Brand" },
    ]);
  });

  it("Re-Onsite Audit costs the re-audit fee, then Submit Decision goes to Oknha and Cabinet", async () => {
    await toExpertReview();
    expect((await decide("AMENDMENT_ONSITE_AUDIT")).body.status).toBe(1);

    expect((await decide("AMENDMENT_RE_ONSITE_AUDIT")).body.status).toBe(1);
    let record = await reload();
    expect(record.status).toBe(APP_STATUS.AWAITING_PAYMENT);
    // Small business re-audit fee.
    expect(record.payment_amount).toBe(500000);

    const paid = await request(app)
      .post(`/v1/requests/${certificate._id}/confirm-payment`)
      .set(bearer(applicant.token));
    expect(paid.body.status).toBe(1);
    record = await reload();
    expect(record.status).toBe(APP_STATUS.EXPERT_REVIEW);
    expect(record.amendment_status).toBe("AMENDMENT_ONSITE_AUDIT");
    // Only one re-onsite audit.
    expect((await decide("AMENDMENT_RE_ONSITE_AUDIT")).body.status).toBe(-1);
    expect((await decide("RE_AUDIT")).body.status).toBe(-1);

    expect((await decide("AMENDMENT_PASS_ONSITE_AUDIT")).body.status).toBe(1);
    await payCertificateFee();
    record = await reload();
    expect(record.status).toBe(APP_STATUS.APPROVED);
    expect(record.certificate_approval?.status).toBe(CERT_APPROVAL_STATUS.PENDING_OKNHA);
  });

  it("auto-rejects an unpaid Re-Onsite Audit after 7 days and restores the certificate", async () => {
    await toExpertReview();
    expect((await decide("AMENDMENT_ONSITE_AUDIT")).body.status).toBe(1);
    expect((await decide("AMENDMENT_RE_ONSITE_AUDIT")).body.status).toBe(1);

    // Within 7 days: still waiting.
    await RequestModel.updateOne(
      { _id: certificate._id },
      { $set: { awaiting_payment_at: new Date(Date.now() - 6 * 24 * 3600 * 1000) } },
    );
    await runAutoRejectUnpaidJob();
    expect((await reload()).status).toBe(APP_STATUS.AWAITING_PAYMENT);

    await RequestModel.updateOne(
      { _id: certificate._id },
      { $set: { awaiting_payment_at: new Date(Date.now() - 8 * 24 * 3600 * 1000) } },
    );
    await runAutoRejectUnpaidJob();
    const record = await reload();
    expect(record.status).toBe(APP_STATUS.APPROVED);
    expect(record.reference).toEqual(certificateReference);
    expect(record.certificate_approval?.status).toBe(CERT_APPROVAL_STATUS.APPROVED);
    const logged = await RequestTrackingModel.find({ ref_id: certificate._id }).lean();
    expect(logged.at(-1)?.description).toMatch(
      /certification fee not paid within 7 day\(s\) of approval/,
    );
  });

  it("rejects the amendment when every product is crossed (X), after an on-site audit too", async () => {
    await toExpertReview();
    expect((await decide("AMENDMENT_ONSITE_AUDIT")).body.status).toBe(1);
    expect((await decide("REJECT")).body.status).toBe(1);
    const record = await reload();
    expect(record.status).toBe(APP_STATUS.APPROVED);
    expect(record.reference).toEqual(certificateReference);
    expect(record.certificate_approval?.status).toBe(CERT_APPROVAL_STATUS.APPROVED);
  });

  it("serves Annex 2 (amendment products list) once Oknha and Cabinet have signed", async () => {
    await toExpertReview();
    expect((await decide("AMENDMENT_ONSITE_AUDIT")).body.status).toBe(1);
    expect((await decide("AMENDMENT_PASS_ONSITE_AUDIT")).body.status).toBe(1);
    await payCertificateFee();
    const annex = () =>
      request(app)
        .get(`/v1/requests/${certificate._id}/amendment-annex`)
        .set(bearer(applicant.token));

    expect((await annex()).body.status).toBe(-1);

    await RequestModel.updateOne(
      { _id: certificate._id },
      { $set: { "certificate_approval.status": CERT_APPROVAL_STATUS.APPROVED } },
    );
    const res = await annex()
      .buffer(true)
      .parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on("data", (c: Buffer) => chunks.push(c));
        r.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    // Sent as octet-stream on purpose (download managers hijack application/pdf).
    expect(res.headers["content-type"]).toMatch(/application\/octet-stream/);
    expect((res.body as Buffer).subarray(0, 4).toString()).toBe("%PDF");
  });

  it("applies only the amended section", async () => {
    await toApproved();

    const reference = (await reload()).reference as Record<string, unknown>;
    expect(reference.proInfo_manager_name).toBe("New Manager");
    // Other sections, and the certificate's own documents, are untouched.
    expect(reference.ci_company_name).toBe("Original Co");
    expect(reference.tb_business_data).toBe(certificateReference.tb_business_data);
    expect(reference.doc_checklist_data).toBeUndefined();
    expect(reference.amend_section).toBeUndefined();
  });

  it("lets the applicant edit their own details in any section amendment", async () => {
    // The applicant's details (A) ride along with the section being amended.
    expect(
      (
        await startAmendment({
          proInfo_manager_name: "New Manager",
          ad_full_name: "Renamed Applicant",
        })
      ).body.status,
    ).toBe(1);
    expect((await submit()).body.status).toBe(1);
    expect((await act(admin.token, "APPROVE", {})).body.status).toBe(1);

    const reference = (await reload()).reference as Record<string, unknown>;
    expect(reference.ad_full_name).toBe("Renamed Applicant");
    expect(reference.proInfo_manager_name).toBe("New Manager");
    expect(reference.ci_company_name).toBe("Original Co");
  });

  it("counts a change to only the applicant's details as a change", async () => {
    expect((await startAmendment({ ad_full_name: "Renamed Applicant" })).body.status).toBe(1);
    expect((await submit()).body.status).toBe(1);
  });

  it("refuses an amendment while Oknha or Cabinet are still signing the certificate", async () => {
    await RequestModel.updateOne(
      { _id: certificate._id },
      { $set: { "certificate_approval.status": CERT_APPROVAL_STATUS.PENDING_CABINET } },
    );

    expect((await startAmendment({ proInfo_manager_name: "New Manager" })).body.status).toBe(-1);
  });

  it("allows only one amendment in progress at a time", async () => {
    expect((await startAmendment({ proInfo_manager_name: "New Manager" })).body.status).toBe(1);

    const second = await request(app)
      .post("/v1/requests/draft")
      .set(bearer(applicant.token))
      .send({
        request_type: "AMEND_APPLICATION",
        reference: { certificate_no: certificate.single_id, amend_section: "B" },
      });

    expect(second.body.status).toBe(-1);
    expect((await reload()).reference).toMatchObject({ amend_section: "C" });
  });
});

describe("request_types", () => {
  it("starts a new application as NEW_REQUEST, and can't be set by the applicant", async () => {
    const { token } = await createApplicant();

    const res = await request(app)
      .post("/v1/requests/draft")
      .set(bearer(token))
      .send({ request_type: "NEW_HALAL_CERT", request_types: "RE_AUDIT_REQUEST", reference: {} });

    expect(res.body.status).toBe(1);
    expect((await RequestModel.findById(res.body.data._id).lean())!.request_types).toBe(
      "NEW_REQUEST",
    );
  });
});
