import { Request, Response } from "express";
import { FilterQuery, isValidObjectId, Types, UpdateQuery } from "mongoose";
import RequestModel, { RequestDocument } from "../../models/request.model";
import RequestTrackingModel, { RequestTrackingDocument } from "../../models/request-tracking.model";
import UserModel from "../../models/user.model";
import FileModel from "../../models/file.model";
import CommonUtil from "../../utils/common";
import {
  AMENDMENT_STATUS,
  APP_STATUS,
  TRACKING_STATUS,
  ROLES,
  HALAL_CERT_BASE_FEE_KHR,
  COMPANY_SIZES,
  companySizeOf,
  REAUDIT_FEE_KHR,
  COMPANY_SIZE_FEE_KHR,
  CompanySize,
  PAYMENT_STATUS,
  EXPERT_REVIEW_STATUS,
  REQUEST_KINDS,
  CERTIFICATE_FEE_PER_PRODUCT_KHR,
  CERTIFICATE_ISSUE_FEE_KHR,
} from "../../utils/constants";
import { hasApprovalPermission } from "../../utils/approval-permissions";
import {
  HALAL_REQUEST_TYPES,
  amendmentFeeKhr,
  amendmentNeedsPayment,
  amendSectionOf,
  certificateFeeProductCount,
  settleCertificateChange,
  BusinessEntry,
  REF_KEYS,
  parseJson,
} from "../../utils/halal-cert";
import { autoAssignHalalExpert } from "../../utils/auto-assign-halal-expert";
import { startCertificateApproval } from "../certificates/halal-certificate.controller";
import { notifyApplicant } from "../notifications/applicant-notification.controller";

const MAX_DECISION_ATTACHMENTS = 5;
const MAX_PRODUCT_RESULTS = 500;
// The expert decisions that pass or fail products.
const PRODUCT_DECISIONS: string[] = [
  TRACKING_STATUS.EXPERT_APPROVE,
  TRACKING_STATUS.REJECT,
  TRACKING_STATUS.AMENDMENT_PASS_ONSITE_AUDIT,
  TRACKING_STATUS.AMENDMENT_FAIL_ONSITE_AUDIT,
];

// Keeps the well-formed rows of the per-product results sent with a decision.
function productResults(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_PRODUCT_RESULTS).flatMap((row) => {
    const name = String(row?.name ?? "").trim();
    const result = row?.result;
    if (!name || (result !== "PASS" && result !== "FAIL")) return [];
    const brand = String(row?.brand ?? "").trim();
    return [{ name: name.slice(0, 300), brand: brand.slice(0, 200), result }];
  });
}

