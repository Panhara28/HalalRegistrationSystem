import RequestModel from "../models/request.model";
import PaymentModel from "../models/payment.model";
import RequestTrackingModel from "../models/request-tracking.model";
import { settleCertificateChange } from "../utils/halal-cert";
import {
  AMENDMENT_STATUS,
  APP_STATUS,
  AUTO_REJECT_CHECK_INTERVAL_MS,
  PAYMENT_DEADLINE_MS,
  REAUDIT_DEADLINE_MS,
  REQUEST_KINDS,
  TRACKING_STATUS,
} from "../utils/constants";

// A request left AWAITING_PAYMENT for PAYMENT_DEADLINE_MS without the fee
// being confirmed (by admin or applicant — see request-tracking.controller.ts
// and request.controller.ts#settleDueFee) is auto-rejected. Runs on a
// timer rather than a real cron scheduler since this app has no other job
// infrastructure yet. Both the deadline and check interval are
// env-overridable (see utils/constants.ts) so UAT can verify this without
// waiting out the real 14-day production deadline.
export async function runAutoRejectUnpaidJob(): Promise<number> {
  const deadline = new Date(Date.now() - PAYMENT_DEADLINE_MS);
  // A re-audit fee has its own, shorter deadline.
  const reAuditDeadline = new Date(Date.now() - REAUDIT_DEADLINE_MS);

  const expired = await RequestModel.find({
    status: APP_STATUS.AWAITING_PAYMENT,
    $or: [
      {
        request_types: { $ne: REQUEST_KINDS.RE_AUDIT_REQUEST },
        awaiting_payment_at: { $ne: null, $lte: deadline },
      },
      {
        request_types: REQUEST_KINDS.RE_AUDIT_REQUEST,
        awaiting_payment_at: { $ne: null, $lte: reAuditDeadline },
      },
    ],
  }).select("_id request_types amendment_status");

  let rejected = 0;
  for (const request of expired) {
    // Being paid right now, or the bank couldn't be asked yet: next run.
    if (await PaymentModel.exists({ request: request._id, status: "PENDING" })) continue;
    const updated = await RequestModel.findOneAndUpdate(
      { _id: request._id, status: APP_STATUS.AWAITING_PAYMENT },
      { $set: { status: APP_STATUS.REJECTED, awaiting_payment_at: null } },
      { new: true },
    );
    if (!updated) continue; // raced with a manual action — skip
    rejected++;
    // An unpaid renewal/amendment goes back to the approved certificate.
    await settleCertificateChange(updated._id, "REJECTED");

    const isReAudit = request.request_types === REQUEST_KINDS.RE_AUDIT_REQUEST;
    // An amendment's Re-Onsite Audit reads like the new / renewal payment
    // message, just with the 7-day deadline.
    const isReOnsite = request.amendment_status === AMENDMENT_STATUS.RE_ONSITE_AUDIT;
    const deadlineMs = isReAudit ? REAUDIT_DEADLINE_MS : PAYMENT_DEADLINE_MS;
    const days = Math.round(deadlineMs / (24 * 60 * 60 * 1000));
    await RequestTrackingModel.create({
      ref_id: updated._id,
      status: TRACKING_STATUS.REJECT,
      description: `Auto-rejected: ${isReAudit && !isReOnsite ? "re-audit" : "certification"} fee not paid within ${days >= 1 ? `${days} day(s)` : `${Math.round(deadlineMs / 1000)}s`} of ${isReAudit && !isReOnsite ? "the re-audit request" : "approval"}.`,
    });
  }

  if (rejected > 0) {
    console.log(
      `[auto-reject-unpaid] Rejected ${rejected} request(s) past the ${PAYMENT_DEADLINE_MS}ms payment deadline.`,
    );
  }
  return rejected;
}

export function startAutoRejectUnpaidScheduler(): void {
  runAutoRejectUnpaidJob().catch((err) =>
    console.error("[auto-reject-unpaid] initial run failed:", err),
  );
  setInterval(() => {
    runAutoRejectUnpaidJob().catch((err) => console.error("[auto-reject-unpaid] run failed:", err));
  }, AUTO_REJECT_CHECK_INTERVAL_MS);
}
