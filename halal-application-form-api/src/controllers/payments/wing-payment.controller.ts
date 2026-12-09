import { randomBytes } from "crypto";
import { Request, Response } from "express";
import mongoose from "mongoose";
import RequestModel from "../../models/request.model";
import CommonUtil from "../../utils/common";
import { APP_STATUS, PAYMENT_STATUS } from "../../utils/constants";
import { createKhqr, inquireKhqr, wingConfig, wingEnabled } from "../../utils/wing";
import { notifyAdminsOfSubmission } from "../requests/request.controller";

// A new application waiting for its certification fee through Wing.
const DUE = {
  payment_gateway: "WING",
  request_type: "NEW_HALAL_CERT",
  certificate_snapshot: null,
  status: APP_STATUS.AWAITING_PAYMENT,
  payment_status: PAYMENT_STATUS.UNPAID,
  certificate_fee: null,
};
// How long Wing answers inquiries.
const INQUIRY_WINDOW_MS = 24 * 60 * 60 * 1000;

// Asks Wing about every payment started for the request. Only Wing's own answer
// marks it paid, and only for the full amount in the right currency.
async function settle(id: mongoose.Types.ObjectId | string): Promise<boolean> {
  const due = await RequestModel.findOne({ _id: id, ...DUE }).lean();
  if (!due) return false;
  for (const orderRef of [...(due.wing_order_refs ?? [])].reverse()) {
    const paid = await inquireKhqr(orderRef);
    if (!paid) continue;
    if (paid.currency !== due.payment_currency || !(Number(paid.amount) >= due.payment_amount!)) {
      console.error(`[wing] ${due.single_id}: paid amount does not match the fee (${orderRef})`);
      continue;
    }
    const request = await RequestModel.findOneAndUpdate(
      { _id: id, ...DUE },
      {
        $set: {
          status: APP_STATUS.REQUEST,
          payment_status: PAYMENT_STATUS.PAID,
          paid_at: new Date(),
          awaiting_payment_at: null,
          wing_transaction_id: paid.transaction_id,
        },
      },
      { new: true },
    );
    if (request) await notifyAdminsOfSubmission(request);
    return !!request;
  }
  return false;
}

export const config = (_req: Request, res: Response) =>
  CommonUtil.success(res, "Success", { gateway: wingEnabled() ? "WING" : null });

// Starts a payment and returns Wing's payment page for the applicant.
export const start = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    if (!wingEnabled()) return CommonUtil.fail(res, -1, "Online payment is not set up.");
    const due = await RequestModel.findOne({
      _id: id,
      applicant: req.applicant!._id,
      ...DUE,
    }).lean();
    if (!due) return CommonUtil.fail(res, 0, "There is no payment due on this request.");
    // Never pay twice: an earlier payment page may already have been paid.
    if (due.wing_order_refs?.length && (await settle(id))) {
      return CommonUtil.success(res, "Already paid.", { paid: true });
    }
    // Wing allows 24 characters.
    const orderRef = `${due.single_id.slice(0, 17)}-${randomBytes(3).toString("hex")}`;
    const locale = req.body?.locale === "en" ? "en" : "km";
    const page = `${wingConfig().returnBaseUrl}/${locale}/applications/${id}`;
    await RequestModel.updateOne(
      { _id: id },
      { $push: { wing_order_refs: orderRef }, $set: { wing_started_at: new Date() } },
    );
    const url = await createKhqr({
      amount: due.payment_amount!,
      currency: due.payment_currency!,
      orderRef,
      returnUrl: `${page}?wing=return`,
      cancelUrl: page,
    });
    return CommonUtil.success(res, "Success", { payment_url: url });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// The applicant is back from Wing, or asks to check again.
export const verify = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid request id");
    const mine = await RequestModel.exists({ _id: id, applicant: req.applicant!._id });
    if (!mine) return CommonUtil.fail(res, 0, "Request not found");
    await settle(id);
    const request = await RequestModel.findById(id).select("payment_status").lean();
    return CommonUtil.success(res, "Success", {
      paid: request?.payment_status === PAYMENT_STATUS.PAID,
    });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Wing's callback. It carries no signature, so its content is only a hint: the
// payment is confirmed by asking Wing.
export const webhook = async (req: Request, res: Response) => {
  try {
    const orderRef = req.body?.order_reference_no;
    if (typeof orderRef !== "string" || !orderRef) {
      return res.status(400).json({ code: "400", message: "order_reference_no is required." });
    }
    const request = await RequestModel.findOne({ wing_order_refs: orderRef }).select("_id").lean();
    if (request && wingEnabled()) await settle(request._id as mongoose.Types.ObjectId);
    return res.json({ code: "200", message: "Push callback is successfully received." });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

// Catches payments whose callback never arrived (Wing sends it only once) and
// whose payer didn't come back to the site.
export async function reconcileWingPayments(): Promise<void> {
  if (!wingEnabled()) return;
  const pending = await RequestModel.find({
    ...DUE,
    wing_started_at: { $gte: new Date(Date.now() - INQUIRY_WINDOW_MS) },
  })
    .select("_id single_id")
    .lean();
  for (const request of pending) {
    try {
      await settle(request._id as mongoose.Types.ObjectId);
    } catch (error) {
      console.error(`[wing] ${request.single_id}:`, (error as Error).message);
    }
  }
}