// Same action set as application-tracking, scoped to requests. Approve here
// does not generate a cert_id.
export const create = async (req: Request, res: Response) => {
  try {
    // Halal Experts act only once a record reaches EXPERT_REVIEW (their
    // own sign-off — see the object-level scoping below); everywhere
    // else on requests they're read-only.
    const status = String(req.params.action).toUpperCase();
    const {
      ref_id,
      description,
      to_department = null,
      to_user = null,
      company_size = null,
      attachments = [],
    } = req.body;
    const loginUser = req.loginUser!;
    const from_user = loginUser._id;
    const from_department = loginUser.department;

    const current = await RequestModel.findById(ref_id).select(
      "department user status reference request_type certificate_snapshot company_size payment_status amendment_status request_types certification_fee_khr change_history",
    );
    if (!current) {
      return CommonUtil.fail(res, -1, "Request not found");
    }

    if (!Object.values(TRACKING_STATUS).includes(status as TRACKING_STATUS)) {
      return CommonUtil.fail(res, -1, "Unknown tracking action");
    }

    // The Role & Permission page's "Approval" module is the actual,
    // database-driven gate on whether this role can perform this action
    // at all — not hardcoded here. Checked before any department/
    // assignment scoping, and applies to every role, admin included: an
    // admin whose role has "approve" unchecked cannot approve either.
    if (!(await hasApprovalPermission(loginUser.role, status))) {
      return CommonUtil.fail(
        res,
        -1,
        `Your role does not have permission to ${status.toLowerCase()} requests.`,
      );
    }

    const isAdmin = loginUser.role === ROLES.ADMIN;
    const callerDepartmentId = from_department
      ? String(from_department._id || from_department)
      : null;
    const recordDepartmentId = current.department ? String(current.department) : null;
    const recordStatus = String(current.status || "").toUpperCase();
    const isExpertStage =
      recordStatus === APP_STATUS.EXPERT_REVIEW || recordStatus === APP_STATUS.DRAFT_AUDIT;

    // Object-level scoping (which records a given role can touch),
    // applied after the permission check above already confirmed the
    // role can perform this kind of action at all. Once a record reaches
    // EXPERT_REVIEW the only actions left here are EXPERT_APPROVE/REJECT/RE_AUDIT —
    // any Halal Expert's (or an admin's) decision, not just whoever
    // auto-assignment happened to land the record on; RETURN and re-ASSIGN
    // don't apply once it reaches this stage. Before EXPERT_REVIEW, an
    // administrator, or any reviewer in the record's current department,
    // can Allocate/Assign/Approve/Reject/Return it — not just the intake
    // department for Allocate, and not just whoever's specifically
    // assigned for Approve/Reject/Return.
    const isHalalExpert = loginUser.role === ROLES.HALAL_EXPERT;
    // A section F amendment has its own expert choices: Approve or On-site
    // Audit first, then Pass / Fail / Re-Onsite Audit while the audit is open.
    const isSectionFAmendment =
      current.request_type === HALAL_REQUEST_TYPES.AMENDMENT &&
      !!current.certificate_snapshot &&
      amendSectionOf(current.reference as Record<string, unknown>) === "F";
    const inOnsiteAudit =
      current.amendment_status === AMENDMENT_STATUS.ONSITE_AUDIT ||
      current.amendment_status === AMENDMENT_STATUS.RE_ONSITE_AUDIT;
    const expertActions: string[] = !isSectionFAmendment
      ? [TRACKING_STATUS.EXPERT_APPROVE, TRACKING_STATUS.REJECT, TRACKING_STATUS.RE_AUDIT]
      : inOnsiteAudit
        ? [
            TRACKING_STATUS.AMENDMENT_PASS_ONSITE_AUDIT,
            TRACKING_STATUS.REJECT,
            TRACKING_STATUS.AMENDMENT_RE_ONSITE_AUDIT,
          ]
        : [
            TRACKING_STATUS.EXPERT_APPROVE,
            TRACKING_STATUS.REJECT,
            TRACKING_STATUS.AMENDMENT_ONSITE_AUDIT,
          ];
    const authorized = isExpertStage
      ? expertActions.includes(status) && (isAdmin || isHalalExpert)
      : isAdmin || (!!recordDepartmentId && recordDepartmentId === callerDepartmentId);
    if (!authorized) {
      return CommonUtil.fail(res, -1, "You are not authorized to act on this request.");
    }

    // The Halal Expert's Pass / Fail / Re-Audit: a remark and at least one
    // attachment are required, and must be files this user uploaded themselves.
    let decisionAttachments: { file: Types.ObjectId; name: string; mimetype: string | null }[] = [];
    if (isExpertStage) {
      if (typeof description !== "string" || !description.trim()) {
        return CommonUtil.fail(res, -1, "Add a remark for this decision.");
      }
      // Sending a section F amendment for on-site audit needs only a remark;
      // every other decision needs an attachment - for an amendment's Approve
      // it is the "approval justification".
      const attachmentsOptional =
        isSectionFAmendment && status === TRACKING_STATUS.AMENDMENT_ONSITE_AUDIT;
      const fileIds = Array.isArray(attachments) ? attachments.map(String) : [];
      if (
        (!attachmentsOptional && (!Array.isArray(attachments) || fileIds.length < 1)) ||
        fileIds.length > MAX_DECISION_ATTACHMENTS ||
        !fileIds.every((fileId) => isValidObjectId(fileId))
      ) {
        return CommonUtil.fail(
          res,
          -1,
          isSectionFAmendment && status === TRACKING_STATUS.EXPERT_APPROVE
            ? `Attach the approval justification (1 to ${MAX_DECISION_ATTACHMENTS} valid files).`
            : `Attach between ${attachmentsOptional ? 0 : 1} and ${MAX_DECISION_ATTACHMENTS} valid files.`,
        );
      }
      const uniqueIds = [...new Set(fileIds)];
      const files = await FileModel.find({
        _id: { $in: uniqueIds },
        uploaded_by: from_user,
        uploaded_by_kind: "user",
      })
        .select("original_name filename mimetype")
        .lean();
      if (files.length !== uniqueIds.length) {
        return CommonUtil.fail(res, -1, "An attachment could not be found.");
      }
      decisionAttachments = files.map((f) => ({
        file: f._id as Types.ObjectId,
        name: f.original_name || f.filename,
        mimetype: f.mimetype ?? null,
      }));
    }

    if (status === TRACKING_STATUS.ALLOCATE && !isValidObjectId(to_department)) {
      return CommonUtil.fail(res, -1, "Select a department to allocate this request to.");
    }

    // Approving sets the certification fee: the base fee is always
    // included, plus the tier for whichever company size the reviewer picks
    // here.
    const normalizedCompanySize = String(company_size ?? "").toUpperCase();
    // Add-item requests carry no certification fee, so no company size.
    const isAddItem = current.request_type === HALAL_REQUEST_TYPES.ADD_ITEM;
    // A new halal cert application already paid its fee up front at
    // submission (see submit() in request.controller.ts) — the reviewer no
    // longer picks a company size or fee here. Approve instead sends it to
    // EXPERT_REVIEW, auto-assigned to a Halal Expert (see the APPROVE case
    // below), same as every other request type.
    const isPrepaidNew = current.request_type === HALAL_REQUEST_TYPES.NEW;
    // An amendment of any section but F is free: Approve sends it straight
    // to the Halal Expert too, with no fee.
    const isFreeAmendment =
      current.request_type === HALAL_REQUEST_TYPES.AMENDMENT &&
      !!current.certificate_snapshot &&
      !amendmentNeedsPayment(current.reference as Record<string, unknown>);
    // A section F amendment is paid by the applicant at submission (50% of
    // the new-application fee, see submit() in request.controller.ts), before
    // the request reaches the reviewer.
    const isPaidAmendment =
      current.request_type === HALAL_REQUEST_TYPES.AMENDMENT &&
      !!current.certificate_snapshot &&
      current.payment_status === PAYMENT_STATUS.PAID;
    // A renewal is paid by the applicant at submission too (same fee as the
    // new application), so Approve sends it on to the Halal Expert.
    const isPaidRenewal =
      current.request_type === HALAL_REQUEST_TYPES.RENEWAL &&
      !!current.certificate_snapshot &&
      current.payment_status === PAYMENT_STATUS.PAID;
    const skipsPayment = isPrepaidNew || isFreeAmendment || isPaidAmendment || isPaidRenewal;
    if (
      status === TRACKING_STATUS.APPROVE &&
      !isAddItem &&
      !skipsPayment &&
      !COMPANY_SIZES.includes(normalizedCompanySize as CompanySize)
    ) {
      return CommonUtil.fail(
        res,
        -1,
        "Select the company size (Small, Medium, or Large) to set the certification fee.",
      );
    }

    // Only one Re-Audit per application: once it was requested (and paid, so
    // the record is back with the expert) the expert can't request another.
    // A section F amendment's Re-Onsite Audit works the same way.
    const isPaidReAudit =
      status === TRACKING_STATUS.RE_AUDIT || status === TRACKING_STATUS.AMENDMENT_RE_ONSITE_AUDIT;
    if (isPaidReAudit && current.request_types === REQUEST_KINDS.RE_AUDIT_REQUEST) {
      return CommonUtil.fail(
        res,
        -1,
        "A re-audit has already been requested for this application.",
      );
    }

    // Both kinds of re-audit are charged by the company size on the record. A
    // Re-Onsite Audit on a record without one costs half of its saved fee.
    const reAuditSize = companySizeOf(current.company_size);
    const reOnsiteFee = reAuditSize ? REAUDIT_FEE_KHR[reAuditSize] : amendmentFeeKhr(current);
    if (status === TRACKING_STATUS.AMENDMENT_RE_ONSITE_AUDIT && reOnsiteFee === null) {
      return CommonUtil.fail(
        res,
        -1,
        "This request has no company size, so the re-onsite audit fee cannot be set.",
      );
    }

    // A Re-Audit needs the company size to set its fee.
    if (status === TRACKING_STATUS.RE_AUDIT && !reAuditSize) {
      return CommonUtil.fail(
        res,
        -1,
        "This request has no company size, so the re-audit fee cannot be set.",
      );
    }

    // ASSIGN: only reachable before EXPERT_REVIEW now (the authorized
    // check above already excludes it at that stage — assignment there
    // is auto-only, see utils/auto-assign-halal-expert.ts). The record
    // must already be allocated, and the assignee an active reviewer in
    // that same department.
    if (status === TRACKING_STATUS.ASSIGN) {
      if (!isValidObjectId(to_user)) {
        return CommonUtil.fail(res, -1, "Select someone to assign this request to.");
      }
      if (!recordDepartmentId) {
        return CommonUtil.fail(
          res,
          -1,
          "Allocate this request to a department before assigning an officer.",
        );
      }
      const assignee = await UserModel.findById(to_user).select("department role is_active");
      const assigneeDeptId = assignee?.department ? String(assignee.department) : null;
      if (
        !assignee ||
        assignee.is_active === false ||
        assignee.role !== ROLES.REVIEWER ||
        assigneeDeptId !== recordDepartmentId
      ) {
        return CommonUtil.fail(
          res,
          -1,
          "You can only assign to an active reviewer in the request's department.",
        );
      }
    }

    // Allocate/Assign/Return/Approve only ever act on an open record
    // (REQUEST or REVIEWING). REJECT acts there too, but also from
    // EXPERT_REVIEW (the assigned expert's own rejection); EXPERT_APPROVE
    // has its own single required fromStatus, set below.
    let fromStatus: string | { $in: string[] } = {
      $in: [APP_STATUS.REQUEST, APP_STATUS.REVIEWING],
    };
    if (isExpertStage && status === TRACKING_STATUS.REJECT) {
      fromStatus = { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] };
    }
    // Approve/Expert Approve require a Codex food category assigned to
    // every product (admin's Type of Business tab) — the applicant only
    // picks a broad type of business, never the specific Codex category.
    if (status === TRACKING_STATUS.APPROVE || status === TRACKING_STATUS.EXPERT_APPROVE) {
      const entries = parseJson<BusinessEntry[]>(
        (current.reference as Record<string, unknown> | undefined)?.[REF_KEYS.businessData],
        [],
      );
      const missingCategory = entries.some((e) => (e.products ?? []).some((p) => !p.food_category));
      if (missingCategory) {
        return CommonUtil.fail(
          res,
          -1,
          "Assign a Codex food category to every product on the Type of Business tab before approving.",
        );
      }
    }

    // The Halal Expert's approval is followed by the certificate fee. With no
    // product to charge for, the record is approved at once.
    const isExpertPass =
      status === TRACKING_STATUS.EXPERT_APPROVE ||
      status === TRACKING_STATUS.AMENDMENT_PASS_ONSITE_AUDIT;
    const feeProducts = isExpertPass ? certificateFeeProductCount(current) : 0;
    const awaitsCertificateFee = feeProducts > 0;
    const feeAmount = CERTIFICATE_ISSUE_FEE_KHR + feeProducts * CERTIFICATE_FEE_PER_PRODUCT_KHR;
    const afterExpertPass = awaitsCertificateFee
      ? {
          status: APP_STATUS.AWAITING_PAYMENT,
          certificate_fee: {
            certificate_khr: CERTIFICATE_ISSUE_FEE_KHR,
            product_count: feeProducts,
            unit_khr: CERTIFICATE_FEE_PER_PRODUCT_KHR,
            amount: feeAmount,
            paid_at: null,
          },
          payment_amount: feeAmount,
          payment_currency: "KHR",
          payment_status: PAYMENT_STATUS.UNPAID,
          // No deadline: the auto-reject job skips records without this.
          awaiting_payment_at: null,
        }
      : { status: APP_STATUS.APPROVED, approvedAt: new Date() };

    let update: UpdateQuery<RequestDocument>;

    switch (status) {
      case TRACKING_STATUS.ALLOCATE:
        update = {
          $set: {
            status: APP_STATUS.REVIEWING,
            department: isValidObjectId(to_department)
              ? new Types.ObjectId(to_department)
              : to_department,
            user: null,
          },
        };
        break;
      case TRACKING_STATUS.ASSIGN:
        // The record must already be allocated to a department (true for
        // every record now, including a fresh REQUEST landing directly in
        // the intake department) — but doesn't need an explicit Allocate
        // first.
        update = {
          $set: {
            status: APP_STATUS.REVIEWING,
            department: current.department,
            user: isValidObjectId(to_user) ? new Types.ObjectId(to_user) : null,
          },
        };
        break;
      case TRACKING_STATUS.RETURN:
        // Snapshot the data as it stands right now so a resubmit can
        // be diffed against it (see submit() in request.controller.ts).
        update = {
          $set: {
            status: APP_STATUS.RETURNED,
            returned_reference_snapshot: current.reference ?? {},
            expert_review_status: null,
          },
        };
        break;
      case TRACKING_STATUS.REJECT:
        update = { $set: { status: APP_STATUS.REJECTED, expert_review_status: null } };
        break;
      case TRACKING_STATUS.APPROVE: {
        if (isAddItem) {
          // No fee to collect for an add-item request — Approve goes
          // straight to APPROVED, no Halal Expert review needed.
          update = { $set: { status: APP_STATUS.APPROVED, approvedAt: new Date() } };
          break;
        }
        if (isFreeAmendment) {
          // Sections A-E and G are free and need no Halal Expert, Oknha
          // Expert or Cabinet: Approve makes the change the certificate
          // (settled below) and ends the amendment.
          update = {
            $set: {
              status: APP_STATUS.APPROVED,
              approvedAt: new Date(),
              expert_review_status: null,
            },
          };
          break;
        }
        if (skipsPayment) {
          // Already paid its fee up front at submission — Approve sends it
          // to EXPERT_REVIEW instead (auto-assigned just below), same stage
          // every other request type reaches after payment.
          update = {
            $set: {
              status: APP_STATUS.EXPERT_REVIEW,
              expert_review_status: EXPERT_REVIEW_STATUS.PENDING_REVIEW,
            },
          };
          break;
        }
        // Reviewer's decision is made, but the certificate isn't
        // issued until the applicant pays the fee — see confirmPayment
        // in request.controller.ts; staff can't mark a request as paid.
        // awaiting_payment_at starts the auto-reject deadline (see
        // jobs/auto-reject-unpaid.ts). Fee = base + the company-size tier
        // picked above.
        const size = normalizedCompanySize as CompanySize;
        update = {
          $set: {
            status: APP_STATUS.AWAITING_PAYMENT,
            company_size: size,
            payment_amount: HALAL_CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR[size],
            payment_currency: "KHR",
            payment_status: PAYMENT_STATUS.UNPAID,
            awaiting_payment_at: new Date(),
          },
        };
        break;
      }
      case TRACKING_STATUS.RE_AUDIT:
        // The applicant must pay the re-audit fee (by company size) within
        // 3 days: the record waits in AWAITING_PAYMENT, then returns to the
        // same expert once paid (see confirmPayment in request.controller.ts)
        // or is auto-rejected (jobs/auto-reject-unpaid.ts).
        fromStatus = { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] };
        update = {
          $set: {
            status: APP_STATUS.AWAITING_PAYMENT,
            request_types: REQUEST_KINDS.RE_AUDIT_REQUEST,
            payment_amount: REAUDIT_FEE_KHR[reAuditSize!],
            payment_currency: "KHR",
            payment_status: PAYMENT_STATUS.UNPAID,
            awaiting_payment_at: new Date(),
            expert_review_status: null,
            // A new audit needs a fresh inspection record.
            inspection_record: null,
          },
        };
        break;
      case TRACKING_STATUS.AMENDMENT_ONSITE_AUDIT:
        // Stays with the Halal Expert: only the audit stage is logged. The
        // expert then submits the decision (no Pass / Fail).
        fromStatus = { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] };
        update = { $set: { amendment_status: AMENDMENT_STATUS.ONSITE_AUDIT } };
        break;
      case TRACKING_STATUS.AMENDMENT_RE_ONSITE_AUDIT:
        // The applicant pays the re-audit fee, then it returns
        // to the expert to submit the decision.
        fromStatus = { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] };
        update = {
          $set: {
            status: APP_STATUS.AWAITING_PAYMENT,
            request_types: REQUEST_KINDS.RE_AUDIT_REQUEST,
            payment_amount: reOnsiteFee,
            payment_currency: "KHR",
            payment_status: PAYMENT_STATUS.UNPAID,
            awaiting_payment_at: new Date(),
            expert_review_status: null,
            inspection_record: null,
            amendment_status: AMENDMENT_STATUS.RE_ONSITE_AUDIT,
          },
        };
        break;
      case TRACKING_STATUS.AMENDMENT_PASS_ONSITE_AUDIT:
        // Same outcome as Approve: the change becomes the certificate, then
        // the Oknha Expert and Cabinet sign it.
        fromStatus = { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] };
        update = {
          $set: {
            ...afterExpertPass,
            expert_review_status: null,
            request_types: REQUEST_KINDS.AMENDMENT_REQUEST,
            amendment_status: AMENDMENT_STATUS.PASS_ONSITE_AUDIT,
          },
        };
        break;
      case TRACKING_STATUS.AMENDMENT_FAIL_ONSITE_AUDIT:
        // The certificate goes back to how it was before the amendment.
        fromStatus = { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] };
        update = {
          $set: {
            status: APP_STATUS.REJECTED,
            expert_review_status: null,
            amendment_status: AMENDMENT_STATUS.FAIL_ONSITE_AUDIT,
          },
        };
        break;
      case TRACKING_STATUS.EXPERT_APPROVE:
        fromStatus = { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] };
        update = {
          $set: {
            ...afterExpertPass,
            expert_review_status: null,
            expert_draft_decisions: null,
          },
        };
        break;
      default:
        return CommonUtil.fail(res, -1, "Unknown tracking action");
    }

    const condition = { _id: ref_id, status: fromStatus };
    let data = (await RequestModel.findOneAndUpdate(condition, update, {
      new: true,
    })) as RequestDocument;

    if (!data) {
      return CommonUtil.fail(res, -1, "Request is in an invalid status or not found");
    }

    if (status === TRACKING_STATUS.RETURN) {
      await notifyApplicant(data._id as Types.ObjectId, "REQUEST_RETURNED", {
        reason: typeof description === "string" ? description : null,
      });
    }

    // A renewal/amendment runs on the certificate's own record: approving
    // it makes the change the certificate; rejecting it puts the record
    // back to its previous approved state. Both are kept in its history.
    // Settled once a record sitting in EXPERT_REVIEW is APPROVED or rejected.
    // While the certificate fee is due, the applicant's payment settles it
    // instead (request.controller.ts#confirmPayment).
    if (
      (isExpertPass && !awaitsCertificateFee) ||
      status === TRACKING_STATUS.REJECT ||
      status === TRACKING_STATUS.AMENDMENT_FAIL_ONSITE_AUDIT ||
      (status === TRACKING_STATUS.APPROVE && isFreeAmendment)
    ) {
      const settled = await settleCertificateChange(
        data._id as Types.ObjectId,
        status === TRACKING_STATUS.REJECT || status === TRACKING_STATUS.AMENDMENT_FAIL_ONSITE_AUDIT
          ? "REJECTED"
          : "APPROVED",
      );
      if (settled) data = settled as RequestDocument;
      // A free amendment ends here: the certificate keeps the sign-off it
      // already had, with no new Oknha Expert / Cabinet round.
      if (status === TRACKING_STATUS.APPROVE && isFreeAmendment) {
        const kept = (current.certificate_snapshot as Record<string, unknown> | null)
          ?.certificate_approval;
        data = (await RequestModel.findByIdAndUpdate(
          data._id,
          { $set: { certificate_approval: kept ?? null } },
          { new: true },
        )) as RequestDocument;
      }
    }

    // Certificate sign-off starts automatically the moment a request
    // becomes APPROVED — either straight away (add-item) or once the
    // assigned Halal Expert finishes their review and no fee is due.
    if (
      (status === TRACKING_STATUS.APPROVE && isAddItem) ||
      (isExpertPass && !awaitsCertificateFee)
    ) {
      await startCertificateApproval(data._id as Types.ObjectId);
    }

    const createdTracking = await RequestTrackingModel.create({
      ref_id,
      status,
      description,
      // The record's own department at the time of the action, not the
      // acting user's home department — an admin's home department
      // (fixed, cosmetic) rarely matches wherever the record actually
      // sits, so labelling it that way was misleading (e.g. "Approved
      // by Department of Halal" for a record an admin approved while
      // it was sitting in Office 1).
      from_department: recordDepartmentId,
      from_user,
      to_department: isValidObjectId(to_department) ? new Types.ObjectId(to_department) : null,
      to_user: isValidObjectId(to_user) ? new Types.ObjectId(to_user) : null,
      attachments: decisionAttachments,
      product_results:
        isExpertStage && PRODUCT_DECISIONS.includes(status)
          ? productResults(req.body.product_results)
          : [],
    });

    // A prepaid new-cert Approve just landed in EXPERT_REVIEW above — hand
    // it to a Halal Expert right away instead of leaving it unassigned. Done
    // after the Approve entry is logged so the history reads Approved, then
    // Assigned (not the other way round).
    if (status === TRACKING_STATUS.APPROVE && (isPrepaidNew || isPaidAmendment || isPaidRenewal)) {
      const assigned = await autoAssignHalalExpert(data._id as Types.ObjectId);
      if (assigned) data.user = assigned;
    }

    return CommonUtil.success(res, "Request tracking was created.", {
      tracking: createdTracking,
      request: data,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Global feed for the admin Activities Log — every Allocate/Assign/
// Return/Reject/Approve action across all requests, newest first.
export const listAll = async (req: Request, res: Response) => {
  try {
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
    const status = req.query.status as string | undefined;

    const condition: FilterQuery<RequestTrackingDocument> = {};
    if (status) condition.status = status;

    const total = await RequestTrackingModel.countDocuments(condition);
    const trackings = await RequestTrackingModel.find(condition)
      .populate("ref_id", "single_id name_en name_kh")
      .populate("to_department")
      .populate("to_user", "-password")
      .populate("from_department")
      .populate("from_user", "-password")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return CommonUtil.success(res, "Success", { trackings, pagination: { total } });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const getByRefId = async (req: Request, res: Response) => {
  try {
    const ref_id = req.params.ref_id;
    const trackings = await RequestTrackingModel.find({ ref_id })
      .populate("to_department")
      .populate("to_user", "-password")
      .populate("from_department")
      .populate("from_user", "-password")
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return CommonUtil.success(res, "Success", trackings);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
