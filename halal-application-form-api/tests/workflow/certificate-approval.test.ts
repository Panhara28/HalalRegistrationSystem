import request from "supertest";
import { Types } from "mongoose";
import { describe, expect, it } from "vitest";
import app from "../../src/app";
import FileModel from "../../src/models/file.model";
import ApplicantNotificationModel from "../../src/models/applicant-notification.model";
import NotificationLogModel from "../../src/models/notification-log.model";
import RequestModel from "../../src/models/request.model";
import { ensureNotificationTemplates } from "../../src/utils/notify";
import { APP_STATUS, CERT_APPROVAL_STATUS, ROLES } from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import {
  bearer,
  payDueFee,
  createApplicant,
  createRequest,
  createUser,
  seedDefaultRoles,
} from "../helpers/factories";

useDatabase();

// POST /v1/admin/certificates/:id/approve — Oknha Expert first, then any
// Cabinet member. GET /v1/admin/certificates lists what waits on the caller.
const approve = (token: string, id: unknown) =>
  request(app).post(`/v1/admin/certificates/${id}/approve`).set(bearer(token));
const pendingIds = async (token: string) => {
  const res = await request(app).get("/v1/admin/certificates").set(bearer(token));
  return (res.body.data.certificates as { _id: string }[]).map((c) => c._id);
};
const approvalOf = async (id: unknown) =>
  ((await RequestModel.findById(id).lean()) as { certificate_approval: Record<string, unknown> })
    .certificate_approval;

const createCertificate = (status: CERT_APPROVAL_STATUS, extra: Record<string, unknown> = {}) =>
  createRequest({
    status: APP_STATUS.APPROVED,
    certificate_approval: {
      status,
      submitted_at: new Date(),
      submitted_by: new Types.ObjectId(),
      ...extra,
    },
  });

