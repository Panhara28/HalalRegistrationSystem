import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import { runAutoRejectUnpaidJob } from "../../src/jobs/auto-reject-unpaid";
import FileModel from "../../src/models/file.model";
import RequestModel from "../../src/models/request.model";
import RequestTrackingModel from "../../src/models/request-tracking.model";
import { APP_STATUS, CERT_APPROVAL_STATUS, PAYMENT_STATUS, ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import {
  bearer,
  createApplicant,
  createRequest,
  createUser,
  seedDefaultRoles,
} from "../helpers/factories";

useDatabase();

// After the Halal Expert approves, the applicant pays 100,000 KHR for the
// certificate plus 50,000 KHR for each product, before the certificate goes to
// the Oknha Expert and Cabinet.
const category = { code: "02", name_en: "Cereals" };
const products = (count: number) =>
  JSON.stringify([
    {
      type: "Food",
      products: Array.from({ length: count }, (_, i) => ({
        name: `Product ${i + 1}`,
        brand: "Test Brand",
        food_category: category,
      })),
    },
  ]);

describe("certificate fee", () => {
  let applicant: Awaited<ReturnType<typeof createApplicant>>;
  let expert: Awaited<ReturnType<typeof createUser>>;

  beforeEach(async () => {
    await seedDefaultRoles();
    applicant = await createApplicant();
    expert = await createUser(ROLES.HALAL_EXPERT);
  });

  const atExpert = (count: number, extra: Record<string, unknown> = {}) =>
    createRequest({
      applicant: applicant.applicant._id,
      user: expert.user._id,
      status: APP_STATUS.EXPERT_REVIEW,
      reference: { tb_business_data: products(count) },
      payment_amount: 500000,
      payment_status: PAYMENT_STATUS.PAID,
      paid_at: new Date("2026-01-01"),
      ...extra,
    });
  const approve = async (id: unknown) => {
    const file = await FileModel.create({
      filename: "report.pdf",
      original_name: "report.pdf",
      uploaded_by: expert.user._id,
      uploaded_by_kind: "user",
    });
    const res = await request(app)
      .post("/v1/admin/request-tracking/EXPERT_APPROVE")
      .set(bearer(expert.token))
      .send({ ref_id: id, description: "Passed.", attachments: [String(file._id)] });
    expect(res.body.status).toBe(1);
  };
  const pay = (id: unknown) =>
    request(app).post(`/v1/requests/${id}/confirm-payment`).set(bearer(applicant.token));
  const reload = async (id: unknown) => (await RequestModel.findById(id).lean())!;

  it("charges the certificate fee plus 50,000 KHR per product once approved", async () => {
    const record = await atExpert(3);

    await approve(record._id);

    const waiting = await reload(record._id);
    expect(waiting.status).toBe(APP_STATUS.AWAITING_PAYMENT);
    expect(waiting.payment_amount).toBe(250000);
    expect(waiting.payment_currency).toBe("KHR");
    expect(waiting.payment_status).toBe(PAYMENT_STATUS.UNPAID);
    expect(waiting.certificate_fee).toMatchObject({
      certificate_khr: 100000,
      product_count: 3,
      unit_khr: 50000,
      amount: 250000,
      paid_at: null,
    });
    expect(waiting.approvedAt ?? null).toBeNull();
    expect(waiting.certificate_approval ?? null).toBeNull();
  });

  it("approves the record and starts sign-off when the fee is paid, only once", async () => {
    const record = await atExpert(2);
    await approve(record._id);

    expect((await pay(record._id)).body.status).toBe(1);

    const paid = await reload(record._id);
    expect(paid.status).toBe(APP_STATUS.APPROVED);
    expect(paid.payment_status).toBe(PAYMENT_STATUS.PAID);
    expect(paid.certificate_fee?.paid_at).toBeInstanceOf(Date);
    // The date of the earlier fee is kept.
    expect(paid.paid_at).toEqual(new Date("2026-01-01"));
    expect(paid.certificate_approval?.status).toBe(CERT_APPROVAL_STATUS.PENDING_OKNHA);
    const last = await RequestTrackingModel.findOne({ ref_id: record._id }).sort({ _id: -1 });
    expect(last?.status).toBe("CERTIFICATE_PAYMENT");

    expect((await pay(record._id)).body.status).not.toBe(1);
  });

  it("charges it after a re-audit too, without sending it back to the expert", async () => {
    const record = await atExpert(1, { request_types: "RE_AUDIT_REQUEST" });
    await approve(record._id);

    expect((await pay(record._id)).body.status).toBe(1);

    expect((await reload(record._id)).status).toBe(APP_STATUS.APPROVED);
  });

  it("keeps each product's Pass / Fail in the history the applicant sees", async () => {
    const record = await atExpert(1);
    const file = await FileModel.create({
      filename: "report.pdf",
      original_name: "report.pdf",
      uploaded_by: expert.user._id,
      uploaded_by_kind: "user",
    });

    await request(app)
      .post("/v1/admin/request-tracking/EXPERT_APPROVE")
      .set(bearer(expert.token))
      .send({
        ref_id: record._id,
        description: "Passed.",
        attachments: [String(file._id)],
        product_results: [
          { name: "Milk", brand: "Happy Cow", result: "PASS" },
          { name: "Yogurt", result: "FAIL" },
          { name: "", result: "PASS" },
          { name: "Cheese", result: "MAYBE" },
        ],
      });

    const timeline = await request(app)
      .get(`/v1/requests/${record._id}/timeline`)
      .set(bearer(applicant.token));
    const entry = timeline.body.data.find(
      (e: { status: string }) => e.status === "EXPERT_APPROVE",
    );
    expect(entry.product_results).toEqual([
      { name: "Milk", brand: "Happy Cow", result: "PASS" },
      { name: "Yogurt", brand: "", result: "FAIL" },
    ]);
  });

  it("has no payment deadline", async () => {
    const record = await atExpert(1);
    await approve(record._id);
    await RequestModel.updateOne(
      { _id: record._id },
      { $set: { updatedAt: new Date("2020-01-01") } },
    );

    await runAutoRejectUnpaidJob();

    expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
  });

  it("can't be cancelled back to a draft during a renewal", async () => {
    const record = await atExpert(1, {
      request_type: "RENEW_HALAL_CERT",
      certificate_snapshot: { request_type: "NEW_HALAL_CERT", status: APP_STATUS.APPROVED },
    });
    await approve(record._id);

    const res = await request(app)
      .post(`/v1/requests/${record._id}/cancel-payment`)
      .set(bearer(applicant.token));

    expect(res.body.status).not.toBe(1);
    expect((await reload(record._id)).status).toBe(APP_STATUS.AWAITING_PAYMENT);
  });
});
