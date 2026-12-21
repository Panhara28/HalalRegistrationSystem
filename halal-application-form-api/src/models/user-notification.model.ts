import { Document, model, Schema, Types } from "mongoose";

// In-app notifications for internal users (admin app's top-nav bell) — e.g.
// telling the Halal Expert that an applicant submitted evidence for their
// audit. Text is rendered client-side from `type` + `data`.

export const USER_NOTIFICATION_TYPES = [
  "EVIDENCE_SUBMITTED",
  "SCHEDULE_CHANGE_REQUESTED",
  "CERTIFICATE_APPROVAL_REQUESTED",
  "REQUEST_SUBMITTED",
  // Applicant sent a Pre-checked certificate back instead of accepting it.
  "CERTIFICATE_RETURNED_BY_APPLICANT",
  // Applicant proposed new products on an approved certificate — waiting
  // on admin to Accept (see acceptAddItems).
  "ADD_ITEM_REQUESTED",
  // The bank took money that doesn't match a fee due (see payment.model.ts).
  "PAYMENT_REVIEW",
] as const;
export type UserNotificationType = (typeof USER_NOTIFICATION_TYPES)[number];

export interface IUserNotification {
  user: Types.ObjectId;
  type: UserNotificationType;
  request: Types.ObjectId;
  data: Record<string, unknown>;
  read_at?: Date | null;
}

export type UserNotificationDocument = Document & IUserNotification;

const schema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "users", required: true },
    type: { type: String, enum: USER_NOTIFICATION_TYPES, required: true },
    request: { type: Types.ObjectId, ref: "requests", required: true },
    data: { type: Schema.Types.Mixed, default: {} },
    read_at: { type: Date, default: null },
  },
  { timestamps: true },
);
schema.index({ user: 1, createdAt: -1 });

export default model<UserNotificationDocument>("user_notifications", schema, "user_notifications");
