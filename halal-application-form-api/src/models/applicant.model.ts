import { Document, model, Schema } from "mongoose";

// Template: business-registration-old-api's models/applicant.model.ts,
// as-is minus camdigikey_id. External applicant — matches register-form
// fields on the external app 1:1.
export interface IApplicant {
  last_name_kh: string;
  first_name_kh: string;
  last_name_en: string;
  first_name_en: string;
  personal_code: string;
  email: string;
  // Chosen at registration; what the applicant signs in with (email also works).
  username?: string | null;
  password: string;
  mobile_phone: string;
  documents?: Array<object> | [];
  id: number;
  is_verified: boolean;
  // Plaintext for now — no email delivery or hashing wired up yet (see
  // register.controller.ts). Hash this and move to a short-lived
  // collection/cache once a real mailer exists.
  otp_code: string | null;
  otp_expires_at: Date | null;
  // Same "no mailer yet" situation as otp_code above — see
  // forgot-password.controller.ts.
  reset_password_token: string | null;
  reset_password_expires_at: Date | null;
}

export type ApplicantDocument = Document & IApplicant;

const schema = new Schema(
  {
    last_name_kh: { type: String, default: null },
    first_name_kh: { type: String, default: null },
    last_name_en: { type: String, default: null },
    first_name_en: { type: String, trim: true, required: true },
    personal_code: { type: String, default: null },
    email: { type: String, required: true, unique: true },
    username: { type: String, default: null, trim: true },
    password: { type: String, default: null, select: false },
    mobile_phone: { type: String, default: null },
    id: Number,
    is_verified: { type: Boolean, default: false },
    otp_code: { type: String, default: null, select: false },
    otp_expires_at: { type: Date, default: null, select: false },
    reset_password_token: { type: String, default: null, select: false },
    reset_password_expires_at: { type: Date, default: null, select: false },
  },
  { timestamps: true },
);

// One account per username, ignoring capitals; older accounts have none.
schema.index(
  { username: 1 },
  {
    unique: true,
    partialFilterExpression: { username: { $type: "string" } },
    collation: { locale: "en", strength: 2 },
  },
);

export default model<ApplicantDocument>("applicants", schema, "applicants");