describe("certificate approval", () => {
  it("runs from the Halal Expert's Pass through the Oknha Expert to the Cabinet", async () => {
    await seedDefaultRoles();
    const expert = await createUser(ROLES.HALAL_EXPERT);
    const oknha = await createUser(ROLES.OKNHA_EXPERT);
    const cabinet = await createUser(ROLES.CABINET);
    const applicant = await createApplicant();
    const record = await createRequest({
      applicant: applicant.applicant._id,
      status: APP_STATUS.EXPERT_REVIEW,
      reference: {
        tb_business_data: JSON.stringify([
          {
            type: "Food",
            products: [{ name: "Rice", food_category: { code: "02", name_en: "Cereals" } }],
          },
        ]),
      },
    });

    const file = await FileModel.create({
      filename: "report.pdf",
      original_name: "report.pdf",
      uploaded_by: expert.user._id,
      uploaded_by_kind: "user",
    });

    const passed = await request(app)
      .post("/v1/admin/request-tracking/EXPERT_APPROVE")
      .set(bearer(expert.token))
      .send({ ref_id: record._id, description: "Passed.", attachments: [String(file._id)] });
    expect(passed.body.status).toBe(1);
    // Nobody signs before the certificate fee is paid.
    expect(await pendingIds(oknha.token)).toEqual([]);
    expect(await payDueFee(record._id)).toBe(true);
    expect((await RequestModel.findById(record._id).lean())!.status).toBe(APP_STATUS.APPROVED);
    expect((await approvalOf(record._id)).status).toBe(CERT_APPROVAL_STATUS.PENDING_OKNHA);
    expect(await pendingIds(oknha.token)).toEqual([String(record._id)]);
    expect(await pendingIds(cabinet.token)).toEqual([]);

    expect((await approve(oknha.token, record._id)).body.status).toBe(1);
    expect((await approvalOf(record._id)).status).toBe(CERT_APPROVAL_STATUS.PENDING_CABINET);
    expect(await pendingIds(oknha.token)).toEqual([]);
    expect(await pendingIds(cabinet.token)).toEqual([String(record._id)]);

    expect((await approve(cabinet.token, record._id)).body.status).toBe(1);
    expect((await approvalOf(record._id)).status).toBe(CERT_APPROVAL_STATUS.APPROVED);
    expect(await pendingIds(cabinet.token)).toEqual([]);
  });

  it("numbers each certificate at the final approval, in order, and never renumbers it", async () => {
    const cabinet = await createUser(ROLES.CABINET);
    const first = await createCertificate(CERT_APPROVAL_STATUS.PENDING_CABINET);
    const second = await createCertificate(CERT_APPROVAL_STATUS.PENDING_CABINET);

    expect((await approve(cabinet.token, first._id)).body.status).toBe(1);
    expect((await approve(cabinet.token, second._id)).body.status).toBe(1);

    const year = new Date().getFullYear();
    const yy = String(year % 100).padStart(2, "0");
    const a = await RequestModel.findById(first._id).lean();
    const b = await RequestModel.findById(second._id).lean();
    expect(a?.certificate_number?.en).toBe(`001/${yy}`);
    expect(b?.certificate_number?.en).toBe(`002/${yy}`);
    expect(a?.certificate_number?.khmer).toMatch(/^[០-៩]{3}\/[០-៩]{2}$/);

    // A second approval attempt is refused and leaves the number alone.
    expect((await approve(cabinet.token, first._id)).body.status).not.toBe(1);
    expect((await RequestModel.findById(first._id).lean())?.certificate_number?.en).toBe(
      `001/${yy}`,
    );
  });

  it("sends an Oknha-approved certificate to every Cabinet member", async () => {
    const oknha = await createUser(ROLES.OKNHA_EXPERT);
    const cabinetA = await createUser(ROLES.CABINET);
    const cabinetB = await createUser(ROLES.CABINET);
    const record = await createCertificate(CERT_APPROVAL_STATUS.PENDING_OKNHA);

    expect(await pendingIds(cabinetA.token)).toEqual([]);

    expect((await approve(oknha.token, record._id)).body.status).toBe(1);

    expect((await approvalOf(record._id)).status).toBe(CERT_APPROVAL_STATUS.PENDING_CABINET);
    expect(await pendingIds(cabinetA.token)).toEqual([String(record._id)]);
    expect(await pendingIds(cabinetB.token)).toEqual([String(record._id)]);
  });

  it("lets any Cabinet member give the final approval, and records who did", async () => {
    const cabinetA = await createUser(ROLES.CABINET);
    const cabinetB = await createUser(ROLES.CABINET);
    // Assigned to A under the old one-member flow — B can still approve it.
    const record = await createCertificate(CERT_APPROVAL_STATUS.PENDING_CABINET, {
      cabinet_user: cabinetA.user._id,
    });

    expect((await approve(cabinetB.token, record._id)).body.status).toBe(1);

    const approval = await approvalOf(record._id);
    expect(approval.status).toBe(CERT_APPROVAL_STATUS.APPROVED);
    expect(String(approval.cabinet_user)).toBe(String(cabinetB.user._id));
    expect((await approve(cabinetA.token, record._id)).body.status).not.toBe(1);
  });

  it("keeps a certificate away from the Cabinet until the Oknha Expert approves", async () => {
    const cabinet = await createUser(ROLES.CABINET);
    const record = await createCertificate(CERT_APPROVAL_STATUS.PENDING_OKNHA);

    expect((await approve(cabinet.token, record._id)).body.status).not.toBe(1);
    expect((await approvalOf(record._id)).status).toBe(CERT_APPROVAL_STATUS.PENDING_OKNHA);
  });

  it("refuses the Oknha Expert's approval when there is no active Cabinet account", async () => {
    const oknha = await createUser(ROLES.OKNHA_EXPERT);
    await createUser(ROLES.CABINET, null, { is_active: false });
    const record = await createCertificate(CERT_APPROVAL_STATUS.PENDING_OKNHA);

    expect((await approve(oknha.token, record._id)).body.status).not.toBe(1);
    expect((await approvalOf(record._id)).status).toBe(CERT_APPROVAL_STATUS.PENDING_OKNHA);
  });
});

describe("certificate approval tells the applicant", () => {
  it("sends a message when the Oknha approves and again at the Cabinet's final approval", async () => {
    await seedDefaultRoles();
    await ensureNotificationTemplates();
    const oknha = await createUser(ROLES.OKNHA_EXPERT);
    const cabinet = await createUser(ROLES.CABINET);
    const applicant = await createApplicant();
    const record = await createCertificate(CERT_APPROVAL_STATUS.PENDING_OKNHA, {
      applicant: applicant.applicant._id,
    });
    await RequestModel.updateOne({ _id: record._id }, { applicant: applicant.applicant._id });

    const sent = async (template: string) =>
      NotificationLogModel.find({ template, request: record._id, channel: "IN_APP" }).lean();

    expect((await approve(oknha.token, record._id)).body.status).toBe(1);
    expect(await sent("CERTIFICATE_OKNHA_APPROVED")).toHaveLength(1);
    expect(await sent("CERTIFICATE_APPROVED")).toHaveLength(0);

    expect((await approve(cabinet.token, record._id)).body.status).toBe(1);
    expect(await sent("CERTIFICATE_APPROVED")).toHaveLength(1);
    const note = await ApplicantNotificationModel.findOne({
      applicant: applicant.applicant._id,
      template: "CERTIFICATE_APPROVED",
    }).lean();
    const saved = await RequestModel.findById(record._id).lean();
    expect(saved?.certificate_number).toBeTruthy();
    const number = saved?.certificate_number as { en: string; khmer: string };
    expect(note?.message_en).toContain(number.en);
    expect(note?.message_en).not.toContain("[object");
    expect(note?.message_km).toContain(number.khmer);
  });
});
