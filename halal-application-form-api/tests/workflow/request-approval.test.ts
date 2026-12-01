import request from "supertest";
import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../src/app";
import FileModel from "../../src/models/file.model";
import RequestModel from "../../src/models/request.model";
import RequestTrackingModel from "../../src/models/request-tracking.model";
import {
  APP_STATUS,
  COMPANY_SIZE_FEE_KHR,
  EXPERT_REVIEW_STATUS,
  HALAL_CERT_BASE_FEE_KHR,
  PAYMENT_STATUS,
  ROLES,
} from "../../src/utils/constants";
import { useDatabase } from "../helpers/db";
import {
  bearer,
  createApplicant,
  createDepartment,
  createRequest,
  createUser,
  seedDefaultRoles,
  setApprovalPermissions,
} from "../helpers/factories";

useDatabase();

// POST /v1/admin/request-tracking/:action — the review workflow:
//   REQUEST/REVIEWING --APPROVE--> AWAITING_PAYMENT
// Payment is confirmed by the applicant (POST /v1/requests/:id/confirm-payment),
// never by staff.
const act = (token: string, action: string, body: Record<string, unknown>) =>
  request(app).post(`/v1/admin/request-tracking/${action}`).set(bearer(token)).send(body);

const statusOf = async (id: Types.ObjectId) => (await RequestModel.findById(id))!.status;

