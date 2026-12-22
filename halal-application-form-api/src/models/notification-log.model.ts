import { model, Schema, Types } from "mongoose";

// Everything the notification service sent, or tried to: the final text, and
// the reason when it didn't go.

export const LOG_CHANNELS = ["IN_APP", "SMS"] as const;
export const LOG_STATUSES = ["SENT", "FAILED", "SKIPPED"] as const;

export interface INotificationLog {
  template: string;
  applicant?: Types.ObjectId | null;
  request?: Types.ObjectId | null;
  single_id?: string | null;
  channel: (typeof LOG_CHANNELS)[number];
  status: (typeof LOG_STATUSES)[number];
  title?: string;
  message: string;
  phone?: string | null;
  error?: string | null;
  createdAt: Date;
}

const schema = new Schema<INotificationLog>(
  {
    template: { type: String, required: true },
    applicant: { type: Schema.Types.ObjectId, ref: "applicants", default: null },
    request: { type: Schema.Types.ObjectId, ref: "requests", default: null },
    single_id: { type: String, default: null },
    channel: { type: String, enum: LOG_CHANNELS, required: true },
    status: { type: String, enum: LOG_STATUSES, required: true },
    title: { type: String, default: "" },
    message: { type: String, default: "" },
    phone: { type: String, default: null },
    error: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ createdAt: -1 });
schema.index({ template: 1, createdAt: -1 });

export default model<INotificationLog>("notification_logs", schema, "notification_logs");
