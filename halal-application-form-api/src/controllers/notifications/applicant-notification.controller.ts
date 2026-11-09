import { Request, Response } from "express";
import mongoose from "mongoose";
import ApplicantNotificationModel, {
  ApplicantNotificationType,
} from "../../models/applicant-notification.model";
import RequestModel from "../../models/request.model";
import CommonUtil from "../../utils/common";

// Notifies the applicant who owns `requestId`. Never throws — a failed
// notification mustn't fail the action that triggered it.
export async function notifyApplicant(
  requestId: mongoose.Types.ObjectId | string,
  type: ApplicantNotificationType,
  data: Record<string, unknown> = {},
) {
  try {
    const request = await RequestModel.findById(requestId).select("applicant single_id").lean();
    if (!request?.applicant) return;
    await ApplicantNotificationModel.create({
      applicant: request.applicant,
      type,
      request: request._id,
      data: { single_id: request.single_id, ...data },
    });
  } catch (error) {
    console.error("notifyApplicant failed:", error);
  }
}

// Latest notifications for the signed-in applicant, plus the unread count.
export const list = async (req: Request, res: Response) => {
  try {
    const applicant = req.applicant!._id;
    const [notifications, unread] = await Promise.all([
      ApplicantNotificationModel.find({ applicant }).sort({ createdAt: -1 }).limit(20).lean(),
      ApplicantNotificationModel.countDocuments({ applicant, read_at: null }),
    ]);
    return CommonUtil.success(res, "Success", { notifications, unread });
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const markRead = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return CommonUtil.fail(res, -1, "Invalid notification id");
    await ApplicantNotificationModel.updateOne(
      { _id: id, applicant: req.applicant!._id, read_at: null },
      { $set: { read_at: new Date() } },
    );
    return CommonUtil.success(res, "Success");
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};

export const markAllRead = async (req: Request, res: Response) => {
  try {
    await ApplicantNotificationModel.updateMany(
      { applicant: req.applicant!._id, read_at: null },
      { $set: { read_at: new Date() } },
    );
    return CommonUtil.success(res, "Success");
  } catch (error) {
    return CommonUtil.serverError(res, error);
  }
};
