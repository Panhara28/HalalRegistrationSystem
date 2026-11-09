import { Document, model, Schema, Types } from "mongoose";

// Template: business-registration-old-api's models/department.model.ts —
// minimal: name_kh, name_en — needed for the Allocate picker.
export interface IDepartment {
  name_kh: string;
  name_en: string;
  desc?: string;
  is_active?: boolean;
  level?: number; // informational only — the admin-intake authz model
  // (see request-tracking.controller.ts) does not branch on it
  // Intake unit: its reviewers (alongside admins) see un-routed incoming
  // REQUESTs and may ALLOCATE them to any department.
  is_intake?: boolean;
}

export type DepartmentDocument = Document & IDepartment;

// A `department` ref that may have been populated (req.loginUser's is, by
// getPrincipalById): the bare id, or the id with the document's fields.
export type DepartmentRef = Types.ObjectId & Partial<IDepartment>;

const schema = new Schema(
  {
    name_kh: { type: String, required: true },
    name_en: { type: String, required: true },
    desc: { type: String, required: false, default: null },
    is_active: { type: Boolean, required: true, default: true },
    level: { type: Number, default: 1 },
    is_intake: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default model<DepartmentDocument>("departments", schema, "departments");
