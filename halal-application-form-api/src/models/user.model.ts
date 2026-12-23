import { Document, model, Schema, Types } from "mongoose";

// Template: business-registration-old-api's models/user.model.ts, minus
// camdigikey_id and the roles[] RBAC-catalog refs — internal admin/reviewer
// collection, distinct from applicant.model.ts.
export interface IUser {
  email: string;
  username: string;
  password: string;
  first_name_kh: string;
  last_name_kh: string;
  first_name_en: string;
  last_name_en: string;
  phone_number: string;
  gender: string;
  department: Types.ObjectId | null;
  role: "reviewer" | "admin" | "halal_expert" | "oknha_expert" | "cabinet";
  is_active?: boolean;
  // A pending sign-in code (admin-session.controller.ts).
  otp_code?: string | null;
  otp_expires_at?: Date | null;
  otp_attempts?: number;
  id: number;
}

export type UserDocument = Document & IUser;

const schema = new Schema(
  {
    email: { type: String, required: true, unique: true },
    password: { type: String, default: null, select: false },
    username: { type: String, required: true, unique: true },
    first_name_kh: { type: String, default: null },
    last_name_kh: { type: String, default: null },
    first_name_en: { type: String, required: true },
    last_name_en: { type: String, required: true },
    phone_number: { type: String, default: null },
    gender: { type: String, enum: ["M", "F"], required: false },
    department: { type: Types.ObjectId, ref: "departments", default: null },
    role: {
      type: String,
      enum: ["reviewer", "admin", "halal_expert", "oknha_expert", "cabinet"],
      required: true,
      default: "reviewer",
    },
    is_active: { type: Boolean, default: true },
    otp_code: { type: String, default: null, select: false },
    otp_expires_at: { type: Date, default: null, select: false },
    otp_attempts: { type: Number, default: 0, select: false },
    id: Number,
  },
  { timestamps: true },
);

export default model<UserDocument>("users", schema, "users");
