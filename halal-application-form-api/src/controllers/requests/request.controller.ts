import { Request, Response } from "express";
import mongoose, { FilterQuery } from "mongoose";
import RequestModel, { RequestDocument } from "../../models/request.model";
import RequestTrackingModel from "../../models/request-tracking.model";
import DepartmentModel, { DepartmentRef } from "../../models/department.model";
import UserModel from "../../models/user.model";
import FileModel from "../../models/file.model";
import CommonUtil from "../../utils/common";
import { notifyUser } from "../notifications/user-notification.controller";
import { notifyApplicant } from "../notifications/applicant-notification.controller";
import {
  APP_STATUS,
  ROLES,
  TRACKING_STATUS,
  EXPERT_REVIEW_STATUS,
  INTERNAL_TRACKING_STATUSES,
  COMPANY_SIZES,
  REQUEST_SERVICE_FEE_KHR,
  COMPANY_SIZE_FEE_KHR,
  HALAL_CERT_BASE_FEE_KHR,
  PAYMENT_STATUS,
  CompanySize,
  requestKindQuery,
  REQUEST_KINDS,
  AMENDMENT_STATUS,
} from "../../utils/constants";
import { getValueForNextSequence, pad } from "../../utils/utils";
import { containsText, nameSearchClauses } from "../../utils/search";
import { paymentGateway } from "../../utils/payments";
import { PaymentFee } from "../../models/payment.model";
import { releasePayments } from "../payments/bank-payment.controller";
import { startCertificateApproval } from "../certificates/halal-certificate.controller";
import {
  ADDRESS_KEYS,
  AmendProductEntry,
  BusinessEntry,
  flattenBusinessData,
  HALAL_REQUEST_TYPES,
  REF_KEYS,
  amendSectionOf,
  requestKindFor,
  renewalFeeKhr,
  carryOverCategories,
  productsAddedByAmendments,
  computeAmendmentDiff,
  sectionChanged,
  parseJson,
  settleCertificateChange,
  snapshotProducts,
  startCertificateChange,
  validateHalalSubmission,
} from "../../utils/halal-cert";

const SINGLE_ID_COUNTER = "request_single_id";

async function genSingleId() {
  const seq = await getValueForNextSequence(SINGLE_ID_COUNTER);
  return `HAL-REQ-${new Date().getFullYear()}-${pad(seq, 4)}`;
}

// Composite fields stored as JSON blobs (see halal-cert-fields.ts) — too
// noisy to diff value-by-value, so we just flag that they changed.
const COMPOSITE_REFERENCE_KEYS = new Set([
  "tb_business_data",
  "doc_checklist_data",
  "amend_products_data",
  ...ADDRESS_KEYS,
]);
const DIFF_VALUE_MAX_LEN = 60;

function truncate(value: string): string {
  return value.length > DIFF_VALUE_MAX_LEN ? `${value.slice(0, DIFF_VALUE_MAX_LEN)}…` : value;
}

// Diffs the reference snapshot taken at RETURN time against the current
// reference at resubmit time, producing "[field_key]: old → new" lines — the
// same bracket format field-level return remarks use, so both the admin and
// external apps' existing humanizers render it with the field's real label.
function diffReferenceForResubmit(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): string[] {
  const lines: string[] = [];
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  for (const key of keys) {
    const beforeVal = before?.[key];
    const afterVal = after?.[key];
    if (beforeVal === afterVal) continue;
    if (COMPOSITE_REFERENCE_KEYS.has(key)) {
      lines.push(`[${key}]: (updated)`);
      continue;
    }
    const beforeStr = truncate(String(beforeVal ?? "-"));
    const afterStr = truncate(String(afterVal ?? "-"));
    if (beforeStr === afterStr) continue;
    lines.push(`[${key}]: ${beforeStr} → ${afterStr}`);
  }
  return lines;
}

// Template: controllers/external/requests/request.controller.ts pattern.
export const saveDraft = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    // Workflow fields are server-owned — never taken from the client.
    const {
      _id,
      status: _status,
      single_id: _singleId,
      certificate_snapshot: _snapshot,
      change_history: _history,
      amendment_status: _amendmentStatus,
      applicant: _applicant,
      request_types: _requestTypes,
      company_size: draftSize,
      payment_amount: _paymentAmount,
      payment_currency: _paymentCurrency,
      payment_status: _paymentStatus,
      paid_at: _paidAt,
      payment_gateway: _paymentGateway,
      wing_order_refs: _wingOrderRefs,
      wing_started_at: _wingStartedAt,
      wing_transaction_id: _wingTransactionId,
      settled_payments: _settledPayments,
      certification_fee_khr: _certificationFee,
      certificate_fee: _certificateFee,
      awaiting_payment_at: _awaitingPaymentAt,
      certificate_approval: _certificateApproval,
      approvedAt: _approvedAt,
      ...payload
    } = req.body;

    let request;
    if (!_id && CERTIFICATE_TYPES.has(payload.request_type)) {
      // Renewal / amendment: the certificate's own record becomes the
      // draft (same Reg. No.) instead of a new request being created.
      request = await startCertificateChange(applicantId, payload.request_type, payload);
      if (!request) {
        // Retry after a reload / failed attempt: the certificate already
        // became this applicant's draft — reuse it instead of failing.
        const certificateNo = String(payload.reference?.[REF_KEYS.certificateNo] ?? "");
        if (certificateNo) {
          const { reference, name_en, name_kh } = payload;
          request = await RequestModel.findOneAndUpdate(
            {
              single_id: certificateNo,
              applicant: applicantId,
              status: APP_STATUS.DRAFT,
              request_type: payload.request_type,
              certificate_snapshot: { $ne: null },
            },
            {
              $set: {
                ...(reference !== undefined ? { reference } : {}),
                ...(name_en ? { name_en } : {}),
                ...(name_kh ? { name_kh } : {}),
              },
            },
            { new: true },
          );
        }
      }
      if (!request) {
        return CommonUtil.fail(
          res,
          -1,
          "That application can't be renewed or amended right now — the certificate number must belong to your account, be approved, not be awaiting Oknha/Cabinet signing, and have no other renewal or amendment in progress.",
        );
      }
    } else if (_id) {
      request = await RequestModel.findOneAndUpdate(
        { _id, applicant: applicantId },
        { $set: payload },
        { new: true },
      );
      if (!request) return CommonUtil.fail(res, 0, "Request not found");
    } else {
      request = await RequestModel.create({
        ...payload,
        request_types: requestKindFor(payload.request_type),
        single_id: await genSingleId(),
        applicant: applicantId,
        status: APP_STATUS.DRAFT,
      });
    }

    // The business size picked so far is kept with a new application's draft, so
    // Edit shows it again. The fee is still worked out at submission.
    const size = String(draftSize ?? "").toUpperCase();
    if (COMPANY_SIZES.includes(size as CompanySize)) {
      const sized = await RequestModel.findOneAndUpdate(
        {
          _id: request._id,
          applicant: applicantId,
          status: APP_STATUS.DRAFT,
          request_type: HALAL_REQUEST_TYPES.NEW,
        },
        { $set: { company_size: size } },
        { new: true },
      );
      if (sized) request = sized;
    }

    return CommonUtil.success(res, "Success", request);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Cancel references a prior submission by single_id. Reject the submission
