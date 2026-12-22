import { Document, model, Schema, Types } from "mongoose";

// In-app notifications for applicants (the external app's top-nav bell).
// Text is rendered client-side from `type` + `data`, so it follows the
// applicant's chosen language.

export const APPLICANT_NOTIFICATION_TYPES = [
  "INSPECTION_SCHEDULED",
  "INSPECTION_CANCELLED",
  "AUDIT_APPROVED",
  "AUDIT_REJECTED",
  "AUDIT_FAILED",
  "AUDIT_SUBMITTED",
  // The expert sent one of the applicant's evidence photos/files back —
  // not good enough, needs to be changed and resubmitted.
  "AUDIT_EVIDENCE_RETURNED",
  // Admin finished Pre-check and sent the certificate for the applicant to
  // review — accept it, or send it back to admin with a reason.
  "CERTIFICATE_READY_FOR_REVIEW",
  // Admin accepted the applicant's "Request add item" — products are now on
  // the certificate.
  "ADD_ITEM_ACCEPTED",
  // Admin sent the add-item request back — the applicant can submit a new
  // one (add_item_used is cleared). Final decline, no resubmission: REJECTED.
  "ADD_ITEM_RETURNED",
  "ADD_ITEM_REJECTED",
  // The assigned Halal Expert raised a non-conformance — findings to
  // address with evidence, same idea as AUDIT_REJECTED minus the visit.
  "NC_RAISED",
  // The expert sent one of the applicant's evidence photos/files back —
  // not good enough, needs to be changed and resubmitted.
  "NC_EVIDENCE_RETURNED",
  // The expert approved the non-conformance once every remark was checked.
  "NC_APPROVED",
  // An officer reviewed the application and sent it back to the applicant.
  "REQUEST_RETURNED",
  // Sent by a template the admin manages (notification-template.model.ts): the
  // text is in the notification itself.
  "CUSTOM",
] as const;
export type ApplicantNotificationType = (typeof APPLICANT_NOTIFICATION_TYPES)[number];

export interface IApplicantNotification {
  applicant: Types.ObjectId;
  type: ApplicantNotificationType;
  request: Types.ObjectId;
  // e.g. { single_id, date, location } — whatever the type's text needs.
  data: Record<string, unknown>;
  // CUSTOM only: the template and the text as it was sent.
  template?: string | null;
  title_en?: string;
  title_km?: string;
  message_en?: string;
  message_km?: string;
  read_at?: Date | null;
}

export type ApplicantNotificationDocument = Document & IApplicantNotification;

const schema = new Schema(
  {
    applicant: { type: Types.ObjectId, ref: "applicants", required: true },
    type: { type: String, enum: APPLICANT_NOTIFICATION_TYPES, required: true },
    request: { type: Types.ObjectId, ref: "requests", required: true },
    data: { type: Schema.Types.Mixed, default: {} },
    template: { type: String, default: null },
    title_en: { type: String, default: "" },
    title_km: { type: String, default: "" },
    message_en: { type: String, default: "" },
    message_km: { type: String, default: "" },
    read_at: { type: Date, default: null },
  },
  { timestamps: true },
);
schema.index({ applicant: 1, createdAt: -1 });

export default model<ApplicantNotificationDocument>(
  "applicant_notifications",
  schema,
  "applicant_notifications",
);
