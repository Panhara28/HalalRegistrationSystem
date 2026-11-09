import { Document, model, Schema, Types } from "mongoose";

// Template: business-registration-old-api's tracking.model.ts — action log
// for the Allocate/Assign/Return/Reject/Approve workflow, scoped to
// applications.
export interface IApplicationTracking {
  ref_id: Types.ObjectId;
  status: string;
  description?: string;
  from_department: Types.ObjectId | null;
  to_department: Types.ObjectId | null;
  from_user: Types.ObjectId | null;
  to_user: Types.ObjectId | null;
}

export type ApplicationTrackingDocument = Document & IApplicationTracking;

const schema = new Schema(
  {
    ref_id: { type: Types.ObjectId, required: true, ref: "applications" },
    status: { type: String, required: true },
    description: { type: String, default: null },
    from_department: { type: Types.ObjectId, ref: "departments", default: null },
    to_department: { type: Types.ObjectId, ref: "departments", default: null },
    from_user: { type: Types.ObjectId, ref: "users", default: null },
    to_user: { type: Types.ObjectId, ref: "users", default: null },
  },
  { timestamps: true },
);

export default model<ApplicationTrackingDocument>(
  "application-tracking",
  schema,
  "application-tracking",
);