describe("request approval workflow", () => {
  let office: Awaited<ReturnType<typeof createDepartment>>;
  let otherOffice: Awaited<ReturnType<typeof createDepartment>>;
  let admin: Awaited<ReturnType<typeof createUser>>;
  let reviewer: Awaited<ReturnType<typeof createUser>>;
  let outsider: Awaited<ReturnType<typeof createUser>>;

  beforeEach(async () => {
    await seedDefaultRoles();
    office = await createDepartment();
    otherOffice = await createDepartment();
    admin = await createUser(ROLES.ADMIN);
    reviewer = await createUser(ROLES.REVIEWER, office._id);
    outsider = await createUser(ROLES.REVIEWER, otherOffice._id);
  });

  describe("approve", () => {
    it("moves the request to AWAITING_PAYMENT and sets the fee from the company size", async () => {
      const record = await createRequest({
        department: office._id,
        request_type: "RENEW_HALAL_CERT",
      });

      const res = await act(reviewer.token, "APPROVE", {
        ref_id: record._id,
        company_size: "MEDIUM_BUSINESS",
      });

      expect(res.body.status).toBe(1);
      const saved = (await RequestModel.findById(record._id).lean()) as Record<string, unknown>;
      expect(saved.status).toBe(APP_STATUS.AWAITING_PAYMENT);
      expect(saved.payment_amount).toBe(
        HALAL_CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR.MEDIUM_BUSINESS,
      );
      expect(saved.payment_currency).toBe("KHR");
      expect(saved.payment_status).toBe(PAYMENT_STATUS.UNPAID);
      expect(saved.awaiting_payment_at).toBeInstanceOf(Date);
    });

    it("sends a prepaid new application straight to EXPERT_REVIEW, without a fee step", async () => {
      const record = await createRequest({ department: office._id });

      const res = await act(reviewer.token, "APPROVE", { ref_id: record._id });

      expect(res.body.status).toBe(1);
      const saved = (await RequestModel.findById(record._id).lean()) as Record<string, unknown>;
      expect(saved.status).toBe(APP_STATUS.EXPERT_REVIEW);
      expect(saved.payment_amount ?? null).toBeNull();
    });

    it("records who approved it, and from which department", async () => {
      const record = await createRequest({ department: office._id });

      await act(reviewer.token, "APPROVE", { ref_id: record._id, company_size: "SMALL_BUSINESS" });

      const entries = await RequestTrackingModel.find({ ref_id: record._id }).lean();
      expect(entries).toHaveLength(1);
      expect(entries[0].status).toBe("APPROVE");
      expect(String(entries[0].from_user)).toBe(String(reviewer.user._id));
      expect(String(entries[0].from_department)).toBe(String(office._id));
    });

    it("is refused without a company size, leaving the request untouched", async () => {
      const record = await createRequest({
        department: office._id,
        request_type: "RENEW_HALAL_CERT",
      });

      const res = await act(reviewer.token, "APPROVE", { ref_id: record._id });

      expect(res.body.status).toBe(-1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.REQUEST);
      expect(await RequestTrackingModel.countDocuments()).toBe(0);
    });

    it("cannot be applied twice", async () => {
      const record = await createRequest({
        department: office._id,
        request_type: "RENEW_HALAL_CERT",
      });
      await act(reviewer.token, "APPROVE", { ref_id: record._id, company_size: "SMALL_BUSINESS" });

      const again = await act(reviewer.token, "APPROVE", {
        ref_id: record._id,
        company_size: "LARGE_BUSINESS",
      });

      expect(again.body.status).toBe(-1);
      const saved = (await RequestModel.findById(record._id).lean()) as Record<string, unknown>;
      expect(saved.payment_amount).toBe(
        HALAL_CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR.SMALL_BUSINESS,
      );
    });
  });

  describe("confirm payment", () => {
    it("cannot be done by staff, not even an admin", async () => {
      const record = await createRequest({
        department: office._id,
        status: APP_STATUS.AWAITING_PAYMENT,
        awaiting_payment_at: new Date(),
      });

      const res = await act(admin.token, "CONFIRM_PAYMENT", { ref_id: record._id });

      expect(res.body.status).not.toBe(1);
      const saved = (await RequestModel.findById(record._id).lean()) as Record<string, unknown>;
      expect(saved.status).toBe(APP_STATUS.AWAITING_PAYMENT);
      expect(saved.payment_status).not.toBe(PAYMENT_STATUS.PAID);
    });

    it("lets the owning applicant confirm, but not another applicant", async () => {
      const owner = await createApplicant();
      const stranger = await createApplicant();
      const record = await createRequest({
        applicant: owner.applicant._id,
        status: APP_STATUS.AWAITING_PAYMENT,
        awaiting_payment_at: new Date(),
      });
      const confirm = (token: string) =>
        request(app).post(`/v1/requests/${record._id}/confirm-payment`).set(bearer(token));

      expect((await confirm(stranger.token)).body.status).not.toBe(1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.AWAITING_PAYMENT);

      expect((await confirm(owner.token)).body.status).toBe(1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.APPROVED);
    });
  });

  describe("reject and return", () => {
    it("rejects an open request", async () => {
      const record = await createRequest({ department: office._id });

      const res = await act(reviewer.token, "REJECT", {
        ref_id: record._id,
        description: "Incomplete",
      });

      expect(res.body.status).toBe(1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.REJECTED);
    });

    it("returns a request and snapshots the data it was returned with", async () => {
      const record = await createRequest({
        department: office._id,
        reference: { company: "Before" },
      });

      await act(reviewer.token, "RETURN", { ref_id: record._id });

      const saved = (await RequestModel.findById(record._id).lean()) as Record<string, unknown>;
      expect(saved.status).toBe(APP_STATUS.RETURNED);
      expect(saved.returned_reference_snapshot).toEqual({ company: "Before" });
    });

    it("cannot reject a request that is already decided", async () => {
      const record = await createRequest({ department: office._id, status: APP_STATUS.APPROVED });

      const res = await act(reviewer.token, "REJECT", { ref_id: record._id });

      expect(res.body.status).toBe(-1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.APPROVED);
    });
  });

  describe("allocate and assign", () => {
    it("allocates to a department and clears the assigned officer", async () => {
      const record = await createRequest({ department: office._id, user: reviewer.user._id });

      const res = await act(admin.token, "ALLOCATE", {
        ref_id: record._id,
        to_department: otherOffice._id,
      });

      expect(res.body.status).toBe(1);
      const saved = (await RequestModel.findById(record._id).lean())!;
      expect(String(saved.department)).toBe(String(otherOffice._id));
      expect(saved.user).toBeNull();
      expect(saved.status).toBe(APP_STATUS.REVIEWING);
    });

    it("requires a department to allocate to", async () => {
      const record = await createRequest({ department: office._id });

      const res = await act(admin.token, "ALLOCATE", { ref_id: record._id });

      expect(res.body.status).toBe(-1);
    });

    it("assigns to an active reviewer in the request's department", async () => {
      const record = await createRequest({ department: office._id });

      const res = await act(admin.token, "ASSIGN", {
        ref_id: record._id,
        to_user: reviewer.user._id,
      });

      expect(res.body.status).toBe(1);
      expect(String((await RequestModel.findById(record._id))!.user)).toBe(
        String(reviewer.user._id),
      );
    });

    it("refuses to assign a reviewer from another department, or an inactive one", async () => {
      const record = await createRequest({ department: office._id });
      const inactive = await createUser(ROLES.REVIEWER, office._id, { is_active: false });

      for (const assignee of [outsider.user._id, inactive.user._id]) {
        const res = await act(admin.token, "ASSIGN", { ref_id: record._id, to_user: assignee });
        expect(res.body.status).toBe(-1);
      }
      expect((await RequestModel.findById(record._id))!.user).toBeNull();
    });
  });

  describe("who may act", () => {
    it("refuses a reviewer from a different department", async () => {
      const record = await createRequest({ department: office._id });

      const res = await act(outsider.token, "APPROVE", {
        ref_id: record._id,
        company_size: "SMALL_BUSINESS",
      });

      expect(res.body.status).toBe(-1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.REQUEST);
    });

    it("lets an admin act on a request in any department", async () => {
      const record = await createRequest({ department: office._id });

      const res = await act(admin.token, "APPROVE", {
        ref_id: record._id,
        company_size: "SMALL_BUSINESS",
      });

      expect(res.body.status).toBe(1);
    });

    it("follows the Role & Permission page — even an admin is refused once 'approve' is unchecked", async () => {
      await setApprovalPermissions(ROLES.ADMIN, { allocate: true, assign: true });
      const record = await createRequest({ department: office._id });

      const res = await act(admin.token, "APPROVE", {
        ref_id: record._id,
        company_size: "SMALL_BUSINESS",
      });

      expect(res.body.status).toBe(-1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.REQUEST);
    });

    it("refuses a role that has no permissions configured", async () => {
      await setApprovalPermissions(ROLES.REVIEWER, {});
      const record = await createRequest({ department: office._id });

      for (const action of ["APPROVE", "REJECT", "RETURN", "ASSIGN", "ALLOCATE"]) {
        const res = await act(reviewer.token, action, {
          ref_id: record._id,
          company_size: "SMALL_BUSINESS",
        });
        expect(res.body.status).toBe(-1);
      }
      expect(await statusOf(record._id)).toBe(APP_STATUS.REQUEST);
    });

    it("refuses an unknown action", async () => {
      const record = await createRequest({ department: office._id });

      const res = await act(admin.token, "DELETE_EVERYTHING", { ref_id: record._id });

      expect(res.body.status).toBe(-1);
    });

    it("refuses applicants, staff roles outside the review flow, and anonymous callers", async () => {
      const record = await createRequest({ department: office._id });
      const applicant = await createApplicant();
      const cabinet = await createUser(ROLES.CABINET);
      const body = { ref_id: record._id, company_size: "SMALL_BUSINESS" };

      expect((await act(applicant.token, "APPROVE", body)).status).toBe(401);
      expect((await act(cabinet.token, "APPROVE", body)).status).toBe(403);
      expect(
        (await request(app).post("/v1/admin/request-tracking/APPROVE").send(body)).status,
      ).toBe(401);
      expect(await statusOf(record._id)).toBe(APP_STATUS.REQUEST);
    });

    it("refuses a deactivated staff account", async () => {
      const record = await createRequest({ department: office._id });
      const former = await createUser(ROLES.ADMIN, null, { is_active: false });

      const res = await act(former.token, "APPROVE", {
        ref_id: record._id,
        company_size: "SMALL_BUSINESS",
      });

      expect(res.status).toBe(403);
      expect(await statusOf(record._id)).toBe(APP_STATUS.REQUEST);
    });
  });

  describe("expert review stage", () => {
    let expert: Awaited<ReturnType<typeof createUser>>;
    let otherExpert: Awaited<ReturnType<typeof createUser>>;
    let record: Awaited<ReturnType<typeof createRequest>>;

    beforeEach(async () => {
      expert = await createUser(ROLES.HALAL_EXPERT);
      otherExpert = await createUser(ROLES.HALAL_EXPERT);
      record = await createRequest({
        department: office._id,
        status: APP_STATUS.EXPERT_REVIEW,
        user: expert.user._id,
        expert_review_status: EXPERT_REVIEW_STATUS.REVIEWING,
      });
    });

    it("lets the assigned expert give the final approval", async () => {
      const res = await act(expert.token, "EXPERT_APPROVE", {
        ref_id: record._id,
        description: "Passed.",
        attachments: [String((await uploadedFile(expert.user._id))._id)],
      });

      expect(res.body.status).toBe(1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.APPROVED);
    });

    // Expert review is role-level: any Halal Expert can decide, not just the
    // one auto-assignment landed the record on.
    it("lets a different Halal Expert give the final approval too", async () => {
      const res = await act(otherExpert.token, "EXPERT_APPROVE", {
        ref_id: record._id,
        description: "Passed.",
        attachments: [String((await uploadedFile(otherExpert.user._id))._id)],
      });

      expect(res.body.status).toBe(1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.APPROVED);
    });

    const uploadedFile = (ownerId: Types.ObjectId, kind: "user" | "applicant" = "user") =>
      FileModel.create({
        key: new Types.ObjectId().toString(),
        filename: "report.pdf",
        original_name: "report.pdf",
        mimetype: "application/pdf",
        size: 10,
        uploaded_by: ownerId,
        uploaded_by_kind: kind,
      });

    it("requires a remark for Pass and Fail", async () => {
      const file = await uploadedFile(expert.user._id);

      for (const action of ["EXPERT_APPROVE", "REJECT", "RE_AUDIT"]) {
        const res = await act(expert.token, action, {
          ref_id: record._id,
          description: "  ",
          attachments: [String(file._id)],
        });

        expect(res.body.status).toBe(-1);
        expect(res.body.message).toMatch(/remark/i);
      }
      expect(await statusOf(record._id)).toBe(APP_STATUS.EXPERT_REVIEW);
    });

    it("requires an attachment for Pass, Fail and Re-Audit", async () => {
      for (const action of ["EXPERT_APPROVE", "REJECT", "RE_AUDIT"]) {
        const res = await act(expert.token, action, {
          ref_id: record._id,
          description: "Remark.",
        });

        expect(res.body.status).toBe(-1);
        expect(res.body.message).toMatch(/attach/i);
      }
      expect(await statusOf(record._id)).toBe(APP_STATUS.EXPERT_REVIEW);
    });

    it.each([
      // Half of the size's fee, with no request service fee.
      ["SMALL_BUSINESS", 500000],
      ["MEDIUM_BUSINESS", 750000],
      ["LARGE_BUSINESS", 1000000],
    ])(
      "charges the %s re-audit fee of %i KHR and returns to the expert once paid",
      async (size, fee) => {
        const owner = await createApplicant();
        const sized = await createRequest({
          applicant: owner.applicant._id,
          department: office._id,
          status: APP_STATUS.EXPERT_REVIEW,
          user: expert.user._id,
          company_size: size,
        });

        const res = await act(expert.token, "RE_AUDIT", {
          ref_id: sized._id,
          description: "Re-audit needed.",
          attachments: [String((await uploadedFile(expert.user._id))._id)],
        });
        expect(res.body.status).toBe(1);
        const waiting = (await RequestModel.findById(sized._id))!;
        expect(waiting.status).toBe(APP_STATUS.AWAITING_PAYMENT);
        expect(waiting.payment_amount).toBe(fee);
        expect(waiting.payment_status).toBe(PAYMENT_STATUS.UNPAID);
        expect(waiting.awaiting_payment_at).toBeTruthy();

        const paid = await request(app)
          .post(`/v1/requests/${sized._id}/confirm-payment`)
          .set(bearer(owner.token));
        expect(paid.body.status).toBe(1);
        const back = (await RequestModel.findById(sized._id))!;
        expect(back.status).toBe(APP_STATUS.EXPERT_REVIEW);
        expect(String(back.user)).toBe(String(expert.user._id));
      },
    );

    it("refuses Re-Audit when the record has no company size", async () => {
      const res = await act(expert.token, "RE_AUDIT", {
        ref_id: record._id,
        description: "Re-audit needed.",
        attachments: [String((await uploadedFile(expert.user._id))._id)],
      });
      expect(res.body.status).toBe(-1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.EXPERT_REVIEW);
    });

    it("refuses Re-Audit from a reviewer, or before the expert stage", async () => {
      const denied = await act(reviewer.token, "RE_AUDIT", {
        ref_id: record._id,
        description: "Remark.",
      });
      expect(denied.body.status).toBe(-1);

      const open = await createRequest({ department: office._id });
      const early = await act(admin.token, "RE_AUDIT", {
        ref_id: open._id,
        description: "Remark.",
      });
      expect(early.body.status).toBe(-1);
      expect(await statusOf(open._id)).toBe(APP_STATUS.REQUEST);
      expect(await RequestTrackingModel.countDocuments({ status: "RE_AUDIT" })).toBe(0);
    });

    it("saves the remark and attachments on the decision's tracking entry", async () => {
      const file = await uploadedFile(expert.user._id);

      const res = await act(expert.token, "REJECT", {
        ref_id: record._id,
        description: "Failed: missing records.",
        attachments: [String(file._id)],
      });

      expect(res.body.status).toBe(1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.REJECTED);
      const entry = await RequestTrackingModel.findOne({ ref_id: record._id, status: "REJECT" });
      expect(entry!.description).toBe("Failed: missing records.");
      expect(entry!.attachments!.map((a) => [String(a.file), a.name])).toEqual([
        [String(file._id), "report.pdf"],
      ]);
    });

    it("refuses attachments the expert didn't upload, or too many", async () => {
      const someoneElses = await uploadedFile(otherExpert.user._id);
      const tooMany = await Promise.all(
        Array.from({ length: 6 }, () => uploadedFile(expert.user._id)),
      );

      for (const files of [[someoneElses], tooMany]) {
        const res = await act(expert.token, "EXPERT_APPROVE", {
          ref_id: record._id,
          description: "Passed.",
          attachments: files.map((f) => String(f._id)),
        });

        expect(res.body.status).toBe(-1);
      }
      expect(await statusOf(record._id)).toBe(APP_STATUS.EXPERT_REVIEW);
    });

    it("refuses a department reviewer", async () => {
      const res = await act(reviewer.token, "EXPERT_APPROVE", { ref_id: record._id });

      expect(res.body.status).toBe(-1);
      expect(await statusOf(record._id)).toBe(APP_STATUS.EXPERT_REVIEW);
    });

    it("refuses reassignment once a request is in EXPERT_REVIEW, even from an admin", async () => {
      const toOther = { ref_id: record._id, to_user: otherExpert.user._id };

      for (const token of [expert.token, admin.token]) {
        expect((await act(token, "ASSIGN", toOther)).body.status).toBe(-1);
      }

      const saved = (await RequestModel.findById(record._id).lean()) as Record<string, unknown>;
      expect(String(saved.user)).toBe(String(expert.user._id));
      expect(saved.status).toBe(APP_STATUS.EXPERT_REVIEW);
    });

    it("keeps experts out of requests that have not reached their stage", async () => {
      const open = await createRequest({ department: office._id });

      const res = await act(expert.token, "REJECT", { ref_id: open._id });

      expect(res.body.status).toBe(-1);
      expect(await statusOf(open._id)).toBe(APP_STATUS.REQUEST);
    });
  });
});