// up front if that reference doesn't resolve to something the caller
// actually owns, rather than letting a fabricated application number sit in
// the review queue looking legitimate. (Renewal/Amendment run on the
// certificate's own record instead — see startCertificateChange.)
const REFERENCE_FIELD_BY_TYPE: Record<string, string> = {
  CANCEL_APPLICATION: "application_no",
};

// Add-item requests are exceptions: approved certificates' extra products, so
// they skip the full halal submission checks.
const HALAL_TYPES = new Set<string>(
  Object.values(HALAL_REQUEST_TYPES).filter((t) => t !== HALAL_REQUEST_TYPES.ADD_ITEM),
);
const CERTIFICATE_TYPES = new Set<string>([
  HALAL_REQUEST_TYPES.RENEWAL,
  HALAL_REQUEST_TYPES.AMENDMENT,
]);

export const submit = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");

    const existing = await RequestModel.findOne({ _id: id, applicant: applicantId }).select(
      "single_id status submitted_at request_type reference returned_reference_snapshot certificate_snapshot company_size certification_fee_khr change_history",
    );
    if (!existing) return CommonUtil.fail(res, 0, "Request not found");

    // Only a DRAFT (first submission) or a RETURNED record (resubmission
    // after reviewer feedback) may be submitted. REQUEST/REVIEWING are
    // already in the queue; APPROVED/REJECTED are terminal — submitting
    // any of these would silently bounce the record back to REQUEST.
    if (existing.status !== APP_STATUS.DRAFT && existing.status !== APP_STATUS.RETURNED) {
      return CommonUtil.fail(res, 0, "This request can no longer be submitted.");
    }

    const referenceField = REFERENCE_FIELD_BY_TYPE[existing.request_type];
    if (referenceField) {
      const referencedSingleId = existing.reference?.[referenceField];
      if (!referencedSingleId) {
        return CommonUtil.fail(res, -1, `${referenceField.replace(/_/g, " ")} is required.`);
      }
      const referencedRequest = await RequestModel.findOne({
        single_id: referencedSingleId,
        applicant: applicantId,
        status: APP_STATUS.APPROVED,
      }).select("_id");
      if (!referencedRequest) {
        return CommonUtil.fail(
          res,
          -1,
          "We couldn't find an approved certificate/application under that number on your account.",
        );
      }
    }

    const reference = (existing.reference as Record<string, unknown>) ?? {};
    const halalUpdate: Record<string, unknown> = {};
    if (HALAL_TYPES.has(existing.request_type)) {
      const problem = validateHalalSubmission(existing.request_type, reference);
      if (problem) return CommonUtil.fail(res, -1, problem);
      halalUpdate.applicant_type = reference[REF_KEYS.applicantType];
    }
    if (CERTIFICATE_TYPES.has(existing.request_type)) {
      // A renewal/amendment is always the certificate's own record
      // (see startCertificateChange), carrying its pre-change snapshot.
      const snapshot = existing.certificate_snapshot as Record<string, unknown> | null;
      if (!snapshot || String(reference[REF_KEYS.certificateNo] ?? "") !== existing.single_id) {
        return CommonUtil.fail(
          res,
          -1,
          "This renewal/amendment isn't linked to an approved application.",
        );
      }

      // A renewal keeps the Codex categories already on the old certificate.
      if (existing.request_type === HALAL_REQUEST_TYPES.RENEWAL) {
        const carried = carryOverCategories(
          (snapshot.reference as Record<string, unknown> | undefined)?.[REF_KEYS.businessData],
          reference[REF_KEYS.businessData],
        );
        if (carried !== reference[REF_KEYS.businessData]) {
          reference[REF_KEYS.businessData] = carried;
          halalUpdate.reference = reference;
        }
      }

      const section = amendSectionOf(reference);
      if (existing.request_type === HALAL_REQUEST_TYPES.AMENDMENT && section) {
        if (
          !sectionChanged(section, (snapshot.reference ?? {}) as Record<string, unknown>, reference)
        ) {
          return CommonUtil.fail(res, -1, "Change at least one field in this section.");
        }
        // Section 6 amendment: the form lists only the products to ADD.
        if (section === "F") {
          const known = new Set([
            ...snapshotProducts(snapshot).map(
              (p) => `${p.category}::${p.name.trim().toLowerCase()}`,
            ),
            ...productsAddedByAmendments(existing.change_history),
          ]);
          const fresh = flattenBusinessData(reference[REF_KEYS.businessData]).filter(
            (p) => !known.has(`${p.category}::${p.name.trim().toLowerCase()}`),
          );
          if (!fresh.length) {
            return CommonUtil.fail(
              res,
              -1,
              "Add at least one new product that isn't already on the certificate.",
            );
          }
        }
      } else if (existing.request_type === HALAL_REQUEST_TYPES.AMENDMENT) {
        const entries = parseJson<AmendProductEntry[]>(reference[REF_KEYS.amendProducts], []);
        const { unmatched } = computeAmendmentDiff(snapshotProducts(snapshot), entries);
        if (unmatched.length) {
          return CommonUtil.fail(
            res,
            -1,
            `These products are not on the certificate's current list: ${unmatched.map((e) => e.originalName ?? e.name).join(", ")}.`,
          );
        }
      }
    }

    // A new halal certificate application pays its certification fee up front,
    // at first submission: it waits in AWAITING_PAYMENT until the bank (or Wing)
    // confirms, see controllers/payments. Only on the first submission
    // (DRAFT, not a RETURNED resubmission, which already paid): admin's
    // Approve action no longer collects a company size or fee for this
    // type (see request-tracking.controller.ts).
    if (existing.request_type === HALAL_REQUEST_TYPES.NEW && existing.status === APP_STATUS.DRAFT) {
      // Required from new applications only: older records don't have it.
      if (!String(reference.ci_company_name_latin ?? "").trim()) {
        return CommonUtil.fail(res, -1, "Enter the company name in Latin letters.");
      }
      const size = String(req.body?.company_size ?? "").toUpperCase();
      if (!COMPANY_SIZES.includes(size as CompanySize)) {
        return CommonUtil.fail(
          res,
          -1,
          "Select the company size (Small, Medium, or Large) to pay the certification fee.",
        );
      }
      halalUpdate.company_size = size;
      const certificationFee =
        HALAL_CERT_BASE_FEE_KHR + COMPANY_SIZE_FEE_KHR[size as CompanySize];
      halalUpdate.payment_amount = certificationFee + REQUEST_SERVICE_FEE_KHR;
      // Kept for good: renewals and amendments are priced from it.
      halalUpdate.certification_fee_khr = certificationFee;
      halalUpdate.payment_currency = "KHR";
      halalUpdate.payment_gateway = paymentGateway();
      halalUpdate.payment_status = PAYMENT_STATUS.UNPAID;
      halalUpdate.awaiting_payment_at = new Date();
    }
    const gatewayDue = !!halalUpdate.payment_gateway;

    const isResubmit = existing.status === APP_STATUS.RETURNED;
    // A renewal is paid first, before the reviewer sees it: the first submission
    // waits in AWAITING_PAYMENT, and settleDueFee then puts it in the review
    // queue. An amendment pays nothing.
    const isRenewal = existing.request_type === HALAL_REQUEST_TYPES.RENEWAL;
    const payFirst = !isResubmit && isRenewal && !!existing.certificate_snapshot;
    const amendmentFee = payFirst ? renewalFeeKhr(existing) : null;
    if (payFirst && amendmentFee === null) {
      return CommonUtil.fail(
        res,
        -1,
        "This certificate has no company size, so the renewal fee cannot be set.",
      );
    }
    const intakeDept = isResubmit
      ? null
      : await DepartmentModel.findOne({ is_intake: true }).select("_id");
    const update: Record<string, unknown> = {
      ...halalUpdate,
      status: isResubmit
        ? APP_STATUS.REVIEWING
        : payFirst || gatewayDue
          ? APP_STATUS.AWAITING_PAYMENT
          : APP_STATUS.REQUEST,
    };
    if (payFirst) {
      update.payment_amount = amendmentFee;
      update.payment_currency = "KHR";
      update.payment_status = PAYMENT_STATUS.UNPAID;
      update.awaiting_payment_at = new Date();
    }
    if (!isResubmit && intakeDept) update.department = intakeDept._id;
    if (!existing.submitted_at) update.submitted_at = new Date();

    // Diff whatever changed since this record was returned, so the
    // timeline shows exactly what the applicant corrected — not just
    // that they resubmitted.
    let diffLines: string[] = [];
    if (isResubmit) {
      update.returned_reference_snapshot = null;
      if (existing.returned_reference_snapshot) {
        diffLines = diffReferenceForResubmit(
          existing.returned_reference_snapshot as Record<string, unknown>,
          (existing.reference as Record<string, unknown>) ?? {},
        );
      }
    }

    const request = await RequestModel.findOneAndUpdate(
      { _id: id, applicant: applicantId },
      { $set: update },
      { new: true },
    );
    if (!request) return CommonUtil.fail(res, 0, "Request not found");

    // Record an applicant-visible timeline entry (the review timeline
    // otherwise only logs reviewer actions).
    const baseDescription = isResubmit ? "Resubmitted by applicant" : "Submitted by applicant";
    await RequestTrackingModel.create({
      ref_id: request._id,
      status: TRACKING_STATUS.SUBMIT,
      description:
        diffLines.length > 0 ? `${baseDescription}\n${diffLines.join("\n")}` : baseDescription,
    });

    // A brand-new application (not a resubmission after RETURNED) —
    // pop a notification for every active admin.
    // (An amendment that must be paid first notifies them once it is paid.)
    // A resubmission after RETURNED also alerts them (flagged resubmitted).
    if (!payFirst && !gatewayDue) await notifyAdminsOfSubmission(request, isResubmit);

    // A section F amendment comes back with its fee so the app can pop up the QR.
    return CommonUtil.success(res, "Success", {
      _id: request._id,
      ...(payFirst ? { payment_amount: amendmentFee } : {}),
      ...(gatewayDue ? { payment_gateway: halalUpdate.payment_gateway } : {}),
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Applicant proposes products to add to their own already-approved
// certificate — no new request, no payment. Only sets pending_add_item;
// nothing is added until admin Accepts (see acceptAddItems below). Only one
// pending request at a time.
export const requestAddItems = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");

    const request = await RequestModel.findOne({
      _id: id,
      applicant: applicantId,
      status: APP_STATUS.APPROVED,
      payment_status: "PAID",
    });
    if (!request) return CommonUtil.fail(res, 0, "Certificate not found");
    if (request.add_item_used) {
      return CommonUtil.fail(
        res,
        -1,
        "You've already used your one-time add-item request on this certificate.",
      );
    }
    if (request.pending_add_item) {
      return CommonUtil.fail(
        res,
        -1,
        "You already have an add-item request waiting on admin — only one at a time.",
      );
    }

    const incoming = parseJson<BusinessEntry[]>(req.body?.business_data, []);
    const addedCount = incoming.reduce((n, b) => n + (b.products?.length ?? 0), 0);
    if (!addedCount) return CommonUtil.fail(res, -1, "Add at least one product.");

    request.pending_add_item = {
      business_data: JSON.stringify(incoming),
      requested_at: new Date(),
    };
    request.add_item_used = true;
    await request.save();

    const admins = await UserModel.find({ role: ROLES.ADMIN, is_active: { $ne: false } })
      .select("_id")
      .lean();
    await Promise.all(
      admins.map((a) =>
        notifyUser(a._id, request._id, "ADD_ITEM_REQUESTED", {
          single_id: request.single_id,
          count: addedCount,
        }),
      ),
    );

    return CommonUtil.success(res, "Sent to admin for review.", { count: addedCount });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Admin accepts the applicant's pending add-item request: merges the
// proposed products into the certificate's own list (tagged is_new so the
// UI can split Old item / New item), clears pending_add_item, and logs it.
export const acceptAddItems = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");

    const request = await RequestModel.findById(id);
    if (!request?.pending_add_item) {
      return CommonUtil.fail(res, -1, "There's no add-item request waiting on your review.");
    }

    const incoming = parseJson<BusinessEntry[]>(request.pending_add_item.business_data, []);
    const reference = (request.reference as Record<string, unknown>) ?? {};
    const current = parseJson<BusinessEntry[]>(reference[REF_KEYS.businessData], []);
    let addedCount = 0;
    for (const entry of incoming) {
      if (!entry.products?.length) continue;
      const tagged = entry.products.map((p) => ({ ...p, is_new: true }));
      addedCount += tagged.length;
      const existing = current.find((c) => c.type === entry.type);
      if (existing) existing.products = [...(existing.products ?? []), ...tagged];
      else current.push({ type: entry.type, products: tagged });
    }
    reference[REF_KEYS.businessData] = JSON.stringify(current);
    // reference is a Mixed-type field — mutating it in place (even via a
    // fresh assignment of the same object) isn't reliably picked up by
    // Mongoose's dirty-checking, so mark it explicitly.
    request.reference = { ...reference };
    request.markModified("reference");
    request.pending_add_item = null;
    await request.save();

    await RequestTrackingModel.create({
      ref_id: request._id,
      status: TRACKING_STATUS.ADD_ITEM,
      description: `${addedCount} product${addedCount === 1 ? "" : "s"} added by the applicant`,
      from_user: req.loginUser!._id,
    });
    await notifyApplicant(request._id, "ADD_ITEM_ACCEPTED", {
      single_id: request.single_id,
      count: addedCount,
    });

    return CommonUtil.success(res, "Products added.", { count: addedCount });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Admin declines the applicant's pending add-item request instead of
// accepting it — clears pending_add_item either way, nothing is merged.
// `asReturn` also clears add_item_used so the applicant can submit a
// corrected request (same submit-time checks apply); a plain reject leaves add_item_used set, so the
// one-time request is spent for good.
async function declineAddItems(req: Request, res: Response, asReturn: boolean) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");

    const request = await RequestModel.findById(id);
    if (!request?.pending_add_item) {
      return CommonUtil.fail(res, -1, "There's no add-item request waiting on your review.");
    }

    const reason = String(req.body?.reason ?? "").trim() || null;
    const count = parseJson<BusinessEntry[]>(request.pending_add_item.business_data, []).reduce(
      (n, b) => n + (b.products?.length ?? 0),
      0,
    );

    request.pending_add_item = null;
    if (asReturn) request.add_item_used = false;
    await request.save();

    const status = asReturn ? TRACKING_STATUS.ADD_ITEM_RETURN : TRACKING_STATUS.ADD_ITEM_REJECT;
    await RequestTrackingModel.create({
      ref_id: request._id,
      status,
      description: reason,
      from_user: req.loginUser!._id,
    });
    await notifyApplicant(request._id, asReturn ? "ADD_ITEM_RETURNED" : "ADD_ITEM_REJECTED", {
      single_id: request.single_id,
      count,
      reason,
    });

    return CommonUtil.success(res, asReturn ? "Sent back to the applicant." : "Request rejected.");
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
}

export const returnAddItems = (req: Request, res: Response) => declineAddItems(req, res, true);
export const rejectAddItems = (req: Request, res: Response) => declineAddItems(req, res, false);

export async function notifyAdminsOfSubmission(request: {
  _id: mongoose.Types.ObjectId;
  single_id: string;
  name_kh?: string | null;
  name_en?: string | null;
}, resubmitted = false) {
  const admins = await UserModel.find({
    role: { $in: [ROLES.ADMIN, ROLES.HALAL_EXPERT] },
    is_active: { $ne: false },
  })
    .select("_id")
    .lean();
  await Promise.all(
    admins.map((a) =>
      notifyUser(a._id, request._id, "REQUEST_SUBMITTED", {
        single_id: request.single_id,
        name_kh: request.name_kh,
        name_en: request.name_en,
        ...(resubmitted ? { resubmitted: true } : {}),
      }),
    ),
  );
}

type FeeRecord = Pick<
  RequestDocument,
  "request_type" | "certificate_snapshot" | "certificate_fee" | "request_types" | "payment_gateway"
>;

// Which fee a request in AWAITING_PAYMENT is waiting for.
export function dueFeeOf(request: FeeRecord): PaymentFee {
  if (request.certificate_fee && !request.certificate_fee.paid_at) return "CERTIFICATE";
  return request.request_types === REQUEST_KINDS.RE_AUDIT_REQUEST ? "RE_AUDIT" : "APPLICATION";
}

// A new application's own fee, held until the gateway confirms it.
const isHeldApplicationFee = (request: FeeRecord) =>
  !!request.payment_gateway &&
  request.request_type === HALAL_REQUEST_TYPES.NEW &&
  !request.certificate_snapshot &&
  !request.certificate_fee &&
  dueFeeOf(request) === "APPLICATION";

// Moves a request on once the fee it waits for is paid. Null when that fee isn't
// due (any more). With `payment`, the fee must also be the one that payment was
// for, and the same payment never counts twice (settled_payments).
export async function settleDueFee(
  id: mongoose.Types.ObjectId | string,
  options: {
    payment?: {
      id: mongoose.Types.ObjectId;
      fee: PaymentFee;
      amount: number;
      currency: string;
      bank: string;
    };
  } = {},
): Promise<RequestDocument | null> {
  const { payment } = options;
  const waiting: FilterQuery<RequestDocument> = {
    _id: id,
    status: APP_STATUS.AWAITING_PAYMENT,
    ...(payment
      ? {
          payment_amount: payment.amount,
          payment_currency: payment.currency,
          settled_payments: { $ne: payment.id },
        }
      : {}),
  };
  const due = await RequestModel.findOne(waiting)
    .select(
      "request_type certificate_snapshot request_types amendment_status certificate_fee payment_gateway",
    )
    .lean();
  if (!due) return null;
  const fee = dueFeeOf(due);
  if (payment && payment.fee !== fee) return null;
  // Still the same fee when the update runs.
  waiting.request_types = due.request_types ?? null;
  const settled = payment ? { $addToSet: { settled_payments: payment.id } } : {};
  const through = payment ? ` through ${payment.bank}` : "";

  // The certificate fee is the last step: paying it approves the record and
  // sends the certificate to the Oknha Expert and Cabinet.
  if (fee === "CERTIFICATE") {
    const paidAt = new Date();
    const paid = await RequestModel.findOneAndUpdate(
      { ...waiting, "certificate_fee.paid_at": null },
      {
        $set: {
          status: APP_STATUS.APPROVED,
          approvedAt: paidAt,
          // paid_at stays the date of the fee paid at submission.
          payment_status: PAYMENT_STATUS.PAID,
          "certificate_fee.paid_at": paidAt,
        },
        ...settled,
      },
      { new: true },
    );
    if (!paid) return null;
    await RequestTrackingModel.create({
      ref_id: paid._id,
      status: TRACKING_STATUS.CERTIFICATE_PAYMENT,
      description: `Certificate fee paid by applicant${through} (products: ${due.certificate_fee!.product_count})`,
    });
    await settleCertificateChange(paid._id as mongoose.Types.ObjectId, "APPROVED");
    await startCertificateApproval(paid._id as mongoose.Types.ObjectId);
    return paid;
  }

  // A paid re-audit fee sends the record back to the Halal Expert who asked.
  const toExpert = fee === "RE_AUDIT";
  // A new application or a renewal paid at submission goes to the reviewer.
  // (Amendments are free; the amendment check only settles records left from
  // the old fees.)
  const toReview =
    !toExpert &&
    (isHeldApplicationFee(due) ||
      ((due.request_type === HALAL_REQUEST_TYPES.AMENDMENT ||
        due.request_type === HALAL_REQUEST_TYPES.RENEWAL) &&
        !!due.certificate_snapshot));
  // A paid Re-Onsite Audit puts the amendment back on its on-site audit.
  const backToAudit = toExpert && due.amendment_status === AMENDMENT_STATUS.RE_ONSITE_AUDIT;
  const request = await RequestModel.findOneAndUpdate(
    { ...waiting, "certificate_fee.paid_at": due.certificate_fee?.paid_at ?? null },
    {
      $set: {
        ...(backToAudit ? { amendment_status: AMENDMENT_STATUS.ONSITE_AUDIT } : {}),
        ...(toReview
          ? { status: APP_STATUS.REQUEST }
          : toExpert
            ? {
                status: APP_STATUS.EXPERT_REVIEW,
                expert_review_status: EXPERT_REVIEW_STATUS.PENDING_REVIEW,
              }
            : {
                status: APP_STATUS.APPROVED,
                approvedAt: new Date(),
                expert_review_status: null,
              }),
        payment_status: PAYMENT_STATUS.PAID,
        paid_at: new Date(),
        awaiting_payment_at: null,
      },
      ...settled,
    },
    { new: true },
  );
  if (!request) return null;

  await RequestTrackingModel.create({
    ref_id: request._id,
    status: TRACKING_STATUS.CONFIRM_PAYMENT,
    description: `Paid by applicant${through}`,
  });
  if (toReview) {
    await notifyAdminsOfSubmission(request);
  } else if (!toExpert) {
    // A renewal becomes the certificate now that it's approved.
    await settleCertificateChange(request._id as mongoose.Types.ObjectId, "APPROVED");
    await startCertificateApproval(request._id as mongoose.Types.ObjectId);
  }
  return request;
}

export const getMyRequests = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const status = req.query.status as string | undefined;
    const type = req.query.type as string | undefined;

    const condition: FilterQuery<RequestDocument> = { applicant: applicantId };
    if (status) condition.status = status;
    if (type) condition.request_type = type;
    const nameClauses = nameSearchClauses({ name: req.query.company_name || req.query.name });
    if (nameClauses.length > 0) condition.$and = nameClauses;

    const total = await RequestModel.countDocuments(condition);
    const requests = await RequestModel.find(condition)
      .select("-nc") // see getMyRequestById
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return CommonUtil.success(res, "Success", { requests, total });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const getMyRequestById = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    if (!mongoose.isValidObjectId(req.params.id))
      return CommonUtil.fail(res, -1, "Invalid request id");
    // `nc`: findings left on old records from the removed on-site audit, some
    // of them unsent expert drafts — never returned to the applicant.
    const request = await RequestModel.findOne({ _id: req.params.id, applicant: applicantId })
      .select("-nc")
      .populate("department", "name_en name_kh")
      .lean();
    if (!request) return CommonUtil.fail(res, 0, "Request not found");
    return CommonUtil.success(res, "Success", request);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Applicant-facing review history: same data as the admin Activity Timeline,
// but scoped to a request the caller actually owns (so an applicant can see
// *why* their request was returned/rejected, not just the generic status).
export const getMyRequestTimeline = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    if (!mongoose.isValidObjectId(req.params.id))
      return CommonUtil.fail(res, -1, "Invalid request id");
    const owned = await RequestModel.exists({ _id: req.params.id, applicant: applicantId });
    if (!owned) return CommonUtil.fail(res, 0, "Request not found");

    const timeline = await RequestTrackingModel.find({
      ref_id: req.params.id,
      status: { $nin: INTERNAL_TRACKING_STATUSES },
    })
      .select("status description createdAt from_department to_department from_user product_results")
      .populate("from_department", "name_en name_kh")
      // Only the role (e.g. "Review by Admin") — nothing else about the user.
      .populate("from_user", "role")
      .populate("to_department", "name_en name_kh")
      .sort({ createdAt: -1 })
      .lean();

    return CommonUtil.success(res, "Success", timeline);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// AMEND_APPLICATION only: what the amendment changes relative to the
// certificate's product list as it was when the amendment started.
export const getMyRequestDiff = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    if (!mongoose.isValidObjectId(req.params.id))
      return CommonUtil.fail(res, -1, "Invalid request id");
    const request = await RequestModel.findOne({ _id: req.params.id, applicant: applicantId })
      .select("request_type reference certificate_snapshot")
      .lean();
    if (!request) return CommonUtil.fail(res, 0, "Request not found");
    if (request.request_type !== HALAL_REQUEST_TYPES.AMENDMENT || !request.certificate_snapshot) {
      return CommonUtil.fail(res, -1, "This request has no amendment in progress.");
    }

    const reference = (request.reference ?? {}) as Record<string, unknown>;
    const entries = parseJson<AmendProductEntry[]>(reference[REF_KEYS.amendProducts], []);
    return CommonUtil.success(
      res,
      "Success",
      computeAmendmentDiff(
        snapshotProducts(request.certificate_snapshot as Record<string, unknown>),
        entries,
      ),
    );
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const deleteMyRequest = async (req: Request, res: Response) => {
  try {
    const applicantId = req.applicant!._id;
    if (!mongoose.isValidObjectId(req.params.id))
      return CommonUtil.fail(res, -1, "Invalid request id");
    // Discarding a renewal/amendment draft puts the certificate back the
    // way it was; any other draft is deleted outright.
    const draft = await RequestModel.findOne({
      _id: req.params.id,
      applicant: applicantId,
      status: APP_STATUS.DRAFT,
    })
      .select("certificate_snapshot")
      .lean();
    if (draft?.certificate_snapshot) {
      await settleCertificateChange(draft._id as mongoose.Types.ObjectId, "DISCARDED");
    } else if (draft) {
      await RequestModel.deleteOne({ _id: draft._id });
    }
    return CommonUtil.success(res, "Success");
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The filter behind the admin request list: the caller's search params plus
// what their role lets them see. Returns null when they can see nothing.
// `statusOverride` replaces ?status= (used by the decided-records list).
export const adminListFilter = async (req: Request, statusOverride?: string) => {
  const singleId = containsText(req.query.single_id);
  const status = statusOverride ?? (req.query.status as string | undefined);
  const type = req.query.type as string | undefined;
  const allocate = req.query.allocate as string | undefined;
  const assign = req.query.assign as string | undefined;

  const loginUser = req.loginUser!;
  const isAdmin = loginUser.role === "admin";
  const isHalalExpert = loginUser.role === "halal_expert";
  const userDept = loginUser.department as DepartmentRef | null;
  const userDeptId = userDept ? String(userDept._id || userDept) : null;
  const userIsIntake = userDept?.is_intake === true;

  // Admin-intake visibility: a reviewer sees records routed to their own
  // department. A reviewer in the intake department additionally sees
  // every un-routed incoming REQUEST. A reviewer with no department
  // sees nothing. A Halal Expert isn't department-scoped at all — see
  // the assignment-based clause below instead.
  if (!isAdmin && !isHalalExpert && !userDeptId) return null;

  const condition: FilterQuery<RequestDocument> = {};
  if (status === "ADD_ITEM_PENDING") {
    // The admin's "Add Item" review tab: requests with an applicant's
    // add-item request waiting on admin, regardless of their actual
    // status (they're APPROVED, which otherwise never shows in this list).
    condition.pending_add_item = { $ne: null };
  } else if (status) {
    // Accept a comma-separated list (e.g. "REQUEST,REVIEWING") for the
    // notification bell's "needs attention" query.
    const statuses = status
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    condition.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
  }
  if (type) condition.request_type = type;
  // ?expert_review_status=PENDING_REVIEW: records at the expert stage nobody has
  // opened yet (one from before the field existed has none, which counts as
  // pending too) — the Halal Expert's "new" count.
  const expertReviewStatus = String(req.query.expert_review_status ?? "").trim();
  if (expertReviewStatus === EXPERT_REVIEW_STATUS.PENDING_REVIEW) {
    condition.expert_review_status = { $in: [EXPERT_REVIEW_STATUS.PENDING_REVIEW, null] };
  } else if (expertReviewStatus) {
    condition.expert_review_status = expertReviewStatus;
  }
  const kind = requestKindQuery(req.query.request_types);
  if (kind) {
    // A Re-Audit turns request_types into RE_AUDIT_REQUEST, but the request is
    // still a new / renewal / amendment application: keep it in that list
    // (before, during and after the applicant pays) instead of dropping it out
    // of all three.
    const baseType: Partial<Record<REQUEST_KINDS, string>> = {
      [REQUEST_KINDS.NEW_REQUEST]: HALAL_REQUEST_TYPES.NEW,
      [REQUEST_KINDS.RENEWAL_REQUEST]: HALAL_REQUEST_TYPES.RENEWAL,
      [REQUEST_KINDS.AMENDMENT_REQUEST]: HALAL_REQUEST_TYPES.AMENDMENT,
    };
    const base = baseType[kind];
    // (The decided-records list passes a statusOverride and keeps the exact kind.)
    if (base && statusOverride === undefined) {
      condition.$or = [
        { request_types: kind },
        { request_types: REQUEST_KINDS.RE_AUDIT_REQUEST, request_type: base },
      ];
    } else {
      condition.request_types = kind;
    }
  }
  if (isAdmin && allocate) condition.department = allocate;
  if (assign) condition.user = assign;
  if (singleId) condition.single_id = singleId;

  // ?company_name= matches either language; ?name_en= / ?name_kh= only that one.
  const andClauses: FilterQuery<RequestDocument>[] = nameSearchClauses({
    name: req.query.company_name,
    nameEn: req.query.name_en,
    nameKh: req.query.name_kh,
  });

  // Reviewer department scoping (ignores any ?allocate= from the client).
  // A Halal Expert isn't department-scoped at all — they see every record
  // at the EXPERT_REVIEW stage (the whole role acts on it, not just
  // whoever auto-assignment happened to land on).
  if (isHalalExpert) {
    andClauses.push({ status: { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] } });
  } else if (!isAdmin) {
    andClauses.push(
      userIsIntake
        ? { $or: [{ department: userDeptId }, { status: APP_STATUS.REQUEST }] }
        : { department: userDeptId },
    );
  }

  if (andClauses.length > 0) condition.$and = andClauses;
  return condition;
};

// Admin-scoped list — no applicant-ownership filter.
export const adminList = async (req: Request, res: Response) => {
  try {
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const order = (req.query.order as string) || "newest";

    const condition = await adminListFilter(req);
    if (!condition) return CommonUtil.success(res, "Success", { requests: [], total: 0 });

    const total = await RequestModel.countDocuments(condition);

    // Order by the date the list shows: when the request was submitted, or
    // when it was created if it never was. A draft can be created long
    // before it is submitted, so createdAt alone puts it in the wrong place.
    // The filter is cast first because aggregate(), unlike find(), does not
    // turn the id strings from the query into ObjectIds.
    const direction = order === "oldest" ? 1 : -1;
    const pageIds: mongoose.Types.ObjectId[] = (
      await RequestModel.aggregate([
        { $match: RequestModel.find(condition).cast() },
        { $addFields: { listed_at: { $ifNull: ["$submitted_at", "$createdAt"] } } },
        { $sort: { listed_at: direction, _id: direction } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: { _id: 1 } },
      ])
    ).map((row) => row._id);

    const found = await RequestModel.find({ _id: { $in: pageIds } })
      .populate("department")
      .populate("user", "-password")
      .populate("applicant", "email")
      .lean();
    const byId = new Map(found.map((item) => [String(item._id), item]));
    const requests = pageIds.map((id) => byId.get(String(id))).filter(Boolean);

    return CommonUtil.success(res, "Success", { requests, total });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const adminGetById = async (req: Request, res: Response) => {
  try {
    const request = await RequestModel.findById(req.params.id)
      .populate("department")
      .populate("user", "-password")
      .populate("applicant", "-password");
    if (!request) return CommonUtil.fail(res, 0, "Request not found");

    // Same visibility rule as adminList: don't let a reviewer read a
    // single record by id/URL that the list would have hidden from them.
    const loginUser = req.loginUser!;
    const isAdmin = loginUser.role === "admin";
    const isHalalExpert = loginUser.role === "halal_expert";
    if (isHalalExpert) {
      // Not department-scoped — visible to every Halal Expert while it's at
      // EXPERT_REVIEW (see adminList's matching rule). Once decided, it
      // stays visible to the whole role, not just whoever auto-assignment
      // happened to land it on or whoever actually clicked
      // Approve/Reject — otherwise any Halal Expert's own decision would
      // 404 their own page the moment it took effect, the instant someone
      // else's EXPERT_REVIEW record they're only now looking at got
      // decided, etc. The record's `user` being a Halal Expert account at
      // all is what marks it as having gone through this stage.
      const assignedUser = request.user as unknown as { role?: string } | null;
      const everHadHalalExpert = !!assignedUser && assignedUser.role === ROLES.HALAL_EXPERT;
      const isCurrentStage =
        String(request.status) === APP_STATUS.EXPERT_REVIEW ||
        String(request.status) === APP_STATUS.DRAFT_AUDIT;
      if (!isCurrentStage && !everHadHalalExpert) {
        return CommonUtil.fail(res, 0, "Request not found");
      }
    } else if (!isAdmin) {
      const userDept = loginUser.department as DepartmentRef | null;
      const userDeptId = userDept ? String(userDept._id || userDept) : null;
      const userIsIntake = userDept?.is_intake === true;
      const recordDeptId = request.department
        ? String(request.department._id || request.department)
        : null;

      // A reviewer may open a record routed to their department; an
      // intake-department reviewer may also open an un-routed REQUEST.
      let visible =
        (!!userDeptId && recordDeptId === userDeptId) ||
        (userIsIntake && String(request.status) === APP_STATUS.REQUEST);

      // An intake reviewer who just allocated this record away no longer
      // matches either rule above (department moved, status left
      // REQUEST) — without this, the admin UI's own post-Allocate
      // refresh hits this same check and renders "Request not found"
      // for the person who just performed the action. Let them keep
      // seeing where it went, without granting them (or anyone else in
      // their department) any actual review permissions on it.
      if (!visible && userIsIntake) {
        const lastTracking = await RequestTrackingModel.findOne({ ref_id: request._id })
          .sort({ createdAt: -1 })
          .select("status from_department")
          .lean();
        if (
          lastTracking &&
          String(lastTracking.status) === TRACKING_STATUS.ALLOCATE &&
          String(lastTracking.from_department) === userDeptId
        ) {
          visible = true;
        }
      }

      if (!visible) {
        return CommonUtil.fail(res, 0, "Request not found");
      }
    }

    // Opening a REQUEST marks it as being looked at — moves it out of
    // the "unopened" state into REVIEWING without requiring a separate
    // Allocate/Assign click first. Department was already set at
    // submission time, so this is a pure status flip. Logged as its own
    // tracking row so the Activity timeline shows who first opened it
    // and when, not just an unexplained status change.
    if (String(request.status) === APP_STATUS.REQUEST) {
      request.status = APP_STATUS.REVIEWING;
      await request.save();
      await RequestTrackingModel.create({
        ref_id: request._id,
        status: TRACKING_STATUS.REVIEW,
        description: "Opened for review",
        from_user: loginUser._id,
        // The record's own department, not the viewer's home
        // department (an admin's fixed home department rarely
        // matches wherever the record actually sits).
        from_department: request.department ? request.department._id || request.department : null,
      });
    }

    // Same idea at the expert stage: the first time the assigned Halal
    // Expert opens the record after payment, flip its sub-status from
    // PENDING_REVIEW to REVIEWING (mirrors REQUEST -> REVIEWING above)
    // and log it to the timeline. Status itself stays EXPERT_REVIEW the
    // whole stage — that's what gates permissions/visibility elsewhere —
    // expert_review_status is purely the expert-facing "have I looked at
    // this yet" signal (see EXPERT_REVIEW_STATUS). A record that reached
    // EXPERT_REVIEW before this field existed has it as null, which
    // counts as not-yet-reviewing here too.
    if (
      isHalalExpert &&
      String(request.status) === APP_STATUS.EXPERT_REVIEW &&
      request.expert_review_status !== EXPERT_REVIEW_STATUS.REVIEWING
    ) {
      request.expert_review_status = EXPERT_REVIEW_STATUS.REVIEWING;
      await request.save();
      await RequestTrackingModel.create({
        ref_id: request._id,
        status: TRACKING_STATUS.REVIEW,
        description: "Under review by Halal Expert",
        from_user: loginUser._id,
        from_department: request.department ? request.department._id || request.department : null,
      });
    }

    return CommonUtil.success(res, "Success", request);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Admin/reviewer assigns a Codex food category to each product on the
// "Type of Business" tab — the applicant only picks a broad type of
// business (see REF_KEYS.businessType), not the specific Codex category.
// request-tracking.controller.ts's Approve/Expert Approve require every
// product to have one before the record can move to APPROVED.
export const updateBusinessData = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    if (!Array.isArray(req.body.business_data)) {
      return CommonUtil.fail(res, -1, "business_data must be an array");
    }

    const request = await RequestModel.findById(id).select("reference status");
    if (!request) return CommonUtil.fail(res, 0, "Request not found");

    // Categories are assigned before Approve; once approved they are locked.
    // Only the Halal Expert may still edit (dropping failed products), and
    // only during expert review.
    const isExpert = req.loginUser?.role === ROLES.HALAL_EXPERT;
    const editable = isExpert
      ? request.status === APP_STATUS.EXPERT_REVIEW || request.status === APP_STATUS.DRAFT_AUDIT
      : request.status === APP_STATUS.REQUEST || request.status === APP_STATUS.REVIEWING;
    if (!editable) {
      return CommonUtil.fail(res, -1, "The Codex categories can't be changed after approval.");
    }

    const reference = (request.reference as Record<string, unknown>) ?? {};
    reference[REF_KEYS.businessData] = JSON.stringify(req.body.business_data as BusinessEntry[]);
    // reference is a Mixed-type field — see acceptAddItems for why this
    // needs a fresh object assignment plus markModified.
    request.reference = { ...reference };
    request.markModified("reference");
    await request.save();

    return CommonUtil.success(res, "Updated.", null);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// A renewal is paid when it's submitted. The applicant
// can back out instead of paying: the request returns to a draft (nothing
// waiting in the review queue, no payment deadline running) and they can
// edit or discard it, or submit it again later.
export const cancelPayment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    // Not while the bank could still take the money for it.
    const mine = await RequestModel.exists({ _id: id, applicant: req.applicant!._id });
    const open = mine ? await releasePayments(id) : "FREE";
    if (open === "PAID") return CommonUtil.fail(res, -1, "This fee has already been paid.");
    if (open === "BUSY") {
      return CommonUtil.fail(
        res,
        -1,
        "A bank payment is still open. Finish it, or cancel again in a few minutes.",
      );
    }
    const request = await RequestModel.findOneAndUpdate(
      {
        _id: id,
        applicant: req.applicant!._id,
        status: APP_STATUS.AWAITING_PAYMENT,
        request_type: { $in: [HALAL_REQUEST_TYPES.RENEWAL, HALAL_REQUEST_TYPES.AMENDMENT] },
        certificate_snapshot: { $ne: null },
        request_types: { $ne: REQUEST_KINDS.RE_AUDIT_REQUEST },
        payment_status: { $ne: PAYMENT_STATUS.PAID },
        // The certificate fee follows the audit: it can't be cancelled.
        certificate_fee: null,
      },
      {
        $set: {
          status: APP_STATUS.DRAFT,
          submitted_at: null,
          awaiting_payment_at: null,
          payment_amount: null,
          payment_currency: null,
          payment_status: null,
        },
      },
      { new: true },
    );
    if (!request) return CommonUtil.fail(res, 0, "There is no payment to cancel on this request.");
    await RequestTrackingModel.create({
      ref_id: request._id,
      status: TRACKING_STATUS.PAYMENT_CANCEL,
      description: "Payment cancelled by the applicant - back to draft",
    });
    return CommonUtil.success(res, "Payment cancelled.", { _id: request._id });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Halal Expert -> Inspection & Evaluation Record tab -> Submit: attaches the
// inspection record (1-5 files + a remark). Only after this does the Type of
// Products tab open up for the expert. Can be re-submitted until a decision.
export const submitInspectionRecord = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const remark = String(req.body?.remark ?? "").trim();
    if (!remark) return CommonUtil.fail(res, -1, "A remark is required.");
    const rawIds = req.body?.attachments;
    const fileIds = Array.isArray(rawIds) ? [...new Set(rawIds.map(String))] : [];
    if (
      fileIds.length < 1 ||
      fileIds.length > 5 ||
      !fileIds.every((fileId) => mongoose.isValidObjectId(fileId))
    ) {
      return CommonUtil.fail(res, -1, "Attach between 1 and 5 valid files.");
    }
    const files = await FileModel.find({
      _id: { $in: fileIds },
      uploaded_by: req.loginUser!._id,
      uploaded_by_kind: "user",
    })
      .select("original_name filename mimetype")
      .lean();
    if (files.length !== fileIds.length) {
      return CommonUtil.fail(res, -1, "An attachment could not be found.");
    }

    const updated = await RequestModel.findOneAndUpdate(
      { _id: id, status: { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] } },
      {
        $set: {
          inspection_record: {
            remark,
            attachments: files.map((f) => ({
              file: f._id,
              name: f.original_name || f.filename,
              mimetype: f.mimetype ?? null,
            })),
            submitted_at: new Date(),
            submitted_by: req.loginUser!._id,
          },
        },
      },
      { new: true },
    );
    if (!updated) return CommonUtil.fail(res, 0, "Request not found");

    // Logged to the timeline: it's audit information recorded before the decision.
    await RequestTrackingModel.create({
      ref_id: updated._id,
      status: TRACKING_STATUS.INSPECTION_RECORD,
      description: remark,
      from_user: req.loginUser!._id,
      attachments: files.map((f) => ({
        file: f._id,
        name: f.original_name || f.filename,
        mimetype: f.mimetype ?? null,
      })),
    });
    return CommonUtil.success(res, "Inspection record submitted.", null);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Halal Expert -> Type of Business tab -> Save Draft: keeps their per-product
// pass/fail marks and moves the request to DRAFT_AUDIT so it lists under the
// "Draft Application" tab. Nothing is decided yet; they can save again, or
// submit the decision later from the same status.
export const saveExpertDraft = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const raw = req.body?.decisions;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      return CommonUtil.fail(res, -1, "decisions must be an object");
    }
    const decisions: Record<string, "PASS" | "FAIL"> = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (/^\d+-\d+$/.test(key) && (value === "PASS" || value === "FAIL")) {
        decisions[key] = value;
      }
    }

    const updated = await RequestModel.findOneAndUpdate(
      {
        _id: id,
        status: { $in: [APP_STATUS.EXPERT_REVIEW, APP_STATUS.DRAFT_AUDIT] },
      },
      { $set: { status: APP_STATUS.DRAFT_AUDIT, expert_draft_decisions: decisions } },
      { new: true },
    );
    if (!updated) return CommonUtil.fail(res, 0, "Request not found");

    await RequestTrackingModel.create({
      ref_id: updated._id,
      status: TRACKING_STATUS.DRAFT_AUDIT,
      description: `Saved as draft (${Object.keys(decisions).length} product mark(s))`,
      from_user: req.loginUser!._id,
    });
    return CommonUtil.success(res, "Draft saved.", null);
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
